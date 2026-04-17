import { createQueue } from './queue';

export interface LLMJobData {
  jobId: string;
  userId: string;
  prompt: string;
}

export const llmQueue = createQueue<LLMJobData>('llm');

export async function enqueueLLMJob(data: LLMJobData): Promise<string> {
  const job = await llmQueue.add('generate-strategy', data, {
    attempts: 2,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: 50,
    removeOnFail: 100,
  });
  return job.id ?? '';
}
