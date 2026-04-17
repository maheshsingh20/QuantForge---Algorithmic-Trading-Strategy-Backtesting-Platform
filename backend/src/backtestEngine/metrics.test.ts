import * as fc from 'fast-check';
import { computeMetrics } from './metrics';
import type { Trade, EquityPoint } from '../types/backtest.types';

function makeTrade(pnl: number, pnlPct: number): Trade {
  return {
    entryTime: new Date('2023-01-01'),
    exitTime: new Date('2023-01-02'),
    side: 'long',
    entryPrice: 100,
    exitPrice: 100 + pnl,
    quantity: 1,
    pnl,
    pnlPct,
    commission: 0,
  };
}

function makeEquityCurve(values: number[]): EquityPoint[] {
  return values.map((equity, i) => ({ time: new Date(Date.UTC(2023, 0, i + 1)), equity }));
}

const baseConfig = {
  initialCapital: 10_000,
  from: new Date('2023-01-01'),
  to: new Date('2023-12-31'),
};

describe('computeMetrics', () => {
  it('zero trades: winRate=0, profitFactor=Infinity, avgWin=0, avgLoss=0', () => {
    const result = computeMetrics([], makeEquityCurve([10_000, 10_000]), baseConfig);
    expect(result.totalTrades).toBe(0);
    expect(result.winRate).toBe(0);
    expect(result.profitFactor).toBe(Infinity);
    expect(result.avgWin).toBe(0);
    expect(result.avgLoss).toBe(0);
  });

  it('all winning trades: losingTrades=0, profitFactor=Infinity', () => {
    const trades = [makeTrade(200, 2), makeTrade(300, 3)];
    const result = computeMetrics(trades, makeEquityCurve([10_000, 10_200, 10_500]), baseConfig);
    expect(result.winningTrades).toBe(2);
    expect(result.losingTrades).toBe(0);
    expect(result.profitFactor).toBe(Infinity);
  });

  it('all losing trades: winningTrades=0, winRate=0', () => {
    const trades = [makeTrade(-200, -2), makeTrade(-100, -1)];
    const result = computeMetrics(trades, makeEquityCurve([10_000, 9_800, 9_700]), baseConfig);
    expect(result.winningTrades).toBe(0);
    expect(result.losingTrades).toBe(2);
    expect(result.winRate).toBe(0);
  });

  it('mixed trades: correct winRate and profitFactor', () => {
    const trades = [makeTrade(400, 4), makeTrade(-100, -1), makeTrade(200, 2), makeTrade(-50, -0.5)];
    const result = computeMetrics(trades, makeEquityCurve([10_000, 10_400, 10_300, 10_500, 10_450]), baseConfig);
    expect(result.winRate).toBe(50);
    expect(result.profitFactor).toBeCloseTo(4, 5);
  });

  it('computes totalReturn correctly', () => {
    const result = computeMetrics([], makeEquityCurve([10_000, 11_000]), baseConfig);
    expect(result.totalReturn).toBeCloseTo(10, 5);
  });

  it('computes maxDrawdown correctly', () => {
    const result = computeMetrics([], makeEquityCurve([10_000, 12_000, 9_000, 11_000]), baseConfig);
    expect(result.maxDrawdown).toBeCloseTo(25, 5);
  });

  it('annualizedReturn=0 when days=0', () => {
    const sameDay = new Date('2023-06-01');
    const result = computeMetrics([], makeEquityCurve([10_000, 10_500]), { initialCapital: 10_000, from: sameDay, to: sameDay });
    expect(result.annualizedReturn).toBe(0);
  });

  it('sharpeRatio is NaN when equity curve has no variance', () => {
    const result = computeMetrics([], makeEquityCurve([10_000, 10_000, 10_000]), baseConfig);
    expect(result.sharpeRatio).toBeNaN();
  });
});

/**
 * Property 1: totalTrades === winningTrades + losingTrades
 * Validates: Requirements 7.9
 */
describe('PBT: trade count invariant', () => {
  it('totalTrades === winningTrades + losingTrades for any trade list', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ pnl: fc.float({ min: -1000, max: 1000, noNaN: true }), pnlPct: fc.float({ min: -100, max: 100, noNaN: true }) }), { minLength: 0, maxLength: 50 }),
        (rawTrades) => {
          const trades = rawTrades.map((t) => makeTrade(t.pnl, t.pnlPct));
          const result = computeMetrics(trades, makeEquityCurve([10_000, 10_000]), baseConfig);
          return result.totalTrades === result.winningTrades + result.losingTrades;
        }
      ),
      { numRuns: 500 }
    );
  });
});
