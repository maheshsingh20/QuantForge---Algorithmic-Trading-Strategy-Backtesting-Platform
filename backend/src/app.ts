import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorMiddleware } from './middlewares/error.middleware';
import { authRateLimit } from './middlewares/rateLimit.middleware';
import authRoutes from './modules/auth/auth.routes';
import strategyRoutes from './modules/strategy/strategy.routes';
import backtestRoutes from './modules/backtest/backtest.routes';
import llmRoutes from './modules/llm/llm.routes';
import marketRoutes from './modules/marketData/market.routes';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));

// Routes
app.use('/api/auth', authRateLimit, authRoutes);
app.use('/api/strategies', strategyRoutes);
app.use('/api/backtest', backtestRoutes);
app.use('/api/llm', llmRoutes);
app.use('/api/market', marketRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Error handler (must be last)
app.use(errorMiddleware);

export default app;
