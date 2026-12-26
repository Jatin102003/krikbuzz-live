import http from 'node:http';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { closeRedis, initRedis } from './config/redis.js';
import { ensureSeedAdmin } from './services/authService.js';
import { ensureDemoMatch } from './services/matchService.js';
import { simulatorManager } from './simulator/simulatorManager.js';
import { logger } from './utils/logger.js';
import { initEventPublisher } from './websocket/eventPublisher.js';
import { attachWebSocketServer } from './websocket/websocketServer.js';

async function bootstrap() {
  await connectDB();
  await ensureDemoMatch();
  await ensureSeedAdmin();

  await initRedis();
  await initEventPublisher();

  const app = createApp();
  const server = http.createServer(app);
  const wss = attachWebSocketServer(server);

  if (env.simulatorAutoStart) {
    await simulatorManager.startSimulator('demo', env.simulatorIntervalMs);
  }

  server.listen(env.port, () => {
    logger.info('Krikbuzz Live backend listening', {
      port: env.port,
      env: env.nodeEnv,
      wsPath: '/ws',
      aiConfigured: Boolean(env.aiApiKey),
      moderationRequired: env.aiModerationRequired,
    });
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('Graceful shutdown initiated', { signal });

    try {
      await simulatorManager.stopAll();
      await new Promise((resolve) => wss.close(() => resolve()));
      await new Promise((resolve) => server.close(() => resolve()));
      await closeRedis();
      await disconnectDB();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', { message: err.message });
      process.exit(1);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', {
      message: reason instanceof Error ? reason.message : String(reason),
    });
  });
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', { message: err.message });
  process.exit(1);
});
