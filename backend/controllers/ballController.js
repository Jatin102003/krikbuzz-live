import { getBallsSince } from '../services/matchService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getBallsController = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const since = req.query.since ?? 0;
  const limit = req.query.limit ?? 500;
  const balls = await getBallsSince(id, since, limit);
  res.status(200).json({ balls });
});
