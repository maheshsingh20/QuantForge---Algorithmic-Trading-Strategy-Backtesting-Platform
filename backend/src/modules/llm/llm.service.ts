import { randomUUID } from 'crypto';
import { enqueueLLMJob } from '../../queue/llm.queue';
import type { GenerateStrategyDto } from './llm.validation';

export class LLMService {
  async generateStrategy(userId: string, dto: GenerateStrategyDto): Promise<{ jobId: string }> {
    const jobId = randomUUID();
    await enqueueLLMJob({ jobId, userId, prompt: dto.prompt });
    return { jobId };
  }
}
