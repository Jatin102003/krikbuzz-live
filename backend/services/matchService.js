import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { publishMatchEvent } from '../websocket/eventPublisher.js';
import { generateBallCommentary } from './aiService.js';
import { getLeaderboard } from './leaderboardService.js';
import { evaluateOverPredictions } from './predictionService.js';
import { computeNextScoreState, normalizeDelivery } from './scoreService.js';

// Per-match async queue prevents concurrent deliveries from racing on seq or score counters.
const matchLocks = new Map();

function withMatchLock(matchId, task) {
  const prev = matchLocks.get(matchId) || Promise.resolve();
  const next = prev.then(task, task);
  matchLocks.set(
    matchId,
    next.finally(() => {
      if (matchLocks.get(matchId) === next) {
        matchLocks.delete(matchId);
      }
    })
  );
  return next;
}

export async function ensureDemoMatch() {
  const existing = await Match.findOne({ matchId: 'demo' });
  if (existing) return existing;

  const created = await Match.create({
    matchId: 'demo',
    title: 'Krikbuzz Live Demo · India vs Australia',
    venue: 'Wankhede Stadium, Mumbai',
    teamA: 'India',
    teamB: 'Australia',
    totalOvers: env.simulatorTotalOvers,
    status: 'live',
    currentInnings: 1,
    currentOver: 1,
    totalRuns: 0,
    totalWickets: 0,
    legalBalls: 0,
    runRate: 0,
    target: null,
    lastSeq: 0,
    cycle: 1,
  });

  logger.info('Seeded default demo match', { matchId: created.matchId });
  return created;
}

export async function listMatches() {
  await ensureDemoMatch();
  const matches = await Match.find().sort({ matchId: 1 });
  return matches.map((m) => m.toJSON());
}

export async function getMatchOrThrow(matchId) {
  if (!matchId || typeof matchId !== 'string') {
    throw ApiError.badRequest('Invalid match ID.');
  }
  const match = await Match.findOne({ matchId: matchId.trim() });
  if (!match) {
    throw ApiError.notFound(`Match "${matchId}" not found.`);
  }
  return match;
}

export async function getBallsSince(matchId, since = 0, limit = 500) {
  await getMatchOrThrow(matchId);
  const safeSince = Math.max(0, Number.isFinite(Number(since)) ? Math.floor(Number(since)) : 0);
  const safeLimit = Math.min(2000, Math.max(1, Number(limit) || 500));

  const balls = await Ball.find({
    matchId,
    seq: { $gt: safeSince },
  })
    .sort({ seq: 1 })
    .limit(safeLimit);

  return balls.map((b) => b.toJSON());
}

/**
 * Generates AI commentary asynchronously so live score updates are NEVER blocked.
 */
function queueAsyncCommentary(ballDoc) {
  setImmediate(async () => {
    try {
      const { commentary, isAi } = await generateBallCommentary(ballDoc);
      if (!commentary) return;

      await Ball.updateOne(
        { _id: ballDoc._id },
        { $set: { commentary, isAiCommentary: isAi } }
      );

      publishMatchEvent(ballDoc.matchId, {
        type: 'commentary',
        matchId: ballDoc.matchId,
        seq: ballDoc.seq,
        commentary,
        aiCommentary: commentary,
        isAiCommentary: isAi,
      });
    } catch (err) {
      logger.warn('Async AI commentary generation failed', {
        matchId: ballDoc.matchId,
        seq: ballDoc.seq,
        message: err.message,
      });
    }
  });
}

/**
 * Records a delivery atomically:
 *  1. Computes normalized cricket score update via scoreService
 *  2. Persists Ball document with strictly incremented seq
 *  3. Updates Match scoreboard document
 *  4. Broadcasts ball event over WebSocket ONLY AFTER DB persistence
 *  5. Evaluates predictions when an over completes
 *  6. Queues non-blocking AI commentary generation
 */
export async function recordBall(matchId, deliveryInput, options = { emitEvents: true, generateCommentary: true }) {
  return withMatchLock(matchId, async () => {
    const match = await getMatchOrThrow(matchId);
    const normalized = normalizeDelivery(deliveryInput);
    const nextState = computeNextScoreState(match, normalized);

    const nextSeq = (match.lastSeq || 0) + 1;
    const battingTeam = match.currentInnings === 2 ? match.teamB : match.teamA;
    const bowlingTeam = match.currentInnings === 2 ? match.teamA : match.teamB;

    const ballDoc = await Ball.create({
      matchId: match.matchId,
      seq: nextSeq,
      cycle: match.cycle || 1,
      innings: match.currentInnings,
      over: nextState.deliveryOver,
      ball: nextState.deliveryBall,
      battingTeam,
      bowlingTeam,
      batsman: deliveryInput.batsman || '',
      bowler: deliveryInput.bowler || '',
      runs: normalized.runs,
      extras: normalized.extras,
      extraType: normalized.extraType,
      totalRuns: normalized.totalRuns,
      isLegal: normalized.isLegal,
      isWicket: normalized.isWicket,
      wicketType: normalized.wicketType,
      commentary: '',
      isAiCommentary: false,
      scoreSnapshot: nextState.scoreSnapshot,
    });

    // Update match document counters.
    match.totalRuns = nextState.nextRuns;
    match.totalWickets = nextState.nextWickets;
    match.legalBalls = nextState.nextLegalBalls;
    match.runRate = nextState.nextRunRate;
    match.currentOver = nextState.nextCurrentOver;
    match.lastSeq = nextSeq;
    match.status = 'live';

    const maxLegalBalls = (match.totalOvers || 20) * 6;
    const inningsEnded =
      nextState.nextWickets >= 10 || nextState.nextLegalBalls >= maxLegalBalls;
    const targetChased =
      match.currentInnings === 2 &&
      match.target !== null &&
      nextState.nextRuns >= match.target;

    const completedOverInfo =
      nextState.overCompleted || inningsEnded || targetChased
        ? {
            cycle: match.cycle || 1,
            innings: match.currentInnings,
            over: nextState.deliveryOver,
          }
        : null;

    let matchTransitioned = false;
    if (match.currentInnings === 1 && inningsEnded) {
      match.innings1Score = {
        runs: match.totalRuns,
        wickets: match.totalWickets,
        legalBalls: match.legalBalls,
      };
      match.target = match.totalRuns + 1;
      match.currentInnings = 2;
      match.currentOver = 1;
      match.totalRuns = 0;
      match.totalWickets = 0;
      match.legalBalls = 0;
      match.runRate = 0;
      match.status = 'live';
      matchTransitioned = true;
    } else if (match.currentInnings === 2 && (inningsEnded || targetChased)) {
      if (options.loopOnComplete && env.simulatorLoop) {
        // Keep seq strictly increasing across demo loops so clients never see duplicate seqs.
        match.cycle = (match.cycle || 1) + 1;
        match.currentInnings = 1;
        match.currentOver = 1;
        match.totalRuns = 0;
        match.totalWickets = 0;
        match.legalBalls = 0;
        match.runRate = 0;
        match.target = null;
        match.innings1Score = { runs: null, wickets: null, legalBalls: null };
        match.status = 'live';
        matchTransitioned = true;
      } else {
        match.status = 'completed';
        matchTransitioned = true;
      }
    }

    await match.save();

    const payload = ballDoc.toJSON();

    // Broadcast ball ONLY after DB persistence succeeds.
    if (options.emitEvents) {
      publishMatchEvent(match.matchId, payload);
      if (matchTransitioned) {
        publishMatchEvent(match.matchId, {
          type: 'match',
          matchId: match.matchId,
          match: match.toJSON(),
        });
      }
    }

    // Evaluate completed over predictions and emit leaderboard update.
    let scoredPredictions = [];
    if (completedOverInfo) {
      try {
        scoredPredictions = await evaluateOverPredictions(
          match.matchId,
          completedOverInfo.cycle,
          completedOverInfo.innings,
          completedOverInfo.over
        );
        if (options.emitEvents && scoredPredictions.length > 0) {
          for (const pred of scoredPredictions) {
            publishMatchEvent(match.matchId, {
              type: 'prediction_result',
              matchId: match.matchId,
              userId: pred.userId,
              innings: pred.innings,
              over: pred.over,
              bucket: pred.bucket,
              actualRuns: pred.actualRuns,
              points: pred.points,
              status: pred.status,
              result: pred.status,
            });
          }
          const leaderboard = await getLeaderboard(match.matchId);
          publishMatchEvent(match.matchId, {
            type: 'leaderboard',
            matchId: match.matchId,
            leaderboard,
          });
        }
      } catch (err) {
        logger.error('Failed to evaluate over predictions', {
          matchId: match.matchId,
          error: err.message,
        });
      }
    }

    if (options.generateCommentary !== false) {
      queueAsyncCommentary(ballDoc);
    }

    return {
      ball: payload,
      match: match.toJSON(),
      scoredPredictions,
    };
  });
}
