import { VM } from 'vm2';
import type { StrategyDefinition, StrategyContext, TradeSignal } from '../types/strategy.types';
import { SandboxTimeoutError, SandboxError } from '../sandbox/vmRunner';

const VALID_ACTIONS = new Set(['buy', 'sell', 'hold']);
const SANDBOX_TIMEOUT_MS = 500;

export function executeStrategy(
  strategy: StrategyDefinition,
  context: StrategyContext
): TradeSignal {
  // Freeze context to prevent mutation inside sandbox
  const frozenContext = Object.freeze({
    candle: Object.freeze({ ...context.candle }),
    indicators: Object.freeze({ ...context.indicators }),
    portfolio: Object.freeze({
      cash: context.portfolio.cash,
      equity: context.portfolio.equity,
      openPositions: Object.freeze([...context.portfolio.openPositions]),
      closedTrades: Object.freeze([...context.portfolio.closedTrades]),
    }),
    index: context.index,
  });

  let result: unknown;

  try {
    const vm = new VM({
      timeout: SANDBOX_TIMEOUT_MS,
      sandbox: { context: frozenContext },
      eval: false,
      wasm: false,
    });

    // Wrap code in a function that receives context and returns a signal
    const strategyCode = (strategy as unknown as { code?: string }).code ?? '';
    const wrappedCode = `
      (function(context) {
        const { candle, indicators, portfolio, index } = context;
        ${strategyCode}
      })(context)
    `;

    result = vm.run(wrappedCode);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('Script execution timed out') || msg.includes('timed out')) {
      throw new SandboxTimeoutError();
    }
    throw new SandboxError(`Strategy execution failed: ${msg}`);
  }

  // Validate returned signal
  if (
    result === null ||
    typeof result !== 'object' ||
    !('action' in (result as object)) ||
    !VALID_ACTIONS.has((result as TradeSignal).action)
  ) {
    throw new SandboxError(
      `Strategy returned invalid signal: ${JSON.stringify(result)}. Expected { action: "buy" | "sell" | "hold" }`
    );
  }

  return result as TradeSignal;
}
