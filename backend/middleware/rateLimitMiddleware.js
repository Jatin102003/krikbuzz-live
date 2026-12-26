import rateLimit from 'express-rate-limit';
import { getRedisClient } from '../config/redis.js';
import { ApiError } from '../utils/ApiError.js';

const CHAT_LIMIT_MAX = 5;
const CHAT_LIMIT_WINDOW_MS = 10000;

// In-memory sliding window map used when Redis is not configured.
const userChatWindows = new Map();

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health' || req.path === '/api/health',
  message: {
    error: 'Too many requests from this IP. Please try again shortly.',
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please try again later.',
  },
});

export function resetChatRateLimitStore() {
  userChatWindows.clear();
}

/**
 * Enforces max 5 chat messages per 10 seconds per authenticated user.
 * Uses Redis sorted sets when Redis is connected; falls back to sliding window in memory.
 */
export async function chatRateLimiter(req, res, next) {
  const userId = req.user?.id || req.ip;
  const now = Date.now();
  const windowStart = now - CHAT_LIMIT_WINDOW_MS;

  const redis = getRedisClient();
  if (redis) {
    const key = `krikbuzz:chat_rl:${userId}`;
    try {
      const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
      await redis.zremrangebyscore(key, 0, windowStart);
      const count = await redis.zcard(key);

      if (count >= CHAT_LIMIT_MAX) {
        const oldest = await redis.zrange(key, 0, 0, 'WITHSCORES');
        const oldestTs = oldest.length === 2 ? Number(oldest[1]) : now;
        const retryAfterSec = Math.max(1, Math.ceil((oldestTs + CHAT_LIMIT_WINDOW_MS - now) / 1000));
        res.set('Retry-After', String(retryAfterSec));
        return next(
          ApiError.tooManyRequests(
            `Rate limit exceeded: maximum ${CHAT_LIMIT_MAX} messages per 10 seconds. Retry in ${retryAfterSec}s.`
          )
        );
      }

      await redis
        .multi()
        .zadd(key, now, member)
        .pexpire(key, CHAT_LIMIT_WINDOW_MS + 1000)
        .exec();
      return next();
    } catch {
      // Fall through to in-memory limiter if Redis hiccups.
    }
  }

  const timestamps = (userChatWindows.get(userId) || []).filter((ts) => ts > windowStart);
  if (timestamps.length >= CHAT_LIMIT_MAX) {
    const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + CHAT_LIMIT_WINDOW_MS - now) / 1000));
    res.set('Retry-After', String(retryAfterSec));
    userChatWindows.set(userId, timestamps);
    return next(
      ApiError.tooManyRequests(
        `Rate limit exceeded: maximum ${CHAT_LIMIT_MAX} messages per 10 seconds. Retry in ${retryAfterSec}s.`
      )
    );
  }

  timestamps.push(now);
  userChatWindows.set(userId, timestamps);
  return next();
}
