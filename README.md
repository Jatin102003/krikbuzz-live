# 1. Krikbuzz Live

A real-time, AI-powered cricket match centre built on the MERN stack with native WebSockets, race-safe ball-by-ball replay, over run predictions, live leaderboards, moderated fan chat, AI commentary, and verified Ask the Match Q&A.

---

## 2. Project Overview

Krikbuzz Live allows cricket fans to follow a live simulated cricket match (`demo` by default), view ball-by-ball updates as they are persisted to MongoDB and streamed over native WebSockets, predict total runs for upcoming overs, compete on a live leaderboard, chat with rate limiting and AI moderation, and ask grounded questions about the current match. Administrators can trigger and control the backend ball simulator.

---

## 3. Key Features

- **M1 — Authentication & Role-Based Access**: JWT signup/login with `bcryptjs` password hashing, server-side role enforcement (`fan` / `admin`), public signup locked to `fan`, and protected React routing.
- **M2 — Persistent Balls & Scoreboard**: MongoDB-backed `Match` and `Ball` collections with unique compound index `(matchId, seq)`. Accurate cricket scoring rules (wides/no-balls excluded from legal balls, byes/leg-byes included, `X.Y` overs notation, `runRate = totalRuns / (legalBalls / 6)`).
- **M3 — Real-Time Native WebSocket & Replay**: `/ws?matchId=<id>&since=<seq>` powered by `ws` (no Socket.IO). Race-safe buffering during replay, duplicate suppression by `seq`, exponential-backoff client reconnection, and REST missed-ball recovery.
- **Ball Simulator**: Default `demo` match generating realistic deliveries every 3 seconds (`SIMULATOR_INTERVAL_MS`) indefinitely, with overlapping-tick guard, single-instance lock, and optional Redis lease lock.
- **M4 — Over Run Predictions & Leaderboard**: Fans predict `0-5`, `6-10`, or `11+` runs before an over starts. Database uniqueness `(userId, matchId, innings, over)` prevents duplicates. Automatic scoring (`10 / 3 / 0` pts) on over completion and MongoDB aggregation leaderboard.
- **M5 — Fan Chat, Rate Limiting & Moderation**: Server-enforced `5 messages / 10s` per user (`HTTP 429`), baseline abusive filter + configurable AI moderation (`HTTP 422`), never persists or broadcasts rejected messages. Fails closed (`HTTP 503`) when `AI_MODERATION_REQUIRED=true` and the provider is unavailable.
- **M6 — AI Commentary & Ask the Match**: Non-blocking async 1-line delivery commentary (`setImmediate` + factual fallback) and deterministic MongoDB-grounded Match Q&A that refuses unsupported statistics.
- **M7 — Security, Validation & Testing**: Helmet, CORS allowlist, Zod validation, NoSQL operator sanitization, centralized JSON errors, structured redacted logging, graceful shutdown, ESLint, Vite build, Node unit tests, and Vitest + Supertest integration tests.

---

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18 (ES6+), Vite 6, Tailwind CSS 3, React Router DOM 6, Axios, Context API, Native Browser WebSocket API, Lucide React, Framer Motion |
| **Backend** | Node.js (ES Modules), Express 4, MongoDB, Mongoose 8, `ws` (Native WebSocket), `jsonwebtoken`, `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit` |
| **Optional Scaling** | Redis (`ioredis`) for pub/sub, distributed chat rate limiting, and simulator locks |
| **AI Integration** | Configurable OpenAI-compatible `/chat/completions` endpoint (server-side `fetch`) |
| **Testing** | Vitest + Supertest (backend), Node `node:test` (frontend utils), ESLint 9 |

---

## 5. Project Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full Mermaid architecture diagram, data model, authentication/RBAC flows, WebSocket replay mechanism, AI workflows, and technical trade-offs.

---

## 6. Folder Structure

```text
KrikBuzz-live/
├── .env.example                 # Root placeholder environment template
├── .gitignore                   # Root ignore rules (frontend + backend + secrets)
├── ARCHITECTURE.md              # Technical architecture, data model, trade-offs
├── LICENSE                      # MIT License
├── README.md                    # Complete project documentation
├── backend/
│   ├── .env.example
│   ├── .gitignore
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   ├── vitest.config.js
│   ├── config/                  # db.js, env.js, redis.js
│   ├── controllers/             # auth, match, ball, prediction, leaderboard, chat, ask, simulator
│   ├── middleware/              # auth, role, validate, rateLimit, error
│   ├── models/                  # User, Match, Ball, Prediction, Chat
│   ├── routes/                  # auth, match, prediction, leaderboard, chat, index
│   ├── services/                # auth, match, score, prediction, leaderboard, chat, moderation, ai
│   ├── simulator/               # ballGenerator, ballSimulator, simulatorManager
│   ├── utils/                   # ApiError, asyncHandler, generateToken, logger
│   ├── validators/              # authValidator, predictionValidator, chatValidator
│   ├── websocket/               # connectionManager, eventPublisher, websocketServer
│   └── tests/                   # testDb, auth, match, websocket, prediction, chat, ai
└── frontend/
    ├── .env.example
    ├── eslint.config.js
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vercel.json
    ├── vite.config.js
    ├── tests/
    │   └── scoreUtils.test.mjs
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── components/          # ai, chat, common, leaderboard, match, prediction
        ├── context/             # AuthContext.jsx
        ├── hooks/               # useLiveMatch.js
        ├── pages/               # Login.jsx, Signup.jsx, MatchCentre.jsx
        ├── routes/              # ProtectedRoute.jsx
        ├── services/            # api.js, authService.js, matchService.js, websocketService.js
        └── utils/               # sanitize.js, scoreUtils.js, storage.js
```

---

## 7. Prerequisites

- **Node.js** >= 18 (verified with Node v22.18.0)
- **npm** >= 9 (verified with npm 11.6.2)
- **MongoDB** (local MongoDB 7/8 or MongoDB Atlas connection string)
- **Redis** *(optional)* — only needed for multi-instance scaling
- **OpenAI-compatible AI API Key** *(optional)* — falls back to deterministic factual commentary and Match Q&A when unset

---

## 8. Installation and Setup Instructions

```bash
# Clone the repository
git clone https://github.com/Jatin102003/KrikBuzz-live.git
cd KrikBuzz-live

# Install backend dependencies
cd backend
npm install
cp .env.example .env

# Install frontend dependencies
cd ../frontend
npm install
cp .env.example .env
```

Update `backend/.env` and `frontend/.env` with your local or production values before starting.

---

## 9. Environment Variables

### Backend (`backend/.env`)
| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | HTTP and WebSocket port |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `MONGODB_URI` | Yes (prod) | `mongodb://localhost:27017/krikbuzz_live` | MongoDB connection URI |
| `JWT_SECRET` | Yes (prod) | Dev-only fallback | Strong random secret for signing JWTs |
| `JWT_EXPIRES_IN` | No | `1d` | JWT expiration window |
| `FRONTEND_URL` | No | `http://localhost:5173` | Allowed CORS/WS origin(s), comma-separated |
| `AI_API_KEY` | Optional | `""` | Server-side API key for AI provider |
| `AI_MODEL` | Optional | `gpt-4o-mini` | Model identifier |
| `AI_BASE_URL` | Optional | `https://api.openai.com/v1` | OpenAI-compatible API base URL |
| `AI_MODERATION_REQUIRED` | No | `false` (`true` in prod w/ key) | Fail closed (`503`) if AI moderation fails |
| `SIMULATOR_INTERVAL_MS` | No | `3000` | Ball generation interval in ms (min `500`) |
| `SIMULATOR_AUTO_START` | No | `true` | Auto-start `demo` simulator on boot |
| `SIMULATOR_LOOP` | No | `true` | Loop `demo` match indefinitely with increasing `seq` |
| `SIMULATOR_TOTAL_OVERS` | No | `20` | Overs per innings |
| `REDIS_URL` | Optional | `""` | Enables Redis pub/sub, distributed RL, and sim locks |
| `ADMIN_EMAIL` | Optional | `""` | Seeds an admin account when paired with `ADMIN_PASSWORD` |
| `ADMIN_PASSWORD` | Optional | `""` | Password for optional seeded admin account |
| `ADMIN_NAME` | Optional | `Admin` | Display name for optional seeded admin account |

### Frontend (`frontend/.env`)
| Variable | Required | Example | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | Yes | `http://localhost:5000` | Public REST API base URL (never put secrets in `VITE_*`) |
| `VITE_WS_URL` | Yes | `ws://localhost:5000` | Public WebSocket base URL (`wss://` in production) |

---

## 10. `.env.example` Configuration

Three placeholder-only templates are included:
- [`.env.example`](./.env.example) (root full-stack overview)
- [`backend/.env.example`](./backend/.env.example) (backend configuration)
- [`frontend/.env.example`](./frontend/.env.example) (frontend configuration)

Real `.env` files are excluded by [`.gitignore`](./.gitignore). Never commit actual passwords, database URIs, JWT secrets, or API keys.

---

## 11. How to Run Frontend

```bash
cd frontend
npm run dev      # Starts Vite dev server at http://localhost:5173
npm run build    # Builds production bundle into frontend/dist/
npm run preview  # Previews production build locally
npm run lint     # Runs ESLint
node --test tests/scoreUtils.test.mjs  # Runs frontend utility unit tests
```

---

## 12. How to Run Backend

Make sure MongoDB is running, then:

```bash
cd backend
npm run dev      # Starts Express + native WebSocket server with --watch on port 5000
npm start        # Production startup
npm test         # Runs Vitest + Supertest integration test suite
```

---

## 13. API Documentation

### REST Endpoints

| Method | Endpoint | Auth | Request / Query | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | — | `200` `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | `{ "name", "email", "password" }` | `201` `{ "token", "user" }` (`role` always `"fan"`) |
| `POST` | `/api/auth/login` | Public | `{ "email", "password" }` | `200` `{ "token", "user" }` |
| `GET` | `/api/matches` | Public | — | `200` `{ "matches": [...] }` (includes `"demo"`) |
| `GET` | `/api/matches/:id/balls` | Public | `?since=<seq>&limit=<n>` | `200` `{ "balls": [...] }` (ascending `seq`) |
| `GET` | `/api/matches/:id/leaderboard` | Public | — | `200` `{ "leaderboard": [...] }` |
| `POST` | `/api/matches/:id/predictions` | `fan` JWT | `{ "innings", "over", "bucket" }` | `201` `{ "message", "prediction" }` (`409` duplicate, `400` locked) |
| `POST` | `/api/matches/:id/chat` | JWT | `{ "text" }` | `201` `{ "message" }` (`429` RL >5/10s, `422` moderation) |
| `POST` | `/api/matches/:id/ask` | JWT | `{ "question" }` | `200` `{ "answer" }` |
| `POST` | `/api/matches/:id/simulate` | `admin` JWT | — | `200` `{ "message", "running", "alreadyRunning", "matchId" }` |

### Native WebSocket Endpoint
- URL: `ws://<host>:<port>/ws?matchId=<id>&since=<seq>` (production: `wss://...`)
- Events emitted by server: `ball`, `commentary`, `chat`, `leaderboard`, `prediction_result`, `match`

---

## 14. Test Login Credentials

No hardcoded default passwords or pre-seeded live database accounts are committed to this repository.
- **Fan account**: Register via `/signup` or `POST /api/auth/signup`.
- **Admin account**: Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your local `backend/.env` before starting the backend (created automatically via `ensureSeedAdmin()`).

---

## 15. Feature Implementation Status

| Feature | Status | Notes |
| :--- | :--- | :--- |
| M1 — Auth (Signup/Login/JWT/Roles) | Implemented | Verified by `backend/tests/auth.test.js` |
| M2 — Scoreboard & Ball Persistence | Implemented | Verified by `backend/tests/match.test.js` |
| M3 — Native WebSocket & Replay | Implemented | Verified by `backend/tests/websocket.test.js` |
| Ball Simulator (`demo`, 3s loop) | Implemented | Start/guard tested in `auth.test.js` |
| M4 — Predictions & Leaderboard | Implemented | Verified by `backend/tests/prediction.test.js` |
| M5 — Chat Rate Limit & Moderation | Implemented | Local filter + RL verified in `chat.test.js`; external LLM moderation pending API key |
| M6(a) — Async AI Commentary | Implemented | Non-blocking worker + factual fallback verified in `ai.test.js`; external LLM pending key |
| M6(b) — Ask the Match | Implemented | Verified MongoDB stats + refusal verified in `ai.test.js`; external LLM pending key |
| M7 — Responsive UI, Lint, Build, Docs | Implemented | ESLint, Vite build, and 7 frontend unit tests pass |
| G1 — Redis Pub/Sub & Locks | Implemented (Optional) | Code wired in `config/redis.js`; untested without a running Redis instance |
| G2 — AI Innings Summary | Pending | Optional bonus feature not yet implemented |
| Live Deployment | Pending | Not deployed yet; `frontend/vercel.json` is ready |

---

## 16. Deployment Links

- **GitHub Repository**: https://github.com/Jatin102003/KrikBuzz-live *(public; initial push pending history cleanup)*
- **Frontend Live URL (Vercel)**: *Not deployed yet*
- **Backend Live URL (Render / Railway)**: *Not deployed yet*

---

## 17. AI Usage Log

- **Antigravity AI Coding Assistant**: Used to scaffold the React/Vite/Tailwind frontend, Node/Express/Mongoose/WebSocket backend, Vitest and `node:test` suites, `.gitignore`, `README.md`, and `ARCHITECTURE.md`, and to perform the final security audit and endpoint verification.
- **Runtime AI Provider (configurable)**: Backend supports any OpenAI-compatible `/chat/completions` provider via `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` for optional LLM commentary, chat moderation, and Ask the Match phrasing.

---

## 18. Known Issues

- **Local Git history contains a previously committed password** in `backend/.env.example` (commit `a4118aa`). Working tree has been scrubbed to empty placeholders, but history must be cleaned and the password rotated before pushing to the public GitHub repo.
- **Repository not yet pushed** to `https://github.com/Jatin102003/KrikBuzz-live` (`origin` currently has 0 commits).
- **Live deployment & incognito browser QA** have not been performed yet because no production URLs are provisioned.
- **Prediction history persistence on UI reload**: The frontend tracks submitted predictions per session in React state because there is no `GET /api/matches/:id/predictions` endpoint in the required contract.
- **Transitive npm audit advisories** reported by `npm install` in `backend/` and `frontend/` should be reviewed with `npm audit` before production deployment.
- **Minor ESLint warning**: `AuthContext.jsx` emits a non-blocking `react-refresh/only-export-components` warning for exporting `useAuth` alongside `AuthProvider`.

---

## 19. Future Improvements

- Add `GET /api/matches/:id/predictions/me` to restore a fan's past predictions across page reloads.
- Implement optional G2 **AI Innings Summary** (highlights, key wickets, scoring phases).
- Add Playwright/Cypress end-to-end browser tests running against a live server + WebSocket simulator.
- Deploy backend to Render with MongoDB Atlas and Redis Cloud, and frontend to Vercel.
- Add structured CI workflow (GitHub Actions) running lint, build, and automated tests on every push.

---

## 20. License

This project is licensed under the **MIT License** — see [LICENSE](./LICENSE).
"# KrikBuzz-live" 
