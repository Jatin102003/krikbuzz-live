import { env } from '../config/env.js';
import { Match } from '../models/Match.js';
import { recordBall } from '../services/matchService.js';
import { logger } from '../utils/logger.js';
import { generateRealisticDelivery } from './ballGenerator.js';

/**
 * Per-match simulator loop that generates at least one persisted ball every
 * `intervalMs` (default 3000ms) without overlapping async executions.
 */
export class BallSimulator {
  constructor(matchId, intervalMs = env.simulatorIntervalMs) {
    this.matchId = matchId;
    this.intervalMs = intervalMs;
    this.timer = null;
    this.running = false;
    this.inFlight = false;
  }

  start() {
    if (this.running) return false;
    this.running = true;

    const tick = async () => {
      if (!this.running || this.inFlight) return;
      this.inFlight = true;
      try {
        const match = await Match.findOne({ matchId: this.matchId });
        if (!match) {
          logger.warn('Simulator match not found; stopping loop', { matchId: this.matchId });
          this.stop();
          return;
        }
        const delivery = generateRealisticDelivery(match);
        await recordBall(this.matchId, delivery, {
          emitEvents: true,
          generateCommentary: true,
          loopOnComplete: env.simulatorLoop,
        });
      } catch (err) {
        logger.error('Simulator tick failed', {
          matchId: this.matchId,
          message: err.message,
        });
      } finally {
        this.inFlight = false;
      }
    };

    // Emit the first delivery immediately on manual/auto start? Wait slightly so clients see live cadence.
    this.timer = setInterval(tick, this.intervalMs);
    this.timer.unref?.();
    logger.info('Ball simulator started', {
      matchId: this.matchId,
      intervalMs: this.intervalMs,
      loop: env.simulatorLoop,
    });
    return true;
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      logger.info('Ball simulator stopped', { matchId: this.matchId });
    }
  }

  isRunning() {
    return this.running;
  }
}
