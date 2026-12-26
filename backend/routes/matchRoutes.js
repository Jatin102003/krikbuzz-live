import { Router } from 'express';
import { askMatchController } from '../controllers/askController.js';
import { getBallsController } from '../controllers/ballController.js';
import { getMatchesController } from '../controllers/matchController.js';
import { simulateMatchController } from '../controllers/simulatorController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { askQuestionSchema } from '../validators/chatValidator.js';

const router = Router();

router.get('/', getMatchesController);
router.get('/:id/balls', getBallsController);
router.post('/:id/ask', authenticate, validateBody(askQuestionSchema), askMatchController);
router.post('/:id/simulate', authenticate, requireRole('admin'), simulateMatchController);

export default router;
