import http from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createApp } from '../app.js';
import { ensureDemoMatch, recordBall } from '../services/matchService.js';
import { attachWebSocketServer } from '../websocket/websocketServer.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './testDb.js';

let server;
let wss;
let port;

function openClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages = [];
    ws.on('message', (data) => messages.push(JSON.parse(data.toString())));
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitForCount(arr, count, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (arr.length < count && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 30));
  }
}

beforeAll(async () => {
  await connectTestDB();
  const app = createApp();
  server = http.createServer(app);
  wss = attachWebSocketServer(server);
  await new Promise((resolve) => server.listen(0, resolve));
  port = server.address().port;
});

beforeEach(async () => {
  await clearTestDB();
  await ensureDemoMatch();
});

afterAll(async () => {
  await new Promise((resolve) => wss.close(() => resolve()));
  await new Promise((resolve) => server.close(() => resolve()));
  await disconnectTestDB();
});

describe('M3 - Native WebSocket & Replay', () => {
  it('broadcasts persisted ball events to multiple clients and replays missed balls on reconnect without duplicates', async () => {
    await recordBall('demo', { runs: 1 }, { emitEvents: true, generateCommentary: false });
    await recordBall('demo', { runs: 4 }, { emitEvents: true, generateCommentary: false });

    const c1 = await openClient(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);
    const c2 = await openClient(`ws://127.0.0.1:${port}/ws?matchId=demo&since=1`);

    await waitForCount(c1.messages, 2);
    await waitForCount(c2.messages, 1);

    expect(c1.messages.filter((m) => m.type === 'ball').map((m) => m.seq)).toEqual([1, 2]);
    expect(c2.messages.filter((m) => m.type === 'ball').map((m) => m.seq)).toEqual([2]);

    // Disconnect client 2, emit two new balls, reconnect with since=2
    c2.ws.close();
    await recordBall('demo', { runs: 6 }, { emitEvents: true, generateCommentary: false });
    await recordBall('demo', { runs: 2 }, { emitEvents: true, generateCommentary: false });

    await waitForCount(c1.messages, 4);
    expect(c1.messages.filter((m) => m.type === 'ball').map((m) => m.seq)).toEqual([1, 2, 3, 4]);

    const c2Reconnected = await openClient(`ws://127.0.0.1:${port}/ws?matchId=demo&since=2`);
    await waitForCount(c2Reconnected.messages, 2);
    const replayedSeqs = c2Reconnected.messages.filter((m) => m.type === 'ball').map((m) => m.seq);
    expect(replayedSeqs).toEqual([3, 4]);

    c1.ws.close();
    c2Reconnected.ws.close();
  });
});
