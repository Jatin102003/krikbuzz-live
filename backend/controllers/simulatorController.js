import { env } from '../config/env.js';
import { getMatchOrThrow } from '../services/matchService.js';
import { simulatorManager } from '../simulator/simulatorManager.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const simulateMatchController = asyncHandler(async (req, res) => {
  const match = await getMatchOrThrow(req.params.id);
  const status = await simulatorManager.startSimulator(
    match.matchId,
    env.simulatorIntervalMs
  );

  if (status.alreadyRunning) {
    return res.status(200).json({
      message: status.note || `Simulator is already running for match "${match.matchId}".`,
      running: true,
      alreadyRunning: true,
      matchId: match.matchId,
    });
  }

  return res.status(200).json({
    message: `Ball simulator started for match "${match.matchId}" (${env.simulatorIntervalMs}ms interval).`,
    running: true,
    alreadyRunning: false,
    matchId: match.matchId,
  });
});
