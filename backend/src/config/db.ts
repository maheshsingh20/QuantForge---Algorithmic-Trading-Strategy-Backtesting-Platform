import mongoose from 'mongoose';
import { env } from './env';
import logger from '../utils/logger';

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1000;

async function connectWithRetry(attempt = 1): Promise<void> {
  try {
    await mongoose.connect(env.MONGO_URI);
    logger.info('MongoDB connected successfully');
  } catch (err) {
    if (attempt >= MAX_RETRIES) {
      logger.error(`MongoDB connection failed after ${MAX_RETRIES} attempts`, { error: err });
      throw err;
    }
    const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
    logger.warn(`MongoDB connection attempt ${attempt} failed. Retrying in ${delay}ms...`, { error: err });
    await new Promise((resolve) => setTimeout(resolve, delay));
    return connectWithRetry(attempt + 1);
  }
}

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  logger.info('MongoDB reconnected');
});

mongoose.connection.on('error', (err) => {
  logger.error('MongoDB connection error', { error: err });
});

export async function connectDB(): Promise<void> {
  await connectWithRetry();
}

export default connectDB;
