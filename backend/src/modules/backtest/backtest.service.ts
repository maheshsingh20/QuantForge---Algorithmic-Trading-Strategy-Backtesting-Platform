import { BacktestRepository } from './backtest.repository';
import { StrategyRepository } from '../strategy/strategy.repository';
import { enqueueBacktest } from '../../queue/backtest.queue';
import { MAX_CONCURRENT_BACKTESTS } from '../../utils/constants';
import type { BacktestJobDocument } from './backtest.model';
import type { BacktestResult } from '../../types/backtest.types';
import type { CreateBacktestDto } from './backtest.validation';
import type { PaginatedResult } from '../strategy/strategy.repository';
import type { BacktestQuery } from './backtest.repository';

export class NotFoundException extends Error {
  statusCode = 404;
  constructor(message = 'Not found') { super(message); this.name = 'NotFoundException'; }
}

export class ForbiddenException extends Error {
  statusCode = 403;
  constructor(message = 'Forbidden') { super(message); this.name = 'ForbiddenException'; }
}

export class TooManyRequestsException extends Error {
  statusCode = 429;
  retryAfter = 60;
  constructor(message = 'Too many concurrent backtests') { super(message); this.name = 'TooManyRequestsException'; }
}

export class BacktestService {
  private repo = new BacktestRepository();
  private strategyRepo = new StrategyRepository();

  async create(userId: string, dto: CreateBacktestDto): Promise<BacktestJobDocument> {
    // Verify strategy ownership
    const strategy = await this.strategyRepo.findById(dto.strategyId);
    if (!strategy) throw new NotFoundException('Strategy not found');
    if (String(strategy.userId) !== userId) throw new ForbiddenException();

    // Check concurrent job limit
    const activeCount = await this.repo.countActiveByUser(userId);
    if (activeCount >= MAX_CONCURRENT_BACKTESTS) {
      throw new TooManyRequestsException();
    }

    // Persist job
    const job = await this.repo.create({
      userId,
      strategyId: dto.strategyId,
      config: dto.config as unknown as Record<string, unknown>,
    });

    // Enqueue
    const queueJobId = await enqueueBacktest({
      backtestId: String(job._id),
      userId,
      strategyId: dto.strategyId,
      config: {
        symbol: dto.config.symbol,
        interval: dto.config.interval,
        from: dto.config.from.toISOString(),
        to: dto.config.to.toISOString(),
        initialCapital: dto.config.initialCapital,
        commission: dto.config.commission,
        slippage: dto.config.slippage,
      },
      strategyCode: strategy.code ?? '',
      strategyDefinition: strategy.definition,
    });

    await this.repo.updateStatus(String(job._id), 'pending');
    // Store queueJobId
    const updated = await this.repo.findById(String(job._id));
    if (updated) {
      (updated as BacktestJobDocument & { queueJobId?: string }).queueJobId = queueJobId;
    }

    return job;
  }

  async findById(id: string, userId: string): Promise<BacktestJobDocument> {
    const job = await this.repo.findById(id);
    if (!job) throw new NotFoundException('Backtest job not found');
    if (String(job.userId) !== userId) throw new ForbiddenException();
    return job;
  }

  async findAll(userId: string, query: BacktestQuery): Promise<PaginatedResult<BacktestJobDocument>> {
    return this.repo.findByUser(userId, query);
  }

  async cancel(id: string, userId: string): Promise<void> {
    const job = await this.repo.findById(id);
    if (!job) throw new NotFoundException('Backtest job not found');
    if (String(job.userId) !== userId) throw new ForbiddenException();
    await this.repo.updateStatus(id, 'cancelled');
  }

  async getResult(id: string, userId: string): Promise<BacktestResult> {
    const job = await this.findById(id, userId);
    if (!job.result) throw new NotFoundException('Backtest result not available yet');
    return job.result as unknown as BacktestResult;
  }
}
