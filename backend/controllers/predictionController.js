import { submitPrediction } from '../services/predictionService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const submitPredictionController = asyncHandler(async (req, res) => {
  const prediction = await submitPrediction({
    userId: req.user.id,
    matchId: req.params.id,
    innings: req.body.innings,
    over: req.body.over,
    bucket: req.body.bucket,
  });

  res.status(201).json({
    message: `Prediction locked for Innings ${prediction.innings}, Over ${prediction.over}.`,
    prediction,
  });
});
