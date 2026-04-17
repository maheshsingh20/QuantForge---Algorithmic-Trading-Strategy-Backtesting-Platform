import { computeSMA } from './sma';

/**
 * Computes Bollinger Bands using population standard deviation.
 *
 * @param prices - Array of closing prices
 * @param period - Number of periods for SMA and stdDev
 * @param stdDevMult - Standard deviation multiplier (typically 2)
 * @returns { upper, middle, lower } or null if insufficient data
 */
export function computeBollinger(
  prices: number[],
  period: number,
  stdDevMult: number
): { upper: number; middle: number; lower: number } | null {
  if (prices.length < period) return null;

  const slice = prices.slice(prices.length - period);
  const middle = computeSMA(slice, period) as number;

  // Population standard deviation
  const variance = slice.reduce((sum, p) => sum + Math.pow(p - middle, 2), 0) / period;
  const stdDev = Math.sqrt(variance);

  return {
    upper: middle + stdDevMult * stdDev,
    middle,
    lower: middle - stdDevMult * stdDev,
  };
}
