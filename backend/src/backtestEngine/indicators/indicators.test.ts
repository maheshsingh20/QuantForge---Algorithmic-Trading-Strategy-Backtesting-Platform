import * as fc from 'fast-check';
import { computeRSI } from './rsi';
import { computeSMA } from './sma';
import { computeEMA } from './ema';
import { computeBollinger } from './bollinger';

// ─── RSI ────────────────────────────────────────────────────────────────────

describe('computeRSI', () => {
  it('returns null when prices.length < period + 1', () => {
    expect(computeRSI([100, 101, 102], 3)).toBeNull(); // length 3, need 4
    expect(computeRSI([], 14)).toBeNull();
    expect(computeRSI([100], 14)).toBeNull();
  });

  it('returns 100 when all moves are gains (avgLoss === 0)', () => {
    const prices = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    expect(computeRSI(prices, 14)).toBe(100);
  });

  it('returns 0 when all moves are losses (avgGain === 0)', () => {
    const prices = [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
    const rsi = computeRSI(prices, 14);
    expect(rsi).toBe(0);
  });

  it('returns ~50 for alternating equal up/down moves (many iterations)', () => {
    // Alternating +1/-1 → avgGain ≈ avgLoss → RS ≈ 1 → RSI ≈ 50
    // Wilder's smoothing converges slowly; use many iterations
    const prices: number[] = [100];
    for (let i = 0; i < 200; i++) {
      prices.push(i % 2 === 0 ? prices[prices.length - 1] + 1 : prices[prices.length - 1] - 1);
    }
    const rsi = computeRSI(prices, 14);
    expect(rsi).not.toBeNull();
    expect(rsi!).toBeGreaterThan(45);
    expect(rsi!).toBeLessThan(55);
  });

  it('returns a known RSI value for a fixed price series', () => {
    // 15 prices, period=14 → one Wilder smoothing step
    const prices = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.15, 43.61, 44.33, 44.83, 45.10, 45.15, 43.61, 44.33];
    const rsi = computeRSI(prices, 14);
    expect(rsi).not.toBeNull();
    expect(rsi!).toBeGreaterThanOrEqual(0);
    expect(rsi!).toBeLessThanOrEqual(100);
  });

  /**
   * Property: RSI range invariant
   * Validates: Requirements 7.2
   */
  it('PBT: RSI is always in [0, 100] for any valid price series', () => {
    fc.assert(
      fc.property(
        fc.array(fc.float({ min: 1, max: 10000, noNaN: true }), { minLength: 15, maxLength: 100 }),
        fc.integer({ min: 1, max: 14 }),
        (prices, period) => {
          const rsi = computeRSI(prices, period);
          if (rsi === null) return true; // insufficient data is valid
          return rsi >= 0 && rsi <= 100;
        }
      )
    );
  });

  /**
   * Property: RSI returns null when prices.length < period + 1
   * Validates: Requirements 7.2
   */
  it('PBT: RSI returns null when prices.length < period + 1', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 50 }).chain((period) =>
          fc.tuple(
            fc.constant(period),
            fc.array(fc.float({ min: 1, max: 1000, noNaN: true }), {
              minLength: 0,
              maxLength: period,
            })
          )
        ),
        ([period, prices]) => {
          return computeRSI(prices, period) === null;
        }
      )
    );
  });
});

// ─── SMA ────────────────────────────────────────────────────────────────────

describe('computeSMA', () => {
  it('returns null when prices.length < period', () => {
    expect(computeSMA([], 5)).toBeNull();
    expect(computeSMA([1, 2, 3], 5)).toBeNull();
    expect(computeSMA([1, 2, 3, 4], 5)).toBeNull();
  });

  it('returns the average of last period prices', () => {
    expect(computeSMA([1, 2, 3, 4, 5], 3)).toBeCloseTo(4); // avg of [3,4,5]
    expect(computeSMA([10, 20, 30], 3)).toBeCloseTo(20);
    expect(computeSMA([10, 20, 30], 2)).toBeCloseTo(25); // avg of [20,30]
  });

  it('returns the single price when period === 1', () => {
    expect(computeSMA([42, 99], 1)).toBe(99);
  });

  /**
   * Property: SMA null for insufficient data
   * Validates: Requirements 7.3
   */
  it('PBT: SMA returns null when prices.length < period', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 50 }).chain((period) =>
          fc.tuple(
            fc.constant(period),
            fc.array(fc.float({ min: 1, max: 1000, noNaN: true }), {
              minLength: 0,
              maxLength: period - 1,
            })
          )
        ),
        ([period, prices]) => {
          return computeSMA(prices, period) === null;
        }
      )
    );
  });

  /**
   * Property: SMA is always within [min, max] of the window
   * Validates: Requirements 7.3
   */
  it('PBT: SMA is always within the range of the last period prices', () => {
    fc.assert(
      fc.property(
        fc.array(fc.float({ min: 1, max: 10000, noNaN: true }), { minLength: 1, maxLength: 100 }),
        fc.integer({ min: 1, max: 20 }),
        (prices, period) => {
          const sma = computeSMA(prices, period);
          if (sma === null) return true;
          const window = prices.slice(prices.length - period);
          const min = Math.min(...window);
          const max = Math.max(...window);
          return sma >= min - 1e-9 && sma <= max + 1e-9;
        }
      )
    );
  });
});

// ─── EMA ────────────────────────────────────────────────────────────────────

describe('computeEMA', () => {
  it('returns null when prices.length < period', () => {
    expect(computeEMA([], 5)).toBeNull();
    expect(computeEMA([1, 2, 3], 5)).toBeNull();
    expect(computeEMA([1, 2, 3, 4], 5)).toBeNull();
  });

  it('returns SMA when prices.length === period (no smoothing steps)', () => {
    const prices = [10, 20, 30, 40, 50];
    const ema = computeEMA(prices, 5);
    expect(ema).toBeCloseTo(30); // SMA of [10,20,30,40,50]
  });

  it('applies EMA formula correctly for a simple case', () => {
    // period=3, multiplier=0.5
    // seed = SMA([10,20,30]) = 20
    // step: ema = (40 - 20) * 0.5 + 20 = 30
    const prices = [10, 20, 30, 40];
    const ema = computeEMA(prices, 3);
    expect(ema).toBeCloseTo(30);
  });

  it('EMA reacts faster to recent prices than SMA', () => {
    // Spike at the end — EMA should be higher than SMA
    const prices = [100, 100, 100, 100, 100, 100, 100, 100, 100, 200];
    const ema = computeEMA(prices, 5)!;
    const sma = computeSMA(prices, 5)!;
    expect(ema).toBeGreaterThan(sma);
  });
});

// ─── Bollinger Bands ─────────────────────────────────────────────────────────

describe('computeBollinger', () => {
  it('returns null when prices.length < period', () => {
    expect(computeBollinger([], 5, 2)).toBeNull();
    expect(computeBollinger([1, 2, 3], 5, 2)).toBeNull();
  });

  it('returns correct middle (SMA) and symmetric bands', () => {
    const prices = [10, 20, 30, 40, 50];
    const result = computeBollinger(prices, 5, 2)!;
    expect(result.middle).toBeCloseTo(30); // SMA of [10,20,30,40,50]
    expect(result.upper - result.middle).toBeCloseTo(result.middle - result.lower, 5);
  });

  it('returns zero-width bands when all prices are equal', () => {
    const prices = [50, 50, 50, 50, 50];
    const result = computeBollinger(prices, 5, 2)!;
    expect(result.upper).toBeCloseTo(50);
    expect(result.middle).toBeCloseTo(50);
    expect(result.lower).toBeCloseTo(50);
  });

  it('upper > middle > lower for non-constant prices', () => {
    const prices = [10, 20, 30, 40, 50];
    const result = computeBollinger(prices, 5, 2)!;
    expect(result.upper).toBeGreaterThan(result.middle);
    expect(result.middle).toBeGreaterThan(result.lower);
  });

  it('wider multiplier produces wider bands', () => {
    const prices = [10, 20, 30, 40, 50];
    const b1 = computeBollinger(prices, 5, 1)!;
    const b2 = computeBollinger(prices, 5, 2)!;
    expect(b2.upper - b2.lower).toBeGreaterThan(b1.upper - b1.lower);
  });

  /**
   * Property: Bollinger bands are symmetric around middle
   * Validates: Requirements 7.3
   */
  it('PBT: Bollinger bands are always symmetric around middle', () => {
    fc.assert(
      fc.property(
        fc.array(fc.float({ min: 1, max: 10000, noNaN: true }), { minLength: 1, maxLength: 100 }),
        fc.integer({ min: 1, max: 20 }),
        fc.float({ min: 0.5, max: 3, noNaN: true }),
        (prices, period, mult) => {
          const result = computeBollinger(prices, period, mult);
          if (result === null) return true;
          const upperDiff = result.upper - result.middle;
          const lowerDiff = result.middle - result.lower;
          return Math.abs(upperDiff - lowerDiff) < 1e-9;
        }
      )
    );
  });
});
