import { createQueue } from './queue';

export interface BacktestJobData {
  backtestId: string;
  userId: string;
  strategyId: string;
  config: {
    symbol: string;
    interval: string;
    from: string;
    to: string;
    initialCapital: number;
    commission: number;
    slippage: number;
  };
  strategyCode: string;
  strategyDefinition: unknown;
}

export const backtestQueue = createQueue<BacktestJobData>('backtest');

export async function enqueueBacktest(data: BacktestJobData): Promise<string> {
  const job = await backtestQueue.add('run-backtest', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  });
  return job.id ?? '';
}
