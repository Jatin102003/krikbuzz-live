/**
 * Native Browser WebSocket client for Krikbuzz Live.
 *
 * Contract: /ws?matchId=<id>&since=<seq>
 * Uses native WebSocket exclusively (NOT Socket.IO).
 * Handles automatic reconnection with exponential backoff and supports
 * missed-ball recovery via an optional `onBeforeReconnect` callback.
 */

export function buildWebSocketUrl(matchId, since = 0) {
  const rawWsBase = (import.meta.env.VITE_WS_URL || '').replace(/\/+$/, '');
  const rawApiBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

  let base = rawWsBase;
  if (!base && rawApiBase) {
    if (rawApiBase.startsWith('https://')) {
      base = rawApiBase.replace(/^https:\/\//, 'wss://');
    } else if (rawApiBase.startsWith('http://')) {
      base = rawApiBase.replace(/^http:\/\//, 'ws://');
    } else {
      base = rawApiBase;
    }
  }
  if (!base && typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    base = `${protocol}//${window.location.host}`;
  }

  // Ensure /ws path is appended exactly once.
  const wsEndpoint = base.endsWith('/ws') ? base : `${base}/ws`;
  const safeSince =
    Number.isFinite(Number(since)) && Number(since) >= 0 ? Math.floor(Number(since)) : 0;
  const params = new URLSearchParams({
    matchId: String(matchId),
    since: String(safeSince),
  });
  return `${wsEndpoint}?${params.toString()}`;
}

export class MatchWebSocketClient {
  constructor({
    matchId,
    initialSeq = 0,
    onStatusChange,
    onMessage,
    onError,
    onBeforeReconnect,
  }) {
    this.matchId = matchId;
    this.lastSeq = Number.isFinite(Number(initialSeq)) ? Number(initialSeq) : 0;
    this.onStatusChange = onStatusChange;
    this.onMessage = onMessage;
    this.onError = onError;
    this.onBeforeReconnect = onBeforeReconnect;

    this.socket = null;
    this.reconnectTimer = null;
    this.reconnectAttempt = 0;
    this.isManuallyClosed = false;
    this.hasConnectedOnce = false;
    this.isRecovering = false;
  }

  setLastSeq(seq) {
    const num = Number(seq);
    if (Number.isFinite(num) && num > this.lastSeq) {
      this.lastSeq = num;
    }
  }

  getLastSeq() {
    return this.lastSeq;
  }

  emitStatus(status, detail = null) {
    if (typeof this.onStatusChange === 'function') {
      this.onStatusChange(status, detail);
    }
  }

  connect() {
    if (this.isManuallyClosed) return;
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const url = buildWebSocketUrl(this.matchId, this.lastSeq);
    this.emitStatus(this.hasConnectedOnce ? 'reconnecting' : 'connecting', {
      attempt: this.reconnectAttempt,
      since: this.lastSeq,
    });

    try {
      this.socket = new WebSocket(url);
    } catch (err) {
      if (typeof this.onError === 'function') {
        this.onError(err);
      }
      this.scheduleReconnect();
      return;
    }

    this.socket.onopen = () => {
      if (this.isManuallyClosed) {
        this.socket.close();
        return;
      }
      this.hasConnectedOnce = true;
      this.reconnectAttempt = 0;
      this.emitStatus('connected', { since: this.lastSeq });
    };

    this.socket.onmessage = (event) => {
      if (this.isManuallyClosed) return;
      let parsed;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        // Ignore malformed non-JSON frames safely.
        return;
      }
      if (typeof this.onMessage === 'function') {
        this.onMessage(parsed);
      }
    };

    this.socket.onerror = (event) => {
      if (this.isManuallyClosed) return;
      if (typeof this.onError === 'function') {
        this.onError(event);
      }
    };

    this.socket.onclose = (event) => {
      this.socket = null;
      if (this.isManuallyClosed) {
        this.emitStatus('disconnected', { clean: true, code: event.code });
        return;
      }
      this.emitStatus('disconnected', { clean: event.wasClean, code: event.code });
      this.scheduleReconnect();
    };
  }

  scheduleReconnect() {
    if (this.isManuallyClosed || this.reconnectTimer) return;
    const baseDelay = Math.min(15000, 1000 * Math.pow(2, this.reconnectAttempt));
    const jitter = Math.floor(Math.random() * 400);
    const delay = baseDelay + jitter;
    this.reconnectAttempt += 1;

    this.emitStatus('reconnecting', {
      attempt: this.reconnectAttempt,
      retryInMs: delay,
      since: this.lastSeq,
    });

    this.reconnectTimer = window.setTimeout(async () => {
      this.reconnectTimer = null;
      if (this.isManuallyClosed) return;

      if (typeof this.onBeforeReconnect === 'function' && !this.isRecovering) {
        this.isRecovering = true;
        try {
          const updatedSeq = await this.onBeforeReconnect(this.lastSeq);
          if (typeof updatedSeq === 'number' && updatedSeq > this.lastSeq) {
            this.lastSeq = updatedSeq;
          }
        } catch {
          // Proceed with WS reconnect even if HTTP replay fails temporarily.
        } finally {
          this.isRecovering = false;
        }
      }

      if (!this.isManuallyClosed) {
        this.connect();
      }
    }, delay);
  }

  reconnectNow() {
    if (this.isManuallyClosed) return;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      try {
        this.socket.onclose = null;
        this.socket.close();
      } catch {
        // Ignore close errors.
      }
      this.socket = null;
    }
    this.reconnectAttempt = 0;
    this.connect();
  }

  disconnect() {
    this.isManuallyClosed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      try {
        this.socket.onopen = null;
        this.socket.onmessage = null;
        this.socket.onerror = null;
        this.socket.onclose = null;
        if (
          this.socket.readyState === WebSocket.OPEN ||
          this.socket.readyState === WebSocket.CONNECTING
        ) {
          this.socket.close(1000, 'Component unmounted');
        }
      } catch {
        // Ignore close errors on teardown.
      }
      this.socket = null;
    }
  }
}
