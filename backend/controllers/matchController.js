import { listMatches } from '../services/matchService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMatchesController = asyncHandler(async (_req, res) => {
  const matches = await listMatches();
  res.status(200).json({ matches });
});
