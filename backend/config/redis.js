import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let redisClient = null;
let redisPub = null;
let redisSub = null;
let redisEnabled = false;

export async function initRedis() {
  if (!env.redisUrl) {
    logger.info('REDIS_URL not set; running with in-memory event bus and rate limiter');
    return { enabled: false };
  }

  try {
    const commonOpts = {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
    };

    redisClient = new Redis(env.redisUrl, commonOpts);
    redisPub = new Redis(env.redisUrl, commonOpts);
    redisSub = new Redis(env.redisUrl, commonOpts);

    for (const [name, client] of [
      ['client', redisClient],
      ['pub', redisPub],
      ['sub', redisSub],
    ]) {
      client.on('error', (err) => {
        logger.warn(`Redis ${name} error`, { message: err.message });
      });
    }

    await Promise.all([redisClient.connect(), redisPub.connect(), redisSub.connect()]);
    redisEnabled = true;
    logger.info('Redis connected (pub/sub, distributed rate limiting, simulator locks enabled)');
    return { enabled: true };
  } catch (err) {
    logger.warn('Redis unavailable; falling back to single-instance in-memory mode', {
      message: err.message,
    });
    await closeRedis();
    return { enabled: false };
  }
}

export function isRedisEnabled() {
  return redisEnabled;
}

export function getRedisClient() {
  return redisEnabled ? redisClient : null;
}

export function getRedisPub() {
  return redisEnabled ? redisPub : null;
}

export function getRedisSub() {
  return redisEnabled ? redisSub : null;
}

export async function closeRedis() {
  redisEnabled = false;
  const clients = [redisClient, redisPub, redisSub].filter(Boolean);
  redisClient = null;
  redisPub = null;
  redisSub = null;
  await Promise.allSettled(clients.map((c) => c.quit().catch(() => c.disconnect())));
}
