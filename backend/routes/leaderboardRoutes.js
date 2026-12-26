import { Router } from 'express';
import { getLeaderboardController } from '../controllers/leaderboardController.js';

const router = Router({ mergeParams: true });

router.get('/', getLeaderboardController);

export default router;
