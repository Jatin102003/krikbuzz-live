import { Router } from 'express';
import authRoutes from './authRoutes.js';
import chatRoutes from './chatRoutes.js';
import leaderboardRoutes from './leaderboardRoutes.js';
import matchRoutes from './matchRoutes.js';
import predictionRoutes from './predictionRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

router.use('/auth', authRoutes);
router.use('/matches', matchRoutes);
router.use('/matches/:id/predictions', predictionRoutes);
router.use('/matches/:id/leaderboard', leaderboardRoutes);
router.use('/matches/:id/chat', chatRoutes);

export default router;
