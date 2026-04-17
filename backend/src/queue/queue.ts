import { Queue, QueueOptions } from 'bullmq';
import { env } from '../config/env';

const connection = { url: env.REDIS_URL };

export function createQueue<T>(name: string, opts?: Partial<QueueOptions>): Queue<T> {
  return new Queue<T>(name, { connection, ...opts });
}
