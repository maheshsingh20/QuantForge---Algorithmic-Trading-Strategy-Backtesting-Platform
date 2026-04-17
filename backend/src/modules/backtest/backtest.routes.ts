import { Router } from 'express';
import { createBacktest, getBacktests, getBacktest, cancelBacktest, getBacktestResult } from './backtest.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware);
router.post('/', createBacktest);
router.get('/', getBacktests);
router.get('/:id', getBacktest);
router.delete('/:id', cancelBacktest);
router.get('/:id/result', getBacktestResult);

export default router;
