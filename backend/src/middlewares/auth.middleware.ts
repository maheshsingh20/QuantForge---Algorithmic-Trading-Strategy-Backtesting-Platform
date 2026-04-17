import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../modules/auth/auth.service';

const authService = new AuthService();

export interface AuthenticatedRequest extends Request {
  user?: { userId: string; email: string };
}

export async function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = await authService.validateToken(token);
    req.user = { userId: payload.userId, email: payload.email };
    next();
  } catch {
    res.status(401).json({ message: 'Unauthorized' });
  }
}
