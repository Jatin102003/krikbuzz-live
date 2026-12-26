import { postChatMessage } from '../services/chatService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const postChatController = asyncHandler(async (req, res) => {
  const result = await postChatMessage({
    matchId: req.params.id,
    user: req.user,
    text: req.body.text,
  });
  res.status(201).json(result);
});
