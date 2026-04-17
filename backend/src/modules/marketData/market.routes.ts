import { Router } from 'express';
import { getHistoricalData, getLatestPrice, getSymbols } from './market.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware);
router.get('/historical', getHistoricalData);
router.get('/price/:symbol', getLatestPrice);
router.get('/symbols', getSymbols);

export default router;
