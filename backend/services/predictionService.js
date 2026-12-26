import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { ApiError } from '../utils/ApiError.js';
import { calculatePredictionPoints } from './scoreService.js';

export async function submitPrediction({ userId, matchId, innings, over, bucket }) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw ApiError.notFound(`Match "${matchId}" not found.`);
  }

  if (match.status === 'completed') {
    throw ApiError.badRequest('Match is completed. Predictions are closed.');
  }

  // Reject predictions for past innings or overs that have already started/finished.
  if (innings < match.currentInnings) {
    throw ApiError.badRequest(`Innings ${innings} has already completed.`);
  }

  if (innings === match.currentInnings) {
    const ballsInCurrentOver = (match.legalBalls || 0) % 6;
    const currentOverNumber = Math.floor((match.legalBalls || 0) / 6) + 1;

    if (over < currentOverNumber) {
      throw ApiError.badRequest(`Over ${over} has already completed.`);
    }
    if (over === currentOverNumber && ballsInCurrentOver > 0) {
      throw ApiError.badRequest(
        `Over ${over} has already started and is locked for predictions.`
      );
    }
    // Also double-check persisted balls in case an illegal first ball (wide/nb) was bowled.
    if (over === currentOverNumber) {
      const existingBall = await Ball.exists({
        matchId,
        cycle: match.cycle || 1,
        innings,
        over,
      });
      if (existingBall) {
        throw ApiError.badRequest(
          `Over ${over} has already started and is locked for predictions.`
        );
      }
    }
  }

  if (over > (match.totalOvers || 20)) {
    throw ApiError.badRequest(
      `Over ${over} exceeds the match limit of ${match.totalOvers} overs.`
    );
  }

  try {
    const prediction = await Prediction.create({
      userId,
      matchId,
      cycle: match.cycle || 1,
      innings,
      over,
      bucket,
      status: 'pending',
      points: null,
      actualRuns: null,
    });

    return prediction.toJSON();
  } catch (err) {
    if (err?.code === 11000) {
      throw ApiError.conflict(
        `You have already submitted a prediction for Innings ${innings}, Over ${over}.`
      );
    }
    throw err;
  }
}

export async function evaluateOverPredictions(matchId, cycle, innings, over) {
  const pending = await Prediction.find({
    matchId,
    cycle,
    innings,
    over,
    status: 'pending',
  });

  if (pending.length === 0) return [];

  const overBalls = await Ball.find({ matchId, cycle, innings, over });
  if (overBalls.length === 0) return [];

  const actualRuns = overBalls.reduce((sum, b) => sum + (Number(b.totalRuns) || 0), 0);
  const results = [];

  for (const prediction of pending) {
    const { points, status } = calculatePredictionPoints(prediction.bucket, actualRuns);
    prediction.actualRuns = actualRuns;
    prediction.points = points;
    prediction.status = status;
    await prediction.save();
    results.push(prediction.toJSON());
  }

  return results;
}
