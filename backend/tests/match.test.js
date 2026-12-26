import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { Ball } from '../models/Ball.js';
import { ensureDemoMatch, recordBall } from '../services/matchService.js';
import { calculateRunRate, formatOvers } from '../services/scoreService.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './testDb.js';

const app = createApp();

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  await ensureDemoMatch();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('M2 - Match, Ball Persistence & Score Calculation', () => {
  it('returns health status ok and lists demo match', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok' });

    const matches = await request(app).get('/api/matches');
    expect(matches.status).toBe(200);
    expect(matches.body.matches.some((m) => m.matchId === 'demo')).toBe(true);
  });

  it('calculates cricket overs and run rate strictly from legalBalls', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(93)).toBe('15.3');
    expect(calculateRunRate(120, 90)).toBe(8);
    expect(calculateRunRate(156, 110)).toBe(8.51);
    expect(calculateRunRate(0, 0)).toBe(0);
  });

  it('persists balls with strictly increasing seq, handles extras & wickets accurately, and supports ?since replay', async () => {
    await recordBall('demo', { runs: 4 }, { emitEvents: false, generateCommentary: false });
    await recordBall('demo', { runs: 0, extraType: 'wide' }, { emitEvents: false, generateCommentary: false });
    await recordBall('demo', { runs: 1, extraType: 'noball' }, { emitEvents: false, generateCommentary: false });
    await recordBall('demo', { runs: 0, extras: 2, extraType: 'legbye' }, { emitEvents: false, generateCommentary: false });
    const last = await recordBall(
      'demo',
      { runs: 0, isWicket: true, wicketType: 'bowled' },
      { emitEvents: false, generateCommentary: false }
    );

    // 4 (legal) + 1 (wd, illegal) + 2 (nb+1, illegal) + 2 (lb, legal) + 0/W (legal) = 9 runs, 1 wkt, 3 legal balls
    expect(last.match.totalRuns).toBe(9);
    expect(last.match.totalWickets).toBe(1);
    expect(last.match.legalBalls).toBe(3);
    expect(last.match.overs).toBe('0.3');
    expect(last.match.runRate).toBe(18);
    expect(last.match.lastSeq).toBe(5);

    const replay = await request(app).get('/api/matches/demo/balls?since=2');
    expect(replay.status).toBe(200);
    expect(replay.body.balls.map((b) => b.seq)).toEqual([3, 4, 5]);

    const count = await Ball.countDocuments({ matchId: 'demo' });
    expect(count).toBe(5);
  });
});
