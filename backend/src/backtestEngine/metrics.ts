import type { Trade, EquityPoint, PerformanceMetrics } from '../types/backtest.types';
import { daysBetween, mean, stddev } from '../utils/helpers';

export function computeMetrics(
  trades: Trade[],
  equityCurve: EquityPoint[],
  config: { initialCapital: number; from: Date; to: Date }
): PerformanceMetrics {
  const { initialCapital, from, to } = config;

  const finalEquity = equityCurve[equityCurve.length - 1].equity;
  const totalReturn = ((finalEquity - initialCapital) / initialCapital) * 100;

  const days = daysBetween(from, to);
  const annualizedReturn =
    days === 0 ? 0 : (Math.pow(1 + totalReturn / 100, 365 / days) - 1) * 100;

  // Max drawdown
  let peak = equityCurve[0].equity;
  let maxDrawdown = 0;
  let maxDrawdownDuration = 0;
  let currentDrawdownStart = -1;

  for (let i = 0; i < equityCurve.length; i++) {
    const { equity } = equityCurve[i];
    if (equity > peak) {
      peak = equity;
      currentDrawdownStart = -1;
    }
    const drawdown = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
    if (drawdown > 0 && currentDrawdownStart === -1) {
      currentDrawdownStart = i;
    }
    if (drawdown === 0) {
      currentDrawdownStart = -1;
    }
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
    if (currentDrawdownStart !== -1) {
      const duration = i - currentDrawdownStart + 1;
      if (duration > maxDrawdownDuration) {
        maxDrawdownDuration = duration;
      }
    }
  }

  // Sharpe ratio
  let sharpeRatio: number;
  if (equityCurve.length < 2) {
    sharpeRatio = NaN;
  } else {
    const dailyReturns: number[] = [];
    for (let i = 1; i < equityCurve.length; i++) {
      const prev = equityCurve[i - 1].equity;
      const curr = equityCurve[i].equity;
      dailyReturns.push(prev !== 0 ? (curr - prev) / prev : 0);
    }
    const s = stddev(dailyReturns);
    sharpeRatio = s === 0 ? NaN : (mean(dailyReturns) / s) * Math.sqrt(252);
  }

  const winners = trades.filter((t) => t.pnl > 0);
  const losers = trades.filter((t) => t.pnl <= 0);
  const winRate = trades.length > 0 ? (winners.length / trades.length) * 100 : 0;
  const grossProfit = winners.reduce((sum, t) => sum + t.pnl, 0);
  const grossLoss = Math.abs(losers.reduce((sum, t) => sum + t.pnl, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : Infinity;
  const avgWin = winners.length > 0 ? mean(winners.map((t) => t.pnlPct)) : 0;
  const avgLoss = losers.length > 0 ? mean(losers.map((t) => t.pnlPct)) : 0;

  return {
    totalReturn,
    annualizedReturn,
    sharpeRatio,
    maxDrawdown,
    maxDrawdownDuration,
    winRate,
    profitFactor,
    totalTrades: trades.length,
    winningTrades: winners.length,
    losingTrades: losers.length,
    avgWin,
    avgLoss,
    equityCurve,
    trades,
  };
}
