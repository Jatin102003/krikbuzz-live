import { answerMatchQuestion } from '../services/aiService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const askMatchController = asyncHandler(async (req, res) => {
  const result = await answerMatchQuestion(req.params.id, req.body.question);
  res.status(200).json(result);
});
