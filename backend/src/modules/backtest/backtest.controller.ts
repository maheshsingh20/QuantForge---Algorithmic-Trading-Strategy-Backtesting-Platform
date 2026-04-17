import { Request, Response, NextFunction } from 'express';
import { BacktestService } from './backtest.service';
import { CreateBacktestDtoSchema } from './backtest.validation';

const service = new BacktestService();

type AuthRequest = Request & { user?: { userId: string } };

export async function createBacktest(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = CreateBacktestDtoSchema.parse(req.body);
    const job = await service.create(req.user!.userId, dto);
    res.status(202).json({ backtestId: String(job._id), status: job.status });
  } catch (err) { next(err); }
}

export async function getBacktests(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, status } = req.query as Record<string, string>;
    const result = await service.findAll(req.user!.userId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status: status as never,
    });
    res.json(result);
  } catch (err) { next(err); }
}

export async function getBacktest(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const job = await service.findById(String(req.params.id), req.user!.userId);
    res.json(job);
  } catch (err) { next(err); }
}

export async function cancelBacktest(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    await service.cancel(String(req.params.id), req.user!.userId);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function getBacktestResult(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await service.getResult(String(req.params.id), req.user!.userId);
    res.json(result);
  } catch (err) { next(err); }
}
