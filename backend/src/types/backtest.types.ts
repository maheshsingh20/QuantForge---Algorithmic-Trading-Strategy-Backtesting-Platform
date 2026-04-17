import type { CandleInterval, StrategyDefinition, Candle } from './strategy.types';

export type BacktestStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface OpenPosition {
  entryTime: Date;
  entryPrice: number;
  quantity: number;
  side: 'long' | 'short';
}

export interface Trade {
  entryTime: Date;
  exitTime: Date;
  side: 'long' | 'short';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnl: number;
  pnlPct: number;
  commission: number;
}

export interface EquityPoint {
  time: Date;
  equity: number;
}

export interface PortfolioState {
  cash: number;
  equity: number;
  openPositions: OpenPosition[];
  closedTrades: Trade[];
}

export interface BacktestConfig {
  symbol: string;
  interval: CandleInterval;
  from: Date;
  to: Date;
  initialCapital: number;
  commission: number;
  slippage: number;
}

export interface BacktestResult {
  totalReturn: number;
  annualizedReturn: number;
  sharpeRatio: number;
  maxDrawdown: number;
  maxDrawdownDuration: number;
  winRate: number;
  profitFactor: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  avgWin: number;
  avgLoss: number;
  equityCurve: EquityPoint[];
  trades: Trade[];
}

export type PerformanceMetrics = BacktestResult;

export interface BacktestEngineConfig {
  strategy: StrategyDefinition;
  candles: Candle[];
  initialCapital: number;
  commission: number;
  slippage: number;
  from: Date;
  to: Date;
}
