import { Router } from 'express';
import { postChatController } from '../controllers/chatController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { chatRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { chatMessageSchema } from '../validators/chatValidator.js';

const router = Router({ mergeParams: true });

router.post(
  '/',
  authenticate,
  chatRateLimiter,
  validateBody(chatMessageSchema),
  postChatController
);

export default router;
