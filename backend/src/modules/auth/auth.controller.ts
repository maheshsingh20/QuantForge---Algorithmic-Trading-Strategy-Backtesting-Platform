import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { RegisterDtoSchema, LoginDtoSchema, RefreshTokenDtoSchema } from './auth.validation';

const authService = new AuthService();

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = RegisterDtoSchema.parse(req.body);
    const result = await authService.register(dto);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dto = LoginDtoSchema.parse(req.body);
    const result = await authService.login(dto);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { refreshToken } = RefreshTokenDtoSchema.parse(req.body);
    const result = await authService.refreshToken(refreshToken);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as Request & { user?: { userId: string } }).user?.userId;
    const token = req.headers.authorization?.split(' ')[1] ?? '';
    if (userId) {
      await authService.logout(userId, token);
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
