import * as fc from 'fast-check';
import { applySignal, checkExitConditions, closeAllPositions } from './tradeSimulator';
import type { PortfolioState } from '../types/backtest.types';
import type { Candle, TradeSignal, RiskConfig } from '../types/strategy.types';

function makeCandle(close: number): Candle {
  return {
    symbol: 'BTCUSDT',
    interval: '1h',
    openTime: new Date('2024-01-01T00:00:00Z'),
    open: close,
    high: close,
    low: close,
    close,
    volume: 1000,
    closeTime: new Date('2024-01-01T01:00:00Z'),
  };
}

function makeState(cash: number, equity: number): PortfolioState {
  return { cash, equity, openPositions: [], closedTrades: [] };
}

function makeConfig(overrides: Partial<RiskConfig> = {}) {
  const riskManagement: RiskConfig = {
    positionSizePct: 10,
    stopLossPct: null,
    takeProfitPct: null,
    maxOpenPositions: 3,
    ...overrides,
  };
  return { commission: 0.1, slippage: 0, strategy: { riskManagement } };
}

describe('applySignal', () => {
  it('hold signal returns unchanged state (deep copy)', () => {
    const state = makeState(10000, 10000);
    const result = applySignal({ action: 'hold' }, state, makeCandle(100), makeConfig());
    expect(result).toEqual(state);
    expect(result).not.toBe(state);
  });

  it('buy signal deducts cost and adds open position', () => {
    const state = makeState(10000, 10000);
    const result = applySignal({ action: 'buy' }, state, makeCandle(100), makeConfig({ positionSizePct: 10, maxOpenPositions: 3 }));
    expect(result.cash).toBeCloseTo(10000 - 1001);
    expect(result.openPositions).toHaveLength(1);
    expect(result.openPositions[0].quantity).toBeCloseTo(10);
    expect(result.openPositions[0].entryPrice).toBe(100);
  });

  it('sell signal closes first position (FIFO) and adds to closedTrades', () => {
    const state = makeState(9000, 10000);
    state.openPositions.push({ entryTime: new Date('2024-01-01T00:00:00Z'), entryPrice: 100, quantity: 10, side: 'long' });
    const result = applySignal({ action: 'sell' }, state, makeCandle(110), makeConfig());
    expect(result.openPositions).toHaveLength(0);
    expect(result.closedTrades).toHaveLength(1);
    expect(result.closedTrades[0].pnl).toBeCloseTo(98.9);
  });

  it('buy signal is ignored when position limit is reached', () => {
    const state = makeState(10000, 10000);
    state.openPositions = [
      { entryTime: new Date(), entryPrice: 100, quantity: 1, side: 'long' },
      { entryTime: new Date(), entryPrice: 100, quantity: 1, side: 'long' },
      { entryTime: new Date(), entryPrice: 100, quantity: 1, side: 'long' },
    ];
    const result = applySignal({ action: 'buy' }, state, makeCandle(100), makeConfig({ maxOpenPositions: 3 }));
    expect(result.openPositions).toHaveLength(3);
    expect(result.cash).toBe(10000);
  });

  it('buy signal is ignored when cash is insufficient', () => {
    const state = makeState(500, 10000);
    const result = applySignal({ action: 'buy' }, state, makeCandle(100), makeConfig());
    expect(result.cash).toBe(500);
    expect(result.openPositions).toHaveLength(0);
  });

  it('sell signal is ignored when there are no open positions', () => {
    const state = makeState(10000, 10000);
    const result = applySignal({ action: 'sell' }, state, makeCandle(100), makeConfig());
    expect(result.cash).toBe(10000);
    expect(result.closedTrades).toHaveLength(0);
  });

  it('does not mutate the input state', () => {
    const state = makeState(10000, 10000);
    applySignal({ action: 'buy' }, state, makeCandle(100), makeConfig());
    expect(state.cash).toBe(10000);
    expect(state.openPositions).toHaveLength(0);
  });

  it('applies slippage to execution price on buy', () => {
    const state = makeState(10000, 10000);
    const config = { commission: 0, slippage: 1, strategy: { riskManagement: { positionSizePct: 10, stopLossPct: null, takeProfitPct: null, maxOpenPositions: 3 } } };
    const result = applySignal({ action: 'buy' }, state, makeCandle(100), config);
    expect(result.openPositions[0].entryPrice).toBeCloseTo(101);
  });
});

describe('checkExitConditions', () => {
  it('stop-loss triggers when price drops by stopLossPct', () => {
    const state = makeState(9000, 10000);
    state.openPositions.push({ entryTime: new Date(), entryPrice: 100, quantity: 10, side: 'long' });
    const result = checkExitConditions(state, makeCandle(95), makeConfig({ stopLossPct: 5 }));
    expect(result.openPositions).toHaveLength(0);
    expect(result.closedTrades).toHaveLength(1);
  });

  it('stop-loss does not trigger when price drop is less than stopLossPct', () => {
    const state = makeState(9000, 10000);
    state.openPositions.push({ entryTime: new Date(), entryPrice: 100, quantity: 10, side: 'long' });
    const result = checkExitConditions(state, makeCandle(96), makeConfig({ stopLossPct: 5 }));
    expect(result.openPositions).toHaveLength(1);
  });

  it('take-profit triggers when price rises by takeProfitPct', () => {
    const state = makeState(9000, 10000);
    state.openPositions.push({ entryTime: new Date(), entryPrice: 100, quantity: 10, side: 'long' });
    const result = checkExitConditions(state, makeCandle(110), makeConfig({ takeProfitPct: 10 }));
    expect(result.openPositions).toHaveLength(0);
    expect(result.closedTrades).toHaveLength(1);
  });

  it('does not mutate input state', () => {
    const state = makeState(9000, 10000);
    state.openPositions.push({ entryTime: new Date(), entryPrice: 100, quantity: 10, side: 'long' });
    checkExitConditions(state, makeCandle(90), makeConfig({ stopLossPct: 5 }));
    expect(state.openPositions).toHaveLength(1);
  });
});

describe('closeAllPositions', () => {
  it('closes all open positions', () => {
    const state = makeState(8000, 10000);
    state.openPositions = [
      { entryTime: new Date(), entryPrice: 100, quantity: 5, side: 'long' },
      { entryTime: new Date(), entryPrice: 90, quantity: 3, side: 'long' },
    ];
    const result = closeAllPositions(state, makeCandle(110), { commission: 0.1, slippage: 0 });
    expect(result.openPositions).toHaveLength(0);
    expect(result.closedTrades).toHaveLength(2);
  });

  it('does not mutate input state', () => {
    const state = makeState(9000, 10000);
    state.openPositions.push({ entryTime: new Date(), entryPrice: 100, quantity: 10, side: 'long' });
    closeAllPositions(state, makeCandle(100), { commission: 0.1, slippage: 0 });
    expect(state.openPositions).toHaveLength(1);
  });
});

/**
 * Property 4: cash >= 0 after every applySignal call
 * Validates: Requirements 7.4, 7.5
 */
describe('PBT: cash invariant', () => {
  it('PBT: state.cash >= 0 after any sequence of buy/sell/hold signals', () => {
    const candleArb = fc.record({
      close: fc.float({ min: 1, max: 100000, noNaN: true }),
    }).map((c) => makeCandle(c.close));

    const signalArb = fc.oneof(
      fc.constant<TradeSignal>({ action: 'buy' }),
      fc.constant<TradeSignal>({ action: 'sell' }),
      fc.constant<TradeSignal>({ action: 'hold' })
    );

    const configArb = fc.record({
      positionSizePct: fc.float({ min: 1, max: 100, noNaN: true }),
      maxOpenPositions: fc.integer({ min: 1, max: 10 }),
    }).map(({ positionSizePct, maxOpenPositions }) =>
      makeConfig({ positionSizePct, maxOpenPositions })
    );

    fc.assert(
      fc.property(
        fc.float({ min: 100, max: 1_000_000, noNaN: true }),
        fc.array(fc.tuple(signalArb, candleArb), { minLength: 1, maxLength: 50 }),
        configArb,
        (initialCapital, signals, config) => {
          let state: PortfolioState = {
            cash: initialCapital,
            equity: initialCapital,
            openPositions: [],
            closedTrades: [],
          };

          for (const [signal, candle] of signals) {
            state = applySignal(signal, state, candle, config);
            if (state.cash < 0) return false;
          }

          return true;
        }
      )
    );
  });
});
