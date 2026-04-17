export type CandleInterval = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

export const CANDLE_INTERVALS: CandleInterval[] = ['1m', '5m', '15m', '1h', '4h', '1d'];

export const CACHE_TTL_MAP: Record<CandleInterval, number> = {
  '1m': 300,
  '5m': 300,
  '15m': 600,
  '1h': 3600,
  '4h': 14400,
  '1d': 3600,
};

export const MAX_CONCURRENT_BACKTESTS = 5;

export const STRATEGY_CODE_MAX_CHARS = 50000;
