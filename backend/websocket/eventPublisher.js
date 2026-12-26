import { getRedisPub, getRedisSub, isRedisEnabled } from '../config/redis.js';
import { logger } from '../utils/logger.js';
import { connectionManager } from './connectionManager.js';

const REDIS_CHANNEL = 'krikbuzz:match_events';
let subscribed = false;

export async function initEventPublisher() {
  const sub = getRedisSub();
  if (!sub || subscribed) return;

  try {
    await sub.subscribe(REDIS_CHANNEL);
    sub.on('message', (channel, raw) => {
      if (channel !== REDIS_CHANNEL) return;
      try {
        const envelope = JSON.parse(raw);
        if (envelope?.matchId && envelope?.event) {
          connectionManager.broadcast(envelope.matchId, envelope.event);
        }
      } catch (err) {
        logger.warn('Failed to parse Redis pub/sub event', { message: err.message });
      }
    });
    subscribed = true;
    logger.info('Event publisher subscribed to Redis channel', { channel: REDIS_CHANNEL });
  } catch (err) {
    logger.warn('Could not subscribe to Redis pub/sub; falling back to local broadcast', {
      message: err.message,
    });
  }
}

export function publishMatchEvent(matchId, event) {
  if (isRedisEnabled()) {
    const pub = getRedisPub();
    if (pub) {
      pub
        .publish(REDIS_CHANNEL, JSON.stringify({ matchId, event }))
        .catch((err) => {
          logger.warn('Redis publish failed; broadcasting locally', { message: err.message });
          connectionManager.broadcast(matchId, event);
        });
      return;
    }
  }
  connectionManager.broadcast(matchId, event);
}
