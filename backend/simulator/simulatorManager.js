import { randomUUID } from 'node:crypto';
import { getRedisClient } from '../config/redis.js';
import { logger } from '../utils/logger.js';
import { BallSimulator } from './ballSimulator.js';

const INSTANCE_ID = randomUUID();
const LOCK_TTL_MS = 15000;

/**
 * Ensures only one active simulator loop per match in-process (and across
 * instances using a Redis lease lock when REDIS_URL is configured).
 */
class SimulatorManager {
  constructor() {
    this.simulators = new Map();
    this.lockRenewers = new Map();
  }

  async acquireDistributedLock(matchId) {
    const redis = getRedisClient();
    if (!redis) return true;
    const key = `krikbuzz:sim_lock:${matchId}`;
    const result = await redis.set(key, INSTANCE_ID, 'PX', LOCK_TTL_MS, 'NX');
    if (result !== 'OK') {
      const currentOwner = await redis.get(key);
      return currentOwner === INSTANCE_ID;
    }

    const renew = setInterval(async () => {
      try {
        const owner = await redis.get(key);
        if (owner === INSTANCE_ID) {
          await redis.pexpire(key, LOCK_TTL_MS);
        }
      } catch (err) {
        logger.warn('Failed to renew Redis simulator lock', { matchId, message: err.message });
      }
    }, Math.floor(LOCK_TTL_MS / 2));
    renew.unref?.();
    this.lockRenewers.set(matchId, renew);
    return true;
  }

  async releaseDistributedLock(matchId) {
    const renew = this.lockRenewers.get(matchId);
    if (renew) {
      clearInterval(renew);
      this.lockRenewers.delete(matchId);
    }
    const redis = getRedisClient();
    if (!redis) return;
    const key = `krikbuzz:sim_lock:${matchId}`;
    try {
      const owner = await redis.get(key);
      if (owner === INSTANCE_ID) {
        await redis.del(key);
      }
    } catch {
      // Ignore cleanup errors.
    }
  }

  async startSimulator(matchId, intervalMs) {
    const existing = this.simulators.get(matchId);
    if (existing && existing.isRunning()) {
      return { started: false, alreadyRunning: true, matchId };
    }

    const acquired = await this.acquireDistributedLock(matchId);
    if (!acquired) {
      return {
        started: false,
        alreadyRunning: true,
        matchId,
        note: 'Another backend instance currently owns the simulator lock.',
      };
    }

    const sim = new BallSimulator(matchId, intervalMs);
    this.simulators.set(matchId, sim);
    sim.start();
    return { started: true, alreadyRunning: false, matchId };
  }

  async stopSimulator(matchId) {
    const sim = this.simulators.get(matchId);
    if (sim) {
      sim.stop();
      this.simulators.delete(matchId);
    }
    await this.releaseDistributedLock(matchId);
  }

  async stopAll() {
    const ids = Array.from(this.simulators.keys());
    await Promise.all(ids.map((id) => this.stopSimulator(id)));
  }

  isRunning(matchId) {
    return Boolean(this.simulators.get(matchId)?.isRunning());
  }
}

export const simulatorManager = new SimulatorManager();
