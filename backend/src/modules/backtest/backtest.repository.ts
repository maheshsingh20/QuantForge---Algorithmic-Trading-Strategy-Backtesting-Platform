import BacktestJob, { BacktestJobDocument } from './backtest.model';
import type { BacktestStatus, BacktestResult } from '../../types/backtest.types';
import type { PaginatedResult } from '../strategy/strategy.repository';

export interface BacktestQuery {
  page?: number;
  limit?: number;
  status?: BacktestStatus;
}

export interface CreateBacktestData {
  userId: string;
  strategyId: string;
  config: Record<string, unknown>;
}

export interface IBacktestRepository {
  create(data: CreateBacktestData): Promise<BacktestJobDocument>;
  findById(id: string): Promise<BacktestJobDocument | null>;
  findByUser(userId: string, query: BacktestQuery): Promise<PaginatedResult<BacktestJobDocument>>;
  updateStatus(id: string, status: BacktestStatus, result?: BacktestResult, error?: string): Promise<void>;
  updateProgress(id: string, progress: number): Promise<void>;
  countActiveByUser(userId: string): Promise<number>;
}

export class BacktestRepository implements IBacktestRepository {
  async create(data: CreateBacktestData): Promise<BacktestJobDocument> {
    return BacktestJob.create(data);
  }

  async findById(id: string): Promise<BacktestJobDocument | null> {
    return BacktestJob.findById(id).exec();
  }

  async findByUser(userId: string, query: BacktestQuery): Promise<PaginatedResult<BacktestJobDocument>> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.max(1, query.limit ?? 20);
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { userId };
    if (query.status) filter.status = query.status;

    const [data, total] = await Promise.all([
      BacktestJob.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      BacktestJob.countDocuments(filter).exec(),
    ]);

    return { data, total, page, limit };
  }

  async updateStatus(
    id: string,
    status: BacktestStatus,
    result?: BacktestResult,
    error?: string,
  ): Promise<void> {
    const update: Record<string, unknown> = { status };
    if (result !== undefined) update.result = result;
    if (error !== undefined) update.error = error;
    if (status === 'running') update.startedAt = new Date();
    if (status === 'completed' || status === 'failed' || status === 'cancelled') {
      update.completedAt = new Date();
    }
    await BacktestJob.findByIdAndUpdate(id, update).exec();
  }

  async updateProgress(id: string, progress: number): Promise<void> {
    await BacktestJob.findByIdAndUpdate(id, { progress }).exec();
  }

  async countActiveByUser(userId: string): Promise<number> {
    return BacktestJob.countDocuments({
      userId,
      status: { $in: ['pending', 'running'] },
    }).exec();
  }
}
