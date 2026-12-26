import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { Ball } from '../models/Ball.js';
import { ensureDemoMatch, recordBall } from '../services/matchService.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './testDb.js';

const app = createApp();

async function signupFan() {
  const res = await request(app).post('/api/auth/signup').send({
    name: 'AI Fan',
    email: 'aifan@example.com',
    password: 'password123',
  });
  return res.body.token;
}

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

describe('M6 - AI Commentary & Ask the Match', () => {
  it('generates commentary asynchronously without blocking live ball persistence', async () => {
    const recorded = await recordBall(
      'demo',
      { runs: 6, batsman: 'V. Kohli', bowler: 'M. Starc' },
      { emitEvents: false, generateCommentary: true }
    );
    expect(recorded.ball.seq).toBe(1);
    expect(recorded.ball.totalRuns).toBe(6);

    // Wait briefly for setImmediate async commentary worker to update DB
    let updated = null;
    for (let i = 0; i < 20; i += 1) {
      updated = await Ball.findOne({ matchId: 'demo', seq: 1 });
      if (updated?.commentary) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    expect(updated.commentary).toContain('SIX');
  });

  it('answers match questions strictly from verified MongoDB stats and refuses unsupported questions', async () => {
    const token = await signupFan();
    await recordBall('demo', { runs: 4 }, { emitEvents: false, generateCommentary: false });
    await recordBall('demo', { runs: 6 }, { emitEvents: false, generateCommentary: false });
    await recordBall('demo', { runs: 0, isWicket: true }, { emitEvents: false, generateCommentary: false });

    const scoreRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'What is the current score?' });
    expect(scoreRes.status).toBe(200);
    expect(scoreRes.body.answer).toContain('10/1');
    expect(scoreRes.body.answer).toContain('0.3');

    const wicketRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'How many wickets have fallen?' });
    expect(wicketRes.status).toBe(200);
    expect(wicketRes.body.answer).toContain('1 wicket');

    const unsupportedRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'What is the weather forecast tomorrow?' });
    expect(unsupportedRes.status).toBe(200);
    expect(unsupportedRes.body.answer.toLowerCase()).toContain('not available');
  });
});
