import { Request, Response, NextFunction } from 'express';
import { LLMService } from './llm.service';
import { GenerateStrategyDtoSchema } from './llm.validation';

const service = new LLMService();

type AuthRequest = Request & { user?: { userId: string } };

export async function generateStrategy(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = GenerateStrategyDtoSchema.parse(req.body);
    const result = await service.generateStrategy(req.user!.userId, dto);
    res.status(202).json(result);
  } catch (err) { next(err); }
}
