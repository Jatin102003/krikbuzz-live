import { Router } from 'express';
import { loginController, signupController } from '../controllers/authController.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { loginSchema, signupSchema } from '../validators/authValidator.js';

const router = Router();

router.post('/signup', authRateLimiter, validateBody(signupSchema), signupController);
router.post('/login', authRateLimiter, validateBody(loginSchema), loginController);

export default router;
