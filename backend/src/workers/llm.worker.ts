import { Worker } from 'bullmq';
import { env } from '../config/env';
import { createLLMClient } from '../config/llm';
import { buildStrategyPrompt } from '../modules/llm/prompt.builder';
import { parseStrategyResponse, ParseError } from '../modules/llm/strategy.parser';
import { StrategyService } from '../modules/strategy/strategy.service';
import { emitLLMCompleted, emitLLMFailed } from '../sockets/backtest.socket';
import logger from '../utils/logger';
import type { LLMJobData } from '../queue/llm.queue';

const strategyService = new StrategyService();

async function callLLM(prompt: string): Promise<string> {
  const llmClient = createLLMClient();

  if (llmClient.provider === 'openai') {
    const response = await llmClient.client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    });
    return response.choices[0]?.message?.content ?? '';
  }

  if (llmClient.provider === 'gemini') {
    const model = llmClient.client.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent(prompt);
    return result.response.text();
  }

  throw new Error('Unsupported LLM provider');
}

export const llmWorker = new Worker<LLMJobData>(
  'llm',
  async (job) => {
    const { jobId, userId, prompt } = job.data;
    logger.info('LLM job started', { jobId });

    const structuredPrompt = buildStrategyPrompt(prompt);
    const rawResponse = await callLLM(structuredPrompt);

    let definition;
    try {
      definition = parseStrategyResponse(rawResponse);
    } catch (err) {
      if (err instanceof ParseError) {
        // One retry with slightly different prompt
        const retryPrompt = structuredPrompt + '\n\nIMPORTANT: Return ONLY the raw JSON object, no markdown code blocks.';
        const retryResponse = await callLLM(retryPrompt);
        definition = parseStrategyResponse(retryResponse);
      } else {
        throw err;
      }
    }

    const strategy = await strategyService.create(userId, {
      name: `LLM Strategy - ${new Date().toISOString()}`,
      description: prompt.slice(0, 500),
      symbol: 'BTCUSDT',
      interval: '1h',
      type: 'llm-generated',
      code: '',
      definition: definition as never,
      status: 'draft',
      tags: ['llm-generated'],
    });

    emitLLMCompleted(jobId, String(strategy._id));
    logger.info('LLM job completed', { jobId, strategyId: String(strategy._id) });
  },
  {
    connection: { url: env.REDIS_URL },
    concurrency: 5,
  }
);

llmWorker.on('failed', (job, err) => {
  if (!job) return;
  const { jobId } = job.data;
  const errorMessage = err instanceof Error ? err.message : String(err);
  logger.error('LLM job failed', { jobId, error: errorMessage });

  if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
    const userMessage = err instanceof ParseError
      ? 'Could not parse strategy from LLM response. Please rephrase your prompt and try again.'
      : `LLM generation failed: ${errorMessage}`;
    emitLLMFailed(jobId, userMessage);
  }
});

llmWorker.on('error', (err) => {
  logger.error('LLM worker error', { error: err });
});
