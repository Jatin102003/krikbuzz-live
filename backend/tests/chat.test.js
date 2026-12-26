import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { resetChatRateLimitStore } from '../middleware/rateLimitMiddleware.js';
import { Chat } from '../models/Chat.js';
import { ensureDemoMatch } from '../services/matchService.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './testDb.js';

const app = createApp();

async function signupFan(email = 'chatfan@example.com') {
  const res = await request(app).post('/api/auth/signup').send({
    name: 'Chat Fan',
    email,
    password: 'password123',
  });
  return res.body.token;
}

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  resetChatRateLimitStore();
  await clearTestDB();
  await ensureDemoMatch();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('M5 - Chat, Rate Limiting & Moderation', () => {
  it('accepts clean message and persists it', async () => {
    const token = await signupFan();
    const res = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'What a cover drive!' });

    expect(res.status).toBe(201);
    expect(res.body.message.text).toBe('What a cover drive!');
    expect(await Chat.countDocuments({ matchId: 'demo' })).toBe(1);
  });

  it('rejects abusive message with HTTP 422 and never stores it', async () => {
    const token = await signupFan('abuse@example.com');
    const res = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'You are such an idiot!' });

    expect(res.status).toBe(422);
    expect(await Chat.countDocuments({ matchId: 'demo' })).toBe(0);
  });

  it('enforces 5 messages per 10 seconds per user with HTTP 429', async () => {
    const token = await signupFan('spam@example.com');
    for (let i = 1; i <= 5; i += 1) {
      const ok = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: `Cheer ${i}` });
      expect(ok.status).toBe(201);
    }

    const blocked = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'Cheer 6' });
    expect(blocked.status).toBe(429);
  });
});
