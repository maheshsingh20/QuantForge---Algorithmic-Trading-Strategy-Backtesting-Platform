// ─── Enums / Union Types ──────────────────────────────────────────────────────

export type CandleInterval = "1m" | "5m" | "15m" | "1h" | "4h" | "1d"
export type StrategyType = "code" | "llm-generated" | "hybrid"
export type StrategyStatus = "draft" | "active" | "archived"
export type BacktestStatus = "pending" | "running" | "completed" | "failed" | "cancelled"
export type IndicatorType = "RSI" | "SMA" | "EMA" | "BOLLINGER"

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface User {
  _id: string
  email: string
  createdAt: string
  updatedAt: string
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  userId: string
}

// ─── Strategy ─────────────────────────────────────────────────────────────────

export interface IndicatorConfig {
  type: IndicatorType
  params: Record<string, number>
  outputKey: string
}

export interface RiskConfig {
  positionSizePct: number
  stopLossPct: number | null
  takeProfitPct: number | null
  maxOpenPositions: number
}

export interface Condition {
  field: string
  operator: string
  value: number
}

export interface StrategyDefinition {
  indicators: IndicatorConfig[]
  entryConditions: Condition[]
  exitConditions: Condition[]
  riskManagement: RiskConfig
}

export interface Strategy {
  _id: string
  userId: string
  name: string
  description: string
  symbol: string
  interval: CandleInterval
  type: StrategyType
  code: string
  definition: StrategyDefinition | null
  status: StrategyStatus
  tags: string[]
  createdAt: string
  updatedAt: string
}

// ─── Backtest ─────────────────────────────────────────────────────────────────

export interface BacktestConfig {
  symbol: string
  interval: CandleInterval
  from: string   // ISO date string
  to: string     // ISO date string
  initialCapital: number
  commission: number
  slippage: number
}

export interface EquityPoint {
  time: string   // ISO date string
  equity: number
}

export interface Trade {
  entryTime: string
  exitTime: string
  side: "long" | "short"
  entryPrice: number
  exitPrice: number
  quantity: number
  pnl: number
  pnlPct: number
  commission: number
}

export interface PerformanceMetrics {
  totalReturn: number
  annualizedReturn: number
  sharpeRatio: number
  maxDrawdown: number
  maxDrawdownDuration: number
  winRate: number
  profitFactor: number
  totalTrades: number
  winningTrades: number
  losingTrades: number
  avgWin: number
  avgLoss: number
}

export interface BacktestResult extends PerformanceMetrics {
  equityCurve: EquityPoint[]
  trades: Trade[]
}

export interface BacktestJob {
  _id: string
  userId: string
  strategyId: string
  status: BacktestStatus
  config: BacktestConfig
  result: BacktestResult | null
  error: string | null
  queueJobId: string | null
  progress: number
  startedAt: string | null
  completedAt: string | null
  createdAt: string
}

// ─── Market Data ──────────────────────────────────────────────────────────────

export interface Candle {
  symbol: string
  interval: CandleInterval
  openTime: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  closeTime: string
}

// ─── Pagination ───────────────────────────────────────────────────────────────

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// ─── Socket.io Event Payloads ─────────────────────────────────────────────────

export interface BacktestProgressEvent {
  pct: number
  equity: number
}

export interface BacktestCompletedEvent extends BacktestResult {
  backtestId: string
}

export interface BacktestFailedEvent {
  backtestId: string
  error: string
}

export interface LLMCompletedEvent {
  jobId: string
  strategyId: string
}

export interface LLMFailedEvent {
  jobId: string
  error: string
}
