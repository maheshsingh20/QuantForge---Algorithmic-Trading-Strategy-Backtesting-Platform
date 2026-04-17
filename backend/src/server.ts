import http from 'http';
import app from './app';
import { env } from './config/env';
import { connectDB } from './config/db';
import { getRedisClient } from './config/redis';
import { initSocketServer } from './sockets/socket';
import logger from './utils/logger';

async function bootstrap(): Promise<void> {
  // Connect to MongoDB
  await connectDB();

  // Ensure Redis is connected
  const redis = getRedisClient();
  await redis.ping();
  logger.info('Redis connection verified');

  // Create HTTP server and attach Socket.io
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info(`ATP server running on port ${env.PORT}`, { env: env.NODE_ENV });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', { error: err });
  process.exit(1);
});
