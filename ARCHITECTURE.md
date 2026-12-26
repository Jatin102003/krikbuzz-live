# Krikbuzz Live — Technical Architecture

## A. System Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Frontend (React 18 + Vite + Tailwind)"]
    UI["Pages & Components\n(Login, Signup, MatchCentre)"]
    AUTH["AuthContext\n(JWT + Role UI State)"]
    HOOK["useLiveMatch Hook\n(seq Dedupe + Replay)"]
    API["Axios Client\n(services/api.js)"]
    WSC["MatchWebSocketClient\n(Native Browser WebSocket)"]
  end

  subgraph Server["Backend (Node.js + Express + ws)"]
    MW["Security & Validation\n(Helmet, CORS, Zod, NoSQL Sanitizer, Rate Limit)"]
    REST["REST API Routes (/api/*)"]
    WSS["Native WS Server (/ws)"]
    SIM["BallSimulator & Manager\n(3s Loop, In-Flight Guard)"]
    SVC["Domain Services\n(Score, Prediction, Leaderboard, Chat, Auth)"]
    MOD["Moderation Service\n(Rules + Optional/Strict AI)"]
    AI["AI Service\n(Async Commentary + Verified Ask)"]
    PUB["Event Publisher"]
  end

  subgraph Data["Persistence & External Services"]
    MDB[("MongoDB\n(Source of Truth)")]
    RDS[("Redis (Optional)\nPub/Sub · Rate Limit · Sim Lock")]
    LLM["OpenAI-Compatible AI Provider\n(Optional via AI_BASE_URL)"]
  end

  UI --> AUTH
  UI --> HOOK
  HOOK --> API
  HOOK --> WSC
  API -->|"HTTPS + Bearer JWT"| MW
  MW --> REST
  REST --> SVC
  REST --> MOD
  REST --> AI
  SVC --> MDB
  SIM --> SVC
  SIM -.->|"setImmediate (non-blocking)"| AI
  SVC --> PUB
  AI -.->|"commentary update"| PUB
  AI -.->|"HTTPS fetch"| LLM
  MOD -.->|"HTTPS fetch"| LLM
  PUB --> WSS
  PUB -.-> RDS
  MW -.-> RDS
  SIM -.-> RDS
  WSC <-->|"WS/WSS /ws?matchId&since"| WSS
```

---

## B. Data Model

All collections are persisted in **MongoDB** via **Mongoose 8**.

### Collections, Fields, Keys & Indexes

| Collection / Model | Primary & Foreign Keys | Key Fields & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| **`User`** ([User.js](./backend/models/User.js)) | `_id` (PK, exposed as `id`) | `name` (2–80 chars), `email` (lowercase, regex validated), `password` (`select: false`, bcrypt 10 rounds), `role` (`fan` \| `admin`, default `fan`), `timestamps` | `email` (unique) |
| **`Match`** ([Match.js](./backend/models/Match.js)) | `_id` (PK), `matchId` (business key, exposed as `id`) | `title`, `venue`, `teamA`, `teamB`, `totalOvers` (min 1), `status` (`scheduled` \| `live` \| `innings_break` \| `completed`), `currentInnings` (`1` \| `2`), `currentOver`, `totalRuns`, `totalWickets` (0–10), `legalBalls`, `runRate`, `target`, `innings1Score`, `lastSeq`, `cycle`, `timestamps` | `matchId` (unique) |
| **`Ball`** ([Ball.js](./backend/models/Ball.js)) | `_id` (PK), `matchId` (matches `Match.matchId`) | `seq` (min 1), `cycle`, `innings` (`1` \| `2`), `over`, `ball`, `battingTeam`, `bowlingTeam`, `batsman`, `bowler`, `runs`, `extras`, `extraType` (`wide` \| `noball` \| `bye` \| `legbye` \| `null`), `totalRuns`, `isLegal`, `isWicket`, `wicketType`, `commentary`, `isAiCommentary`, `scoreSnapshot`, `createdAt` | `(matchId, seq)` (unique), `(matchId, cycle, innings, over)` |
| **`Prediction`** ([Prediction.js](./backend/models/Prediction.js)) | `_id` (PK), `userId` (FK → `User._id`), `matchId` (matches `Match.matchId`) | `cycle`, `innings` (`1` \| `2`), `over`, `bucket` (`0-5` \| `6-10` \| `11+`), `actualRuns`, `points` (`0` \| `3` \| `10` \| `null`), `status` (`pending` \| `exact` \| `adjacent` \| `incorrect`), `timestamps` | `(userId, matchId, innings, over)` (unique), `(matchId, innings, over, status)` |
| **`Chat`** ([Chat.js](./backend/models/Chat.js)) | `_id` (PK), `userId` (FK → `User._id`), `matchId` (matches `Match.matchId`) | `text` (1–300 chars, trimmed), `createdAt` | `(matchId, createdAt desc)` |

### Data Validation
- **Request Layer**: Zod schemas (`authValidator.js`, `predictionValidator.js`, `chatValidator.js`) validate body types, lengths, emails, innings, overs, and enum values before controllers execute.
- **Injection Protection**: `preventNoSqlInjection` recursively strips `$`-prefixed and dotted object keys from `req.body`, `req.query`, and `req.params`.
- **Database Layer**: Mongoose schema validation and unique compound indexes enforce integrity even under concurrent writes (e.g., duplicate predictions return `E11000` → `HTTP 409`).

### Authentication & Authorization
1. **Signup (`POST /api/auth/signup`)**: Checks duplicate email, hashes password with `bcryptjs` (salt rounds: 10), **always assigns `role: 'fan'`**, returns signed JWT + safe user object (no password hash).
2. **Login (`POST /api/auth/login`)**: Explicitly selects `+password`, compares with `bcrypt.compare`, returns signed JWT (`JWT_EXPIRES_IN`, default `1d`).
3. **Middleware (`authenticate`)**: Verifies `Authorization: Bearer <token>`, loads user from MongoDB, attaches `req.user` (never trusts body-supplied `userId` or `role`).
4. **RBAC (`requireRole`)**:
   - `POST /api/matches/:id/predictions` → `authenticate` + `requireRole('fan')`.
   - `POST /api/matches/:id/simulate` → `authenticate` + `requireRole('admin')`.
   - `POST /api/matches/:id/chat` and `POST /api/matches/:id/ask` → `authenticate`.
   - Public read endpoints: `GET /api/health`, `GET /api/matches`, `GET /api/matches/:id/balls`, `GET /api/matches/:id/leaderboard`.
5. **Frontend Guards**: `ProtectedRoute` redirects unauthenticated users to `/login`; `AdminControls` hides simulator UI from fans, while the server remains the authoritative security boundary.

---

## Core Real-Time & Domain Workflows

### Score Calculation (`backend/services/scoreService.js`)
- Wides/no-balls → `isLegal = false` (do not increment `legalBalls`).
- Byes/leg-byes → `isLegal = true` (increment `legalBalls`).
- `totalRuns = runs + extras` always updates team total.
- Cricket notation overs: `` `${Math.floor(legalBalls / 6)}.${legalBalls % 6}` ``.
- Run rate: `legalBalls === 0 ? 0 : Number(((totalRuns * 6) / legalBalls).toFixed(2))`.
- Per-match in-process promise queue (`withMatchLock`) serializes delivery writes to avoid race conditions on `seq` and scoreboard totals.

### WebSocket Replay & Reconnection (`backend/websocket/`, `frontend/src/services/websocketService.js`)
1. Client hydrates initial deliveries via `GET /api/matches/:id/balls?since=0`, storing `lastSeq`.
2. Client opens native WebSocket `/ws?matchId=<id>&since=<lastSeq>`.
3. Server validates origin (in production) and `matchId` existence, then **subscribes the client with `isReplaying = true` buffering** before querying MongoDB.
4. Server queries persisted `Ball` documents with `seq > since` ascending and calls `finishReplay()`, which sends historical balls first, flushes buffered live events suppressing any duplicate `seq <= lastSentSeq`, and switches to live mode.
5. On disconnect, the frontend backs off exponentially (1s → 15s + jitter), fetches missed balls via `GET /api/matches/:id/balls?since=<lastSeq>`, merges strictly by ascending `seq`, and reconnects.

### AI Commentary & Ask the Match (`backend/services/aiService.js`)
- **Commentary**: Triggered asynchronously via `setImmediate` after persisting and broadcasting the ball, so AI latency or outages never delay live scores. Updates `Ball.commentary` and broadcasts `{ type: "commentary", seq, commentary, aiCommentary, isAiCommentary }`.
- **Ask the Match**: Deterministic JS calculates verified match facts from MongoDB (`score`, `wickets`, `overs`, `runRate`, `target`, `runsNeeded`, `requiredRunRate`, `fours`, `sixes`, `extrasTotal`, `lastOver`). Unsupported questions (weather, career stats, predictions) are refused. When `AI_API_KEY` is configured, the LLM phrases only the verified facts JSON; otherwise deterministic verified phrasing is returned.

### Chat Moderation & Rate Limiting
- Rate limit: `5 messages / 10s` per authenticated user (`HTTP 429`), using Redis sorted sets when `REDIS_URL` is configured or an in-memory sliding window fallback.
- Moderation: Local abusive-pattern filter + optional/mandatory AI provider call. Blocked content returns `HTTP 422` and is never saved or broadcast. If `AI_MODERATION_REQUIRED=true` and the AI provider fails, requests fail closed with `HTTP 503`.

---

## C. Technical Trade-Offs

| Area | Decision | Rationale & Trade-Off | Alternatives Considered |
| :--- | :--- | :--- | :--- |
| **Real-time transport** | Native WebSocket (`ws` + Browser `WebSocket`) | Matches the exact `/ws?matchId&since` contract with minimal overhead and full control over race-safe replay buffering. | Socket.IO (rejected — incompatible with required native WS contract); SSE (one-way only). |
| **Database** | MongoDB + Mongoose | Document model maps naturally to match snapshots, ball streams, predictions, and chat; unique compound indexes guarantee consistency. | PostgreSQL (strong relational guarantees, slightly more schema ceremony for flexible ball payloads). |
| **State management (UI)** | React Context (`AuthContext`) + custom hook (`useLiveMatch`) | Lightweight and cleanly separates global auth from match-scoped live streams without Redux boilerplate. | Redux Toolkit (overkill for 3 routes and 1 match view). |
| **Optional Redis** | Graceful fallback when `REDIS_URL` is absent | Keeps local setup simple (MongoDB only) while enabling cross-instance pub/sub, distributed chat rate limiting, and simulator lease locks in production. | Mandatory Redis (adds setup friction for single-instance demos). |
| **Security considerations** | Strict server-side RBAC, Zod validation, NoSQL key stripping, Helmet, redacted JSON logger, fail-closed prod moderation, zero `dangerouslySetInnerHTML` | Prevents privilege escalation, injection, XSS, and secret leaks in logs. Dev mode retains a fallback `JWT_SECRET` for convenience while production throws on startup if missing. | Cookie-based sessions (CSRF complexity across separate Vercel/Render origins vs Bearer JWT). |
| **Performance considerations** | Async non-blocking commentary queue (`setImmediate`), compound MongoDB indexes, `Map`-based `seq` deduplication on client, heartbeat dead-socket cleanup | Keeps ball broadcast latency well under 1 second and prevents UI memory growth (chat capped at 200 recent messages in state). | Synchronous AI commentary (rejected — blocks live scoreboard delivery). |
| **Scalability limitations** | Single-process `withMatchLock` assumes one active simulator worker per match (enforced by Redis lease lock when enabled); `Ball` history grows unbounded across indefinite demo loops | Adequate for demo/portfolio scale. For large multi-match production traffic, migrate simulator to a dedicated worker queue (e.g., BullMQ) and archive completed match `cycle`s. | Immediate microservice split (premature complexity). |
| **AI provider integration** | Configurable OpenAI-compatible REST endpoint via `fetch` | Vendor-agnostic (works with OpenAI, OmniRoute, Groq, OpenRouter, etc.) with zero heavy SDK lock-in. | Single-vendor SDK. |
| **Test runner** | Vitest + Supertest (backend), `node:test` (frontend) | Native ESM support with zero Babel config; `testDb.js` runs against real local `mongod` when installed with lazy `mongodb-memory-server` fallback. | Jest (requires experimental ESM flags or transpilation). |
