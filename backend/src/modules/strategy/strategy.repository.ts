import Strategy, { StrategyDocument } from './strategy.model';
import type { StrategyStatus, CandleInterval, StrategyType } from '../../types/strategy.types';

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface StrategyQuery {
  page?: number;
  limit?: number;
  symbol?: string;
  status?: StrategyStatus;
}

export interface CreateStrategyData {
  userId: string;
  name: string;
  description?: string;
  symbol: string;
  interval: CandleInterval;
  type: StrategyType;
  code?: string;
  definition?: Record<string, unknown> | null;
  status?: StrategyStatus;
  tags?: string[];
}

export interface IStrategyRepository {
  create(data: CreateStrategyData): Promise<StrategyDocument>;
  findByUser(userId: string, query: StrategyQuery): Promise<PaginatedResult<StrategyDocument>>;
  findById(id: string): Promise<StrategyDocument | null>;
  update(id: string, data: Partial<StrategyDocument>): Promise<StrategyDocument | null>;
  deleteById(id: string): Promise<void>;
}

export class StrategyRepository implements IStrategyRepository {
  async create(data: CreateStrategyData): Promise<StrategyDocument> {
    return Strategy.create(data);
  }

  async findByUser(userId: string, query: StrategyQuery): Promise<PaginatedResult<StrategyDocument>> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.max(1, query.limit ?? 20);
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { userId };
    if (query.symbol) filter.symbol = query.symbol;
    if (query.status) filter.status = query.status;

    const [data, total] = await Promise.all([
      Strategy.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      Strategy.countDocuments(filter).exec(),
    ]);

    return { data, total, page, limit };
  }

  async findById(id: string): Promise<StrategyDocument | null> {
    return Strategy.findById(id).exec();
  }

  async update(id: string, data: Partial<StrategyDocument>): Promise<StrategyDocument | null> {
    return Strategy.findByIdAndUpdate(id, data, { new: true }).exec();
  }

  async deleteById(id: string): Promise<void> {
    await Strategy.findByIdAndDelete(id).exec();
  }
}
