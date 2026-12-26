import { Router } from 'express';
import { submitPredictionController } from '../controllers/predictionController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { predictionSchema } from '../validators/predictionValidator.js';

const router = Router({ mergeParams: true });

router.post(
  '/',
  authenticate,
  requireRole('fan'),
  validateBody(predictionSchema),
  submitPredictionController
);

export default router;
