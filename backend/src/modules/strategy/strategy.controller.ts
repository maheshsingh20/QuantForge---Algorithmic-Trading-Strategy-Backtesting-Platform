import { Request, Response, NextFunction } from 'express';
import { StrategyService } from './strategy.service';
import { CreateStrategyDtoSchema, UpdateStrategyDtoSchema } from './strategy.validation';

const service = new StrategyService();

type AuthRequest = Request & { user?: { userId: string } };

export async function createStrategy(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = CreateStrategyDtoSchema.parse(req.body);
    const result = await service.create(req.user!.userId, dto);
    res.status(201).json(result);
  } catch (err) { next(err); }
}

export async function getStrategies(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, symbol, status } = req.query as Record<string, string>;
    const result = await service.findAll(req.user!.userId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      symbol,
      status: status as never,
    });
    res.json(result);
  } catch (err) { next(err); }
}

export async function getStrategy(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.findById(String(req.params.id), req.user!.userId);
    res.json(result);
  } catch (err) { next(err); }
}

export async function updateStrategy(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = UpdateStrategyDtoSchema.parse(req.body);
    const result = await service.update(String(req.params.id), req.user!.userId, dto);
    res.json(result);
  } catch (err) { next(err); }
}

export async function deleteStrategy(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    await service.delete(String(req.params.id), req.user!.userId);
    res.status(204).send();
  } catch (err) { next(err); }
}
