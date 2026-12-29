import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './app.js';
import { syncKnowledgeBase } from './services/knowledge.service.js';
import { ensureBootstrapAdmin } from './services/auth.service.js';
import { startScheduler, stopScheduler } from './services/scheduler.js';

const start = async () => {
  try {
    await connectDatabase();
    await syncKnowledgeBase();
    await ensureBootstrapAdmin();
  } catch (err) {
    logger.fatal({ err }, 'Startup failed - is MongoDB running and MONGODB_URI correct?');
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`SecureWeb API listening on http://localhost:${env.PORT}/api (docs: /api/docs)`);
  });

  startScheduler();

  const shutdown = (signal) => {
    logger.info({ signal }, 'Shutting down gracefully');
    stopScheduler();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => logger.error({ reason }, 'Unhandled promise rejection'));
};

start();
