import { URL } from 'node:url';
import { WebSocketServer } from 'ws';
import { env, getAllowedOrigins } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { logger } from '../utils/logger.js';
import { connectionManager } from './connectionManager.js';

function isOriginAllowed(origin) {
  if (!origin) return true; // Allow non-browser clients (e.g., integration tests / curl).
  if (!env.isProduction) return true;
  const allowed = getAllowedOrigins();
  if (allowed.length === 0) return true;
  return allowed.includes(origin.replace(/\/+$/, ''));
}

export function attachWebSocketServer(httpServer) {
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
  });

  // Heartbeat cleans up dead/dropped TCP sockets cleanly.
  const heartbeat = setInterval(() => {
    for (const client of connectionManager.getAllClients()) {
      const ws = client.ws;
      if (ws.isAlive === false) {
        connectionManager.removeClient(client);
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        connectionManager.removeClient(client);
      }
    }
  }, 30000);
  heartbeat.unref?.();

  wss.on('connection', async (ws, req) => {
    let client = null;
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    try {
      const origin = req.headers.origin;
      if (!isOriginAllowed(origin)) {
        ws.close(1008, 'Origin not allowed');
        return;
      }

      const parsedUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
      const matchId = (parsedUrl.searchParams.get('matchId') || '').trim();
      const rawSince = parsedUrl.searchParams.get('since') ?? '0';
      const since = Math.max(0, Number.isFinite(Number(rawSince)) ? Math.floor(Number(rawSince)) : 0);

      if (!matchId || !/^[a-zA-Z0-9_-]{1,64}$/.test(matchId)) {
        ws.close(1008, 'Valid matchId query parameter is required');
        return;
      }

      const matchExists = await Match.exists({ matchId });
      if (!matchExists) {
        ws.close(1008, `Match "${matchId}" not found`);
        return;
      }

      // 1. Register subscriber FIRST with buffering enabled (race-safe replay).
      client = connectionManager.addClient(matchId, ws, since);

      ws.on('close', () => {
        connectionManager.removeClient(client);
      });
      ws.on('error', (err) => {
        logger.warn('WebSocket client error', { matchId, message: err.message });
        connectionManager.removeClient(client);
      });

      // 2. Fetch persisted missed balls strictly after `since` in ascending seq order.
      const missedDocs = await Ball.find({
        matchId,
        seq: { $gt: since },
      })
        .sort({ seq: 1 })
        .lean(false);

      const missedBalls = missedDocs.map((doc) => doc.toJSON());

      // 3. Deliver missed history first, then flush buffered live events without duplicates.
      connectionManager.finishReplay(client, missedBalls);

      logger.debug('WebSocket client subscribed', {
        matchId,
        since,
        replayed: missedBalls.length,
        totalClients: connectionManager.getClientCount(matchId),
      });
    } catch (err) {
      logger.error('WebSocket connection setup error', { message: err.message });
      if (client) connectionManager.removeClient(client);
      try {
        ws.close(1011, 'Internal server error');
      } catch {
        // Ignore close errors.
      }
    }
  });

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  return wss;
}
