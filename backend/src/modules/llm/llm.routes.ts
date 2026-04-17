import { Router } from 'express';
import { generateStrategy } from './llm.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { llmRateLimit } from '../../middlewares/rateLimit.middleware';

const router = Router();

router.use(authMiddleware);
router.post('/generate', llmRateLimit, generateStrategy);

export default router;
