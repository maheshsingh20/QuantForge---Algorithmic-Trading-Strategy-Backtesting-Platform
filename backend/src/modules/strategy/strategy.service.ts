import { StrategyRepository } from './strategy.repository';
import type { StrategyDocument } from './strategy.model';
import type { CreateStrategyDto, UpdateStrategyDto } from './strategy.validation';
import type { PaginatedResult, StrategyQuery } from './strategy.repository';
import { STRATEGY_CODE_MAX_CHARS } from '../../utils/constants';

export class NotFoundException extends Error {
  statusCode = 404;
  constructor(message = 'Not found') { super(message); this.name = 'NotFoundException'; }
}

export class ForbiddenException extends Error {
  statusCode = 403;
  constructor(message = 'Forbidden') { super(message); this.name = 'ForbiddenException'; }
}

export class ValidationException extends Error {
  statusCode = 400;
  constructor(message: string) { super(message); this.name = 'ValidationException'; }
}

export class StrategyService {
  private repo = new StrategyRepository();

  async create(userId: string, dto: CreateStrategyDto): Promise<StrategyDocument> {
    if (dto.code && dto.code.length > STRATEGY_CODE_MAX_CHARS) {
      throw new ValidationException(`Strategy code exceeds ${STRATEGY_CODE_MAX_CHARS} character limit`);
    }
    return this.repo.create({ ...dto, userId });
  }

  async findAll(userId: string, query: StrategyQuery): Promise<PaginatedResult<StrategyDocument>> {
    return this.repo.findByUser(userId, query);
  }

  async findById(id: string, userId: string): Promise<StrategyDocument> {
    const strategy = await this.repo.findById(id);
    if (!strategy) throw new NotFoundException('Strategy not found');
    if (String(strategy.userId) !== userId) throw new ForbiddenException();
    return strategy;
  }

  async update(id: string, userId: string, dto: UpdateStrategyDto): Promise<StrategyDocument> {
    const strategy = await this.repo.findById(id);
    if (!strategy) throw new NotFoundException('Strategy not found');
    if (String(strategy.userId) !== userId) throw new ForbiddenException();
    if (dto.code && dto.code.length > STRATEGY_CODE_MAX_CHARS) {
      throw new ValidationException(`Strategy code exceeds ${STRATEGY_CODE_MAX_CHARS} character limit`);
    }
    const updated = await this.repo.update(id, dto as Partial<StrategyDocument>);
    if (!updated) throw new NotFoundException('Strategy not found after update');
    return updated;
  }

  async delete(id: string, userId: string): Promise<void> {
    const strategy = await this.repo.findById(id);
    if (!strategy) throw new NotFoundException('Strategy not found');
    if (String(strategy.userId) !== userId) throw new ForbiddenException();
    await this.repo.deleteById(id);
  }

  validateCode(code: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    if (code.length > STRATEGY_CODE_MAX_CHARS) {
      errors.push(`Code exceeds ${STRATEGY_CODE_MAX_CHARS} character limit`);
    }
    return { valid: errors.length === 0, errors };
  }
}
