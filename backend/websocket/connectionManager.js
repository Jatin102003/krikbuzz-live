import { WebSocket } from 'ws';

/**
 * Tracks match-specific WebSocket subscribers and implements race-safe
 * buffering during historical ball replay so no events are lost or duplicated.
 */
class ConnectionManager {
  constructor() {
    this.channels = new Map(); // matchId -> Set<ClientState>
  }

  addClient(matchId, ws, initialSince = 0) {
    const client = {
      ws,
      matchId,
      isReplaying: true,
      replayBuffer: [],
      lastSentSeq: Math.max(0, Number(initialSince) || 0),
    };

    if (!this.channels.has(matchId)) {
      this.channels.set(matchId, new Set());
    }
    this.channels.get(matchId).add(client);
    return client;
  }

  removeClient(client) {
    if (!client) return;
    const set = this.channels.get(client.matchId);
    if (!set) return;
    set.delete(client);
    if (set.size === 0) {
      this.channels.delete(client.matchId);
    }
  }

  safeSend(client, event) {
    if (!client || client.ws.readyState !== WebSocket.OPEN) return false;
    if (event?.type === 'ball' && typeof event.seq === 'number') {
      if (event.seq <= client.lastSentSeq) {
        return false; // Duplicate suppression
      }
      client.lastSentSeq = event.seq;
    }
    try {
      client.ws.send(JSON.stringify(event));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Flushes historical missed balls first, then replays any live events that
   * arrived while the DB query was running (deduplicated strictly by seq).
   */
  finishReplay(client, historicalBalls = []) {
    if (!client) return;
    const sortedHistory = [...historicalBalls].sort(
      (a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0)
    );

    for (const ball of sortedHistory) {
      this.safeSend(client, ball);
    }

    const buffered = client.replayBuffer;
    client.replayBuffer = [];
    for (const event of buffered) {
      this.safeSend(client, event);
    }

    client.isReplaying = false;
  }

  broadcast(matchId, event) {
    const set = this.channels.get(matchId);
    if (!set || set.size === 0) return;

    for (const client of set) {
      if (client.ws.readyState !== WebSocket.OPEN) {
        this.removeClient(client);
        continue;
      }
      if (client.isReplaying) {
        client.replayBuffer.push(event);
      } else {
        this.safeSend(client, event);
      }
    }
  }

  getClientCount(matchId = null) {
    if (matchId) return this.channels.get(matchId)?.size || 0;
    let total = 0;
    for (const set of this.channels.values()) total += set.size;
    return total;
  }

  getAllClients() {
    const list = [];
    for (const set of this.channels.values()) {
      for (const client of set) list.push(client);
    }
    return list;
  }
}

export const connectionManager = new ConnectionManager();
