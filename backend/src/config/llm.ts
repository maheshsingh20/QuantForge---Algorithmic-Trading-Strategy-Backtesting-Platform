import { env } from './env';
import logger from '../utils/logger';

export type LLMProvider = 'openai' | 'gemini';

export interface LLMClient {
  provider: LLMProvider;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: any;
}

export function createLLMClient(): LLMClient {
  const provider = env.LLM_PROVIDER;

  if (provider === 'openai') {
    if (!env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is required when LLM_PROVIDER is "openai"');
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { OpenAI } = require('openai');
    const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    logger.info('LLM client initialized: OpenAI');
    return { provider: 'openai', client };
  }

  if (provider === 'gemini') {
    if (!env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is required when LLM_PROVIDER is "gemini"');
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const client = new GoogleGenerativeAI(env.GEMINI_API_KEY);
    logger.info('LLM client initialized: Gemini');
    return { provider: 'gemini', client };
  }

  throw new Error(`Unsupported LLM_PROVIDER: ${provider}`);
}
