import { Worker } from 'bullmq';
import { env } from '../config/env';
import { BacktestRepository } from '../modules/backtest/backtest.repository';
import { MarketService } from '../modules/marketData/market.service';
import { BacktestEngine } from '../backtestEngine/engine';
import { emitProgress, emitCompleted, emitFailed } from '../sockets/backtest.socket';
import { SandboxTimeoutError } from '../sandbox/vmRunner';
import { MarketDataException } from '../modules/marketData/market.service';
import logger from '../utils/logger';
import type { BacktestJobData } from '../queue/backtest.queue';
import type { StrategyDefinition } from '../types/strategy.types';

const backtestRepo = new BacktestRepository();
const marketService = new MarketService();

export const backtestWorker = new Worker<BacktestJobData>(
  'backtest',
  async (job) => {
    const { backtestId, config, strategyCode, strategyDefinition } = job.data;

    logger.info('Backtest job started', { backtestId, jobId: job.id });

    await backtestRepo.updateStatus(backtestId, 'running');

    const candles = await marketService.getHistoricalData({
      symbol: config.symbol,
      interval: config.interval as never,
      from: new Date(config.from),
      to: new Date(config.to),
    });

    const engine = new BacktestEngine((pct, equity) => {
      emitProgress(backtestId, pct, equity);
      backtestRepo.updateProgress(backtestId, Math.round(pct)).catch(() => {});
    });

    const result = await engine.run({
      strategy: strategyDefinition as StrategyDefinition,
      candles,
      initialCapital: config.initialCapital,
      commission: config.commission,
      slippage: config.slippage,
      from: new Date(config.from),
      to: new Date(config.to),
    });

    await backtestRepo.updateStatus(backtestId, 'completed', result);
    emitCompleted(backtestId, result);
    logger.info('Backtest job completed', { backtestId });
  },
  {
    connection: { url: env.REDIS_URL },
    concurrency: 2,
  }
);

backtestWorker.on('failed', async (job, err) => {
  if (!job) return;
  const { backtestId } = job.data;
  let errorMessage = err instanceof Error ? err.message : String(err);

  if (err instanceof SandboxTimeoutError) {
    errorMessage = 'Strategy execution timed out (500ms limit exceeded)';
  } else if (err instanceof MarketDataException) {
    errorMessage = `Market data unavailable: ${err.message}`;
  }

  logger.error('Backtest job failed', { backtestId, error: errorMessage });

  if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
    await backtestRepo.updateStatus(backtestId, 'failed', undefined, errorMessage);
    emitFailed(backtestId, errorMessage);
  }
});

backtestWorker.on('error', (err) => {
  logger.error('Backtest worker error', { error: err });
});
