/**
 * Computes the Relative Strength Index (RSI) using Wilder's smoothing method.
 *
 * @param prices - Array of closing prices (ascending order)
 * @param period - RSI period (typically 14)
 * @returns RSI value in [0, 100], or null if insufficient data
 */
export function computeRSI(prices: number[], period: number): number | null {
  if (prices.length < period + 1) return null;

  let avgGain = 0;
  let avgLoss = 0;

  // Compute initial avgGain and avgLoss from first `period` deltas
  for (let i = 1; i <= period; i++) {
    const delta = prices[i] - prices[i - 1];
    if (delta > 0) {
      avgGain += delta;
    } else {
      avgLoss += Math.abs(delta);
    }
  }

  avgGain /= period;
  avgLoss /= period;

  // Apply Wilder's smoothing for subsequent values
  for (let i = period + 1; i < prices.length; i++) {
    const delta = prices[i] - prices[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? Math.abs(delta) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;

  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}
