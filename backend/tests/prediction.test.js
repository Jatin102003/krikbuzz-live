import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { ensureDemoMatch, recordBall } from '../services/matchService.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './testDb.js';

const app = createApp();

async function signupFan(name, email) {
  const res = await request(app).post('/api/auth/signup').send({
    name,
    email,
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

describe('M4 - Predictions & Leaderboard Scoring', () => {
  it('scores exact (10), adjacent (3), and incorrect (0) predictions after over completion', async () => {
    const exactToken = await signupFan('Exact Fan', 'exact@example.com');
    const adjToken = await signupFan('Adjacent Fan', 'adj@example.com');
    const missToken = await signupFan('Miss Fan', 'miss@example.com');

    // Submit predictions before over 1 starts (over 1 actual total will be 12 -> bucket "11+")
    const p1 = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${exactToken}`)
      .send({ innings: 1, over: 1, bucket: '11+' });
    const p2 = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${adjToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    const p3 = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${missToken}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });

    expect(p1.status).toBe(201);
    expect(p2.status).toBe(201);
    expect(p3.status).toBe(201);

    // Duplicate prediction for same over must be rejected
    const dup = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${exactToken}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(dup.status).toBe(409);

    // Invalid bucket must be rejected
    const badBucket = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${exactToken}`)
      .send({ innings: 1, over: 2, bucket: '20+' });
    expect(badBucket.status).toBe(400);

    // Bowl 1 ball -> predictions for over 1 must now lock
    await recordBall('demo', { runs: 2 }, { emitEvents: false, generateCommentary: false });
    const lateFanToken = await signupFan('Late Fan', 'late@example.com');
    const late = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${lateFanToken}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(late.status).toBe(400);

    // Complete over 1: 2 + 2 + 2 + 2 + 2 + 2 = 12 runs (bucket "11+")
    for (let i = 0; i < 5; i += 1) {
      await recordBall('demo', { runs: 2 }, { emitEvents: false, generateCommentary: false });
    }

    const lb = await request(app).get('/api/matches/demo/leaderboard');
    expect(lb.status).toBe(200);
    expect(lb.body.leaderboard).toHaveLength(3);
    expect(lb.body.leaderboard[0]).toMatchObject({ rank: 1, name: 'Exact Fan', points: 10 });
    expect(lb.body.leaderboard[1]).toMatchObject({ rank: 2, name: 'Adjacent Fan', points: 3 });
    expect(lb.body.leaderboard[2]).toMatchObject({ rank: 3, name: 'Miss Fan', points: 0 });
  });
});
