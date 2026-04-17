import { computeSMA } from './sma';

/**
 * Computes the Exponential Moving Average (EMA).
 * Seeds with SMA of the first `period` prices, then applies EMA formula.
 *
 * @param prices - Array of closing prices
 * @param period - EMA period
 * @returns EMA value, or null if insufficient data
 */
export function computeEMA(prices: number[], period: number): number | null {
  if (prices.length < period) return null;

  const multiplier = 2 / (period + 1);

  // Seed with SMA of first `period` prices
  let ema = computeSMA(prices.slice(0, period), period) as number;

  // Apply EMA formula for remaining prices
  for (let i = period; i < prices.length; i++) {
    ema = (prices[i] - ema) * multiplier + ema;
  }

  return ema;
}
