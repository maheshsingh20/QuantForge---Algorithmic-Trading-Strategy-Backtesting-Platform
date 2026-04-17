import { getIO } from './socket';
import type { BacktestResult } from '../types/backtest.types';

export function emitProgress(backtestId: string, pct: number, equity: number): void {
  try {
    getIO().to(`backtest:${backtestId}`).emit(`backtest:${backtestId}:progress`, { pct, equity });
  } catch { /* IO not initialized yet */ }
}

export function emitCompleted(backtestId: string, result: BacktestResult): void {
  try {
    getIO().to(`backtest:${backtestId}`).emit(`backtest:${backtestId}:completed`, { backtestId, ...result });
  } catch { /* IO not initialized yet */ }
}

export function emitFailed(backtestId: string, error: string): void {
  try {
    getIO().to(`backtest:${backtestId}`).emit(`backtest:${backtestId}:failed`, { backtestId, error });
  } catch { /* IO not initialized yet */ }
}

export function emitLLMCompleted(jobId: string, strategyId: string): void {
  try {
    getIO().emit(`llm:${jobId}:completed`, { jobId, strategyId });
  } catch { /* IO not initialized yet */ }
}

export function emitLLMFailed(jobId: string, error: string): void {
  try {
    getIO().emit(`llm:${jobId}:failed`, { jobId, error });
  } catch { /* IO not initialized yet */ }
}
