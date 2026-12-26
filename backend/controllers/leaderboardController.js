import { getLeaderboard } from '../services/leaderboardService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getLeaderboardController = asyncHandler(async (req, res) => {
  const leaderboard = await getLeaderboard(req.params.id);
  res.status(200).json({ leaderboard });
});
