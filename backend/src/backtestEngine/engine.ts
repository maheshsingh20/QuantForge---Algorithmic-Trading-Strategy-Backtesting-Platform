import type { BacktestEngineConfig, BacktestResult, PortfolioState, EquityPoint } from '../types/backtest.types';
import type { StrategyContext } from '../types/strategy.types';
import { computeRSI } from './indicators/rsi';
import { computeSMA } from './indicators/sma';
import { computeEMA } from './indicators/ema';
import { computeBollinger } from './indicators/bollinger';
import { applySignal, checkExitConditions, closeAllPositions } from './tradeSimulator';
import { computeMetrics } from './metrics';
import { executeStrategy } from './strategyExecutor';

export type ProgressCallback = (pct: number, equity: number) => void;

export class BacktestEngine {
  constructor(private readonly onProgress?: ProgressCallback) {}

  async run(config: BacktestEngineConfig): Promise<BacktestResult> {
    const { strategy, candles, initialCapital, commission, slippage, from, to } = config;

    if (candles.length === 0) {
      throw new Error('candles array must not be empty');
    }
    if (initialCapital <= 0) {
      throw new Error('initialCapital must be > 0');
    }

    // Initialize portfolio state
    let state: PortfolioState = {
      cash: initialCapital,
      equity: initialCapital,
      openPositions: [],
      closedTrades: [],
    };

    const equityCurve: EquityPoint[] = [];
    // Indicator price buffers keyed by outputKey
    const indicatorBuffers: Record<string, number[]> = {};
    for (const ind of strategy.indicators) {
      indicatorBuffers[ind.outputKey] = [];
    }

    const simConfig = { commission, slippage, strategy };

    for (let i = 0; i < candles.length; i++) {
      const candle = candles[i];

      // Step 1: Update indicator buffers
      for (const ind of strategy.indicators) {
        indicatorBuffers[ind.outputKey].push(candle.close);
      }

      // Step 2: Compute indicator values
      const indicatorValues: Record<string, number | null> = {};
      for (const ind of strategy.indicators) {
        const prices = indicatorBuffers[ind.outputKey];
        const period = (ind.params.period as number) ?? 14;

        switch (ind.type) {
          case 'RSI':
            indicatorValues[ind.outputKey] = computeRSI(prices, period);
            break;
          case 'SMA':
            indicatorValues[ind.outputKey] = computeSMA(prices, period);
            break;
          case 'EMA':
            indicatorValues[ind.outputKey] = computeEMA(prices, period);
            break;
          case 'BOLLINGER': {
            const mult = (ind.params.stdDevMult as number) ?? 2;
            const bb = computeBollinger(prices, period, mult);
            // Expose as separate keys: outputKey_upper, outputKey_middle, outputKey_lower
            indicatorValues[`${ind.outputKey}_upper`] = bb?.upper ?? null;
            indicatorValues[`${ind.outputKey}_middle`] = bb?.middle ?? null;
            indicatorValues[`${ind.outputKey}_lower`] = bb?.lower ?? null;
            indicatorValues[ind.outputKey] = bb?.middle ?? null;
            break;
          }
        }
      }

      // Step 3: Build strategy context
      const context: StrategyContext = {
        candle,
        indicators: indicatorValues,
        portfolio: state,
        index: i,
      };

      // Step 4: Execute sandboxed strategy
      const signal = executeStrategy(strategy, context);

      // Step 5: Apply signal
      if (signal.action !== 'hold') {
        state = applySignal(signal, state, candle, simConfig);
      }

      // Step 6: Check stop-loss / take-profit
      state = checkExitConditions(state, candle, simConfig);

      // Step 7: Update equity
      const openValue = state.openPositions.reduce(
        (sum, pos) => sum + pos.quantity * candle.close,
        0
      );
      state.equity = state.cash + openValue;
      equityCurve.push({ time: candle.closeTime, equity: state.equity });

      // Step 8: Emit progress every 100 candles
      if (i % 100 === 0 && this.onProgress) {
        this.onProgress((i / candles.length) * 100, state.equity);
      }
    }

    // Close all remaining open positions at last candle
    const lastCandle = candles[candles.length - 1];
    state = closeAllPositions(state, lastCandle, { commission, slippage });

    const allTrades = state.closedTrades;

    return computeMetrics(allTrades, equityCurve, { initialCapital, from, to });
  }
}
