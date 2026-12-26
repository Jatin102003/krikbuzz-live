import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { ensureDemoMatch } from '../services/matchService.js';
import { simulatorManager } from '../simulator/simulatorManager.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './testDb.js';

const app = createApp();

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await simulatorManager.stopAll();
  await clearTestDB();
  await ensureDemoMatch();
});

afterAll(async () => {
  await simulatorManager.stopAll();
  await disconnectTestDB();
});

describe('M1 - Authentication & Roles', () => {
  it('registers a fan, hashes password, ignores attempted admin role escalation, and returns JWT', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Rohit Fan',
      email: 'rohit@example.com',
      password: 'password123',
      role: 'admin', // Must be ignored on public signup
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({
      name: 'Rohit Fan',
      email: 'rohit@example.com',
      role: 'fan',
    });
    expect(res.body.user.password).toBeUndefined();

    const dbUser = await User.findOne({ email: 'rohit@example.com' }).select('+password');
    expect(dbUser.password).not.toBe('password123');
    expect(await bcrypt.compare('password123', dbUser.password)).toBe(true);
  });

  it('rejects duplicate email signup with 409', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'User One',
      email: 'dup@example.com',
      password: 'password123',
    });

    const dup = await request(app).post('/api/auth/signup').send({
      name: 'User Two',
      email: 'dup@example.com',
      password: 'password456',
    });

    expect(dup.status).toBe(409);
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Virat Fan',
      email: 'virat@example.com',
      password: 'secretpassword',
    });

    const good = await request(app).post('/api/auth/login').send({
      email: 'virat@example.com',
      password: 'secretpassword',
    });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeTruthy();
    expect(good.body.user.password).toBeUndefined();

    const bad = await request(app).post('/api/auth/login').send({
      email: 'virat@example.com',
      password: 'wrongpassword',
    });
    expect(bad.status).toBe(401);
  });

  it('rejects invalid JWT, blocks fan from admin simulator, and allows admin access', async () => {
    const noToken = await request(app).post('/api/matches/demo/simulate');
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badToken.status).toBe(401);

    const fanRes = await request(app).post('/api/auth/signup').send({
      name: 'Regular Fan',
      email: 'fan@example.com',
      password: 'password123',
    });
    const fanBlocked = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanRes.body.token}`);
    expect(fanBlocked.status).toBe(403);

    const adminHash = await bcrypt.hash('adminpass', 10);
    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: adminHash,
      role: 'admin',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'adminpass',
    });

    const simRes = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    expect(simRes.status).toBe(200);
    expect(simRes.body.running).toBe(true);
  });
});
