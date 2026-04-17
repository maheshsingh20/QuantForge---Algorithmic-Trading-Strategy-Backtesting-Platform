import type { PortfolioState, OpenPosition, Trade } from '../types/backtest.types';
import type { TradeSignal, Candle, RiskConfig } from '../types/strategy.types';

type SimulatorConfig = {
  commission: number;
  slippage: number;
  strategy: { riskManagement: RiskConfig };
};

type CloseConfig = {
  commission: number;
  slippage: number;
};

function deepCopy(state: PortfolioState): PortfolioState {
  return {
    cash: state.cash,
    equity: state.equity,
    openPositions: state.openPositions.map((p) => ({ ...p })),
    closedTrades: state.closedTrades.map((t) => ({ ...t })),
  };
}

function closePosition(
  position: OpenPosition,
  exitPrice: number,
  exitTime: Date,
  commissionRate: number
): Trade {
  const proceeds = position.quantity * exitPrice;
  const commissionCost = proceeds * (commissionRate / 100);
  const netProceeds = proceeds - commissionCost;
  const pnl = netProceeds - position.quantity * position.entryPrice;
  const pnlPct = ((exitPrice - position.entryPrice) / position.entryPrice) * 100;

  return {
    entryTime: position.entryTime,
    exitTime,
    side: position.side,
    entryPrice: position.entryPrice,
    exitPrice,
    quantity: position.quantity,
    pnl,
    pnlPct,
    commission: commissionCost,
  };
}

export function applySignal(
  signal: TradeSignal,
  state: PortfolioState,
  candle: Candle,
  config: SimulatorConfig
): PortfolioState {
  if (signal.action === 'hold') {
    return deepCopy(state);
  }

  const { commission, slippage, strategy } = config;
  const { positionSizePct, maxOpenPositions } = strategy.riskManagement;
  const executionPrice = candle.close * (1 + slippage / 100);

  const next = deepCopy(state);

  if (signal.action === 'buy') {
    if (next.openPositions.length >= maxOpenPositions) {
      return next;
    }

    const positionValue = next.equity * (positionSizePct / 100);
    const commissionCost = positionValue * (commission / 100);
    const totalCost = positionValue + commissionCost;

    if (totalCost > next.cash) {
      return next;
    }

    const quantity = positionValue / executionPrice;
    next.cash -= totalCost;
    next.openPositions.push({
      entryTime: candle.openTime,
      entryPrice: executionPrice,
      quantity,
      side: 'long',
    });
  } else if (signal.action === 'sell') {
    if (next.openPositions.length === 0) {
      return next;
    }

    const position = next.openPositions.shift()!;
    const trade = closePosition(position, executionPrice, candle.closeTime, commission);
    next.cash += trade.pnl + position.quantity * position.entryPrice;
    next.closedTrades.push(trade);
  }

  if (next.cash < 0) {
    throw new Error(`Invariant violated: cash went negative (${next.cash})`);
  }

  return next;
}

export function checkExitConditions(
  state: PortfolioState,
  candle: Candle,
  config: SimulatorConfig
): PortfolioState {
  const { commission, slippage, strategy } = config;
  const { stopLossPct, takeProfitPct } = strategy.riskManagement;

  if (stopLossPct == null && takeProfitPct == null) {
    return deepCopy(state);
  }

  const next = deepCopy(state);
  const remaining: OpenPosition[] = [];

  for (const position of next.openPositions) {
    const pctChange = ((candle.close - position.entryPrice) / position.entryPrice) * 100;
    const hitStopLoss = stopLossPct != null && pctChange <= -stopLossPct;
    const hitTakeProfit = takeProfitPct != null && pctChange >= takeProfitPct;

    if (hitStopLoss || hitTakeProfit) {
      const executionPrice = candle.close * (1 + slippage / 100);
      const trade = closePosition(position, executionPrice, candle.closeTime, commission);
      next.cash += trade.pnl + position.quantity * position.entryPrice;
      next.closedTrades.push(trade);
    } else {
      remaining.push(position);
    }
  }

  next.openPositions = remaining;
  return next;
}

export function closeAllPositions(
  state: PortfolioState,
  candle: Candle,
  config: CloseConfig
): PortfolioState {
  const { commission, slippage } = config;
  const executionPrice = candle.close * (1 + slippage / 100);

  const next = deepCopy(state);

  for (const position of next.openPositions) {
    const trade = closePosition(position, executionPrice, candle.closeTime, commission);
    next.cash += trade.pnl + position.quantity * position.entryPrice;
    next.closedTrades.push(trade);
  }

  next.openPositions = [];
  return next;
}
