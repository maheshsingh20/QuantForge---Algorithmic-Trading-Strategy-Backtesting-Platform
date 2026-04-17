import { Router } from 'express';
import { createStrategy, getStrategies, getStrategy, updateStrategy, deleteStrategy } from './strategy.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware);
router.post('/', createStrategy);
router.get('/', getStrategies);
router.get('/:id', getStrategy);
router.patch('/:id', updateStrategy);
router.delete('/:id', deleteStrategy);

export default router;
