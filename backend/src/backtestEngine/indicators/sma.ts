/**
 * Computes the Simple Moving Average (SMA) of the last `period` prices.
 *
 * @param prices - Array of closing prices
 * @param period - Number of periods to average
 * @returns SMA value, or null if insufficient data
 */
export function computeSMA(prices: number[], period: number): number | null {
  if (prices.length < period) return null;

  const slice = prices.slice(prices.length - period);
  return slice.reduce((sum, p) => sum + p, 0) / period;
}
