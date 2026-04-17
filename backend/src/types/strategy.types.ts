import type { PortfolioState } from './backtest.types';

export type CandleInterval = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

export type StrategyType = 'code' | 'llm-generated' | 'hybrid';

export type StrategyStatus = 'draft' | 'active' | 'archived';

export type IndicatorType = 'RSI' | 'SMA' | 'EMA' | 'BOLLINGER';

export interface IndicatorConfig {
  type: IndicatorType;
  params: Record<string, number>;
  outputKey: string;
}

export interface RiskConfig {
  positionSizePct: number;
  stopLossPct: number | null;
  takeProfitPct: number | null;
  maxOpenPositions: number;
}

export interface Condition {
  field: string;
  operator: string;
  value: number;
}

export interface StrategyDefinition {
  indicators: IndicatorConfig[];
  entryConditions: Condition[];
  exitConditions: Condition[];
  riskManagement: RiskConfig;
}

export interface TradeSignal {
  action: 'buy' | 'sell' | 'hold';
  quantity?: number;
}

export interface Candle {
  symbol: string;
  interval: CandleInterval;
  openTime: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: Date;
}

export interface StrategyContext {
  candle: Candle;
  indicators: Record<string, number | null>;
  portfolio: PortfolioState;
  index: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
