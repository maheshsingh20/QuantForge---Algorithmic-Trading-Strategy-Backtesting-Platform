# Design Document: Algorithmic Trading Platform (ATP)

## Overview

The Algorithmic Trading Platform (ATP) is a full-stack backend system that enables users to create, manage, backtest, and deploy algorithmic trading strategies. Users can define strategies manually or generate them via an LLM layer (Gemini/OpenAI), run historical backtests asynchronously via a job queue, and receive real-time progress updates over WebSockets. The platform integrates with Binance and Alpha Vantage for live and historical market data, uses MongoDB for persistence, Redis for caching and job queuing, and sandboxes user-defined strategy code via VM2 for safe execution.

The system is designed around a modular Express.js/TypeScript monolith with clear separation between HTTP controllers, business services, data repositories, async workers, and the core backtest engine. BullMQ manages all long-running jobs (backtests and LLM inference), Socket.io pushes progress events to connected clients, and JWT-based auth secures all endpoints.

## Architecture

```mermaid
graph TD
    UI[React UI]
    API[Express API Server]
    AUTH[Auth Module]
    STRAT[Strategy Module]
    BT[Backtest Module]
    LLM[LLM Module]
    MKT[Market Data Module]
    QUEUE_BT[BullMQ - Backtest Queue]
    QUEUE_LLM[BullMQ - LLM Queue]
    WORKER_BT[Backtest Worker]
    WORKER_LLM[LLM Worker]
    ENGINE[Backtest Engine]
    SANDBOX[VM2 Sandbox]
    SOCKET[Socket.io]
    MONGO[(MongoDB)]
    REDIS[(Redis)]
    BINANCE[Binance API]
    ALPHAV[Alpha Vantage API]
    GEMINI[Gemini / OpenAI API]

    UI -->|REST + JWT| API
    UI -->|WebSocket| SOCKET
    API --> AUTH
    API --> STRAT
    API --> BT
    API --> LLM
    API --> MKT
    BT -->|enqueue job| QUEUE_BT
    LLM -->|enqueue job| QUEUE_LLM
    QUEUE_BT --> WORKER_BT
    QUEUE_LLM --> WORKER_LLM
    WORKER_BT --> ENGINE
    ENGINE --> SANDBOX
    ENGINE --> MKT
    WORKER_LLM --> GEMINI
    WORKER_LLM --> STRAT
    MKT --> BINANCE
    MKT --> ALPHAV
    MKT --> REDIS
    ENGINE --> MONGO
    STRAT --> MONGO
    AUTH --> MONGO
    BT --> MONGO
    WORKER_BT -->|progress events| SOCKET
    SOCKET --> UI
```

## Sequence Diagrams

### Backtest Flow

```mermaid
sequenceDiagram
    participant UI as React UI
    participant API as Express API
    participant BTC as Backtest Controller
    participant Q as BullMQ Queue
    participant W as Backtest Worker
    participant E as Backtest Engine
    participant MKT as Market Service
    participant DB as MongoDB
    participant WS as Socket.io

    UI->>API: POST /api/backtest (strategyId, config)
    API->>BTC: createBacktest()
    BTC->>DB: save backtest record (status: pending)
    BTC->>Q: enqueue backtest job
    BTC-->>UI: 202 Accepted { backtestId }
    UI->>WS: subscribe to backtest:{backtestId}
    Q->>W: process job
    W->>DB: update status (running)
    W->>MKT: fetchHistoricalData(symbol, range)
    MKT-->>W: OHLCV candles[]
    W->>E: run(strategy, candles)
    loop Each candle
        E->>E: computeIndicators()
        E->>E: executeSandboxedStrategy()
        E->>E: simulateTrade()
        E->>WS: emit progress { pct, equity }
        WS-->>UI: progress update
    end
    E-->>W: BacktestResult
    W->>DB: save result + update status (completed)
    W->>WS: emit completed { backtestId, metrics }
    WS-->>UI: final result
```

### LLM Strategy Generation Flow

```mermaid
sequenceDiagram
    participant UI as React UI
    participant API as Express API
    participant LC as LLM Controller
    participant Q as BullMQ LLM Queue
    participant W as LLM Worker
    participant PB as Prompt Builder
    participant SP as Strategy Parser
    participant LLM as Gemini/OpenAI
    participant DB as MongoDB

    UI->>API: POST /api/llm/generate { prompt }
    API->>LC: generateStrategy()
    LC->>Q: enqueue LLM job
    LC-->>UI: 202 Accepted { jobId }
    Q->>W: process job
    W->>PB: buildPrompt(userPrompt)
    PB-->>W: structured prompt
    W->>LLM: chat completion request
    LLM-->>W: raw strategy JSON string
    W->>SP: parse(rawResponse)
    SP-->>W: StrategyDefinition
    W->>DB: save strategy
    W-->>UI: (via Socket.io) strategy ready { strategyId }
```

### Auth Flow

```mermaid
sequenceDiagram
    participant UI as React UI
    participant API as Express API
    participant AC as Auth Controller
    participant AS as Auth Service
    participant DB as MongoDB
    participant REDIS as Redis

    UI->>API: POST /api/auth/register { email, password }
    API->>AC: register()
    AC->>AS: hashPassword + createUser
    AS->>DB: insertUser
    AS-->>AC: User
    AC-->>UI: 201 { userId, token }

    UI->>API: POST /api/auth/login { email, password }
    API->>AC: login()
    AC->>AS: validateCredentials
    AS->>DB: findUserByEmail
    AS->>AS: compareHash
    AS->>AS: signJWT
    AS->>REDIS: cache session token (TTL)
    AS-->>AC: { accessToken, refreshToken }
    AC-->>UI: 200 { accessToken, refreshToken }
```

## Components and Interfaces

### Auth Module

**Purpose**: Handles user registration, login, JWT issuance, refresh token rotation, and session invalidation.

**Interface**:
```typescript
interface IAuthService {
  register(dto: RegisterDto): Promise<AuthResponse>
  login(dto: LoginDto): Promise<AuthResponse>
  refreshToken(token: string): Promise<AuthResponse>
  logout(userId: string): Promise<void>
  validateToken(token: string): Promise<JwtPayload>
}

interface IAuthRepository {
  createUser(data: CreateUserData): Promise<User>
  findByEmail(email: string): Promise<User | null>
  findById(id: string): Promise<User | null>
  updateRefreshToken(userId: string, token: string | null): Promise<void>
}
```

**Responsibilities**:
- Password hashing via bcrypt (cost factor >= 12)
- JWT access token (15min TTL) + refresh token (7d TTL)
- Refresh token rotation on each use
- Redis-backed token blacklist for logout

### Strategy Module

**Purpose**: CRUD for trading strategies. A strategy contains metadata and an executable code string (or LLM-generated JSON definition).

**Interface**:
```typescript
interface IStrategyService {
  create(userId: string, dto: CreateStrategyDto): Promise<Strategy>
  findAll(userId: string, query: StrategyQuery): Promise<PaginatedResult<Strategy>>
  findById(id: string, userId: string): Promise<Strategy>
  update(id: string, userId: string, dto: UpdateStrategyDto): Promise<Strategy>
  delete(id: string, userId: string): Promise<void>
  validateCode(code: string): Promise<ValidationResult>
}

interface IStrategyRepository {
  create(data: CreateStrategyData): Promise<Strategy>
  findByUser(userId: string, query: StrategyQuery): Promise<PaginatedResult<Strategy>>
  findById(id: string): Promise<Strategy | null>
  update(id: string, data: Partial<Strategy>): Promise<Strategy>
  delete(id: string): Promise<void>
}
```

**Responsibilities**:
- Validate strategy code structure before saving
- Enforce ownership checks on all mutations
- Support pagination and filtering by symbol/status

### Backtest Module

**Purpose**: Accepts backtest requests, persists job records, enqueues BullMQ jobs, and exposes result retrieval endpoints.

**Interface**:
```typescript
interface IBacktestService {
  create(userId: string, dto: CreateBacktestDto): Promise<BacktestJob>
  findById(id: string, userId: string): Promise<BacktestJob>
  findAll(userId: string, query: BacktestQuery): Promise<PaginatedResult<BacktestJob>>
  cancel(id: string, userId: string): Promise<void>
  getResult(id: string, userId: string): Promise<BacktestResult>
}

interface IBacktestRepository {
  create(data: CreateBacktestData): Promise<BacktestJob>
  findById(id: string): Promise<BacktestJob | null>
  findByUser(userId: string, query: BacktestQuery): Promise<PaginatedResult<BacktestJob>>
  updateStatus(id: string, status: BacktestStatus, result?: BacktestResult): Promise<void>
}
```

**Responsibilities**:
- Validate strategy exists and belongs to user before enqueuing
- Store job metadata (status, config, timestamps)
- Expose result retrieval after job completion

### LLM Module

**Purpose**: Accepts natural language prompts, builds structured prompts, calls Gemini/OpenAI, parses the response into a StrategyDefinition, and persists it.

**Interface**:
```typescript
interface ILLMService {
  generateStrategy(userId: string, dto: GenerateStrategyDto): Promise<{ jobId: string }>
  getJobStatus(jobId: string): Promise<LLMJobStatus>
}

interface IPromptBuilder {
  buildStrategyPrompt(userPrompt: string, context?: PromptContext): string
}

interface IStrategyParser {
  parse(rawResponse: string): StrategyDefinition
  validate(definition: StrategyDefinition): ValidationResult
}
```

**Responsibilities**:
- Prompt engineering for consistent JSON output from LLM
- Robust parsing with fallback/retry on malformed responses
- Async via BullMQ to avoid blocking HTTP layer

### Market Data Module

**Purpose**: Fetches OHLCV candle data from Binance or Alpha Vantage, caches results in Redis, and normalizes data into a common format.

**Interface**:
```typescript
interface IMarketService {
  getHistoricalData(params: MarketDataParams): Promise<Candle[]>
  getSymbols(): Promise<string[]>
  getLatestPrice(symbol: string): Promise<number>
}

interface IMarketRepository {
  saveCandles(symbol: string, interval: string, candles: Candle[]): Promise<void>
  findCandles(symbol: string, interval: string, from: Date, to: Date): Promise<Candle[]>
}
```

**Responsibilities**:
- Redis cache with TTL per interval (1m data: 5min TTL, 1d data: 1hr TTL)
- Fallback chain: Redis → MongoDB → Binance API → Alpha Vantage
- Normalize provider-specific formats to common `Candle` type

### Backtest Engine

**Purpose**: Core computation engine. Iterates over candles, computes indicators, runs sandboxed strategy code, simulates trades, and computes performance metrics.

**Interface**:
```typescript
interface IBacktestEngine {
  run(config: BacktestConfig): Promise<BacktestResult>
}

interface IStrategyExecutor {
  execute(strategy: StrategyDefinition, context: StrategyContext): TradeSignal
}

interface ITradeSimulator {
  applySignal(signal: TradeSignal, state: PortfolioState, candle: Candle): PortfolioState
}

interface IMetricsCalculator {
  compute(trades: Trade[], equityCurve: number[], config: BacktestConfig): PerformanceMetrics
}
```

**Responsibilities**:
- Stateless per-run execution (no shared mutable state between runs)
- Emit progress events every N candles via Socket.io
- Enforce position sizing, commission, and slippage models
- Compute: total return, Sharpe ratio, max drawdown, win rate, profit factor


## Data Models

### User

```typescript
interface User {
  _id: ObjectId
  email: string              // unique, lowercase
  passwordHash: string       // bcrypt hash
  refreshToken: string | null
  createdAt: Date
  updatedAt: Date
}
```

**Validation Rules**:
- `email`: valid email format, max 255 chars
- `password` (input): min 8 chars, at least one uppercase, one digit

### Strategy

```typescript
interface Strategy {
  _id: ObjectId
  userId: ObjectId           // ref: User
  name: string               // max 100 chars
  description: string        // max 500 chars
  symbol: string             // e.g. "BTCUSDT"
  interval: CandleInterval   // "1m" | "5m" | "15m" | "1h" | "4h" | "1d"
  type: StrategyType         // "code" | "llm-generated" | "hybrid"
  code: string               // executable JS/TS string (sandboxed)
  definition: StrategyDefinition | null  // structured JSON for LLM strategies
  status: StrategyStatus     // "draft" | "active" | "archived"
  tags: string[]
  createdAt: Date
  updatedAt: Date
}

interface StrategyDefinition {
  indicators: IndicatorConfig[]
  entryConditions: Condition[]
  exitConditions: Condition[]
  riskManagement: RiskConfig
}

interface IndicatorConfig {
  type: "RSI" | "SMA" | "EMA" | "BOLLINGER"
  params: Record<string, number>
  outputKey: string          // key injected into strategy context
}

interface RiskConfig {
  positionSizePct: number    // 0-100, % of portfolio per trade
  stopLossPct: number | null
  takeProfitPct: number | null
  maxOpenPositions: number
}
```

**Validation Rules**:
- `positionSizePct`: 0 < value <= 100
- `stopLossPct`: if set, > 0
- `code`: max 50,000 chars; must pass static sandbox validation

### BacktestJob

```typescript
interface BacktestJob {
  _id: ObjectId
  userId: ObjectId           // ref: User
  strategyId: ObjectId       // ref: Strategy
  status: BacktestStatus     // "pending" | "running" | "completed" | "failed" | "cancelled"
  config: BacktestConfig
  result: BacktestResult | null
  error: string | null
  queueJobId: string | null  // BullMQ job ID
  progress: number           // 0-100
  startedAt: Date | null
  completedAt: Date | null
  createdAt: Date
}

interface BacktestConfig {
  symbol: string
  interval: CandleInterval
  from: Date
  to: Date
  initialCapital: number     // USD
  commission: number         // % per trade, e.g. 0.1
  slippage: number           // % per trade
}

interface BacktestResult {
  totalReturn: number        // %
  annualizedReturn: number   // %
  sharpeRatio: number
  maxDrawdown: number        // %
  maxDrawdownDuration: number // days
  winRate: number            // %
  profitFactor: number
  totalTrades: number
  winningTrades: number
  losingTrades: number
  avgWin: number             // %
  avgLoss: number            // %
  equityCurve: EquityPoint[]
  trades: Trade[]
}

interface Trade {
  entryTime: Date
  exitTime: Date
  side: "long" | "short"
  entryPrice: number
  exitPrice: number
  quantity: number
  pnl: number
  pnlPct: number
  commission: number
}
```

### Candle (Market Data)

```typescript
interface Candle {
  symbol: string
  interval: CandleInterval
  openTime: Date
  open: number
  high: number
  low: number
  close: number
  volume: number
  closeTime: Date
}
```

## Algorithmic Pseudocode

### Backtest Engine Core Loop

```typescript
ALGORITHM runBacktest(config: BacktestConfig): BacktestResult

INPUT:
  config.strategy: StrategyDefinition
  config.candles: Candle[]          // sorted ascending by openTime
  config.initialCapital: number
  config.commission: number
  config.slippage: number

PRECONDITIONS:
  - config.candles.length >= 1
  - config.initialCapital > 0
  - config.commission >= 0 && config.commission < 1
  - candles are sorted ascending by openTime with no gaps

OUTPUT: BacktestResult

BEGIN
  state ← initPortfolioState(config.initialCapital)
  trades ← []
  equityCurve ← []
  indicatorBuffers ← initIndicatorBuffers(config.strategy.indicators)

  FOR i = 0 TO candles.length - 1 DO
    // Loop invariant: state.equity > 0 at start of each iteration
    // Loop invariant: all trades in trades[] are fully closed
    candle ← candles[i]

    // Step 1: Update indicator buffers with new candle
    FOR each indicator IN config.strategy.indicators DO
      indicatorBuffers[indicator.outputKey].push(candle.close)
    END FOR

    // Step 2: Compute indicator values if enough data
    indicatorValues ← computeIndicators(indicatorBuffers, config.strategy.indicators)

    // Step 3: Build strategy context
    context ← {
      candle,
      indicators: indicatorValues,
      portfolio: state,
      index: i
    }

    // Step 4: Execute sandboxed strategy → get signal
    signal ← strategyExecutor.execute(config.strategy, context)
    // signal ∈ { action: "buy" | "sell" | "hold", quantity?: number }

    // Step 5: Apply signal to portfolio state
    IF signal.action != "hold" THEN
      state ← tradeSimulator.applySignal(signal, state, candle, config)
      IF a trade was closed THEN
        trades.push(closedTrade)
      END IF
    END IF

    // Step 6: Check stop-loss / take-profit on open positions
    state ← tradeSimulator.checkExitConditions(state, candle, config)

    // Step 7: Record equity snapshot
    currentEquity ← state.cash + state.openPositions.reduce(marketValue)
    equityCurve.push({ time: candle.closeTime, equity: currentEquity })

    // Step 8: Emit progress every 100 candles
    IF i % 100 == 0 THEN
      emit("progress", { pct: (i / candles.length) * 100, equity: currentEquity })
    END IF
  END FOR

  // Close any remaining open positions at last candle close
  state ← tradeSimulator.closeAllPositions(state, candles[last], config)
  trades.push(...state.closedTrades)

  ASSERT equityCurve.length == candles.length
  ASSERT all trades have entryTime < exitTime

  RETURN metricsCalculator.compute(trades, equityCurve, config)
END
```

**Postconditions**:
- All open positions are closed before metrics computation
- `equityCurve.length === candles.length`
- Every trade has `entryTime < exitTime`
- `result.totalTrades === result.winningTrades + result.losingTrades`

**Loop Invariants**:
- `state.equity > 0` at the start of each candle iteration
- `trades[]` contains only fully closed trades
- `indicatorBuffers` grow monotonically with each candle

### Indicator Computation

```typescript
ALGORITHM computeRSI(prices: number[], period: number): number | null

PRECONDITIONS:
  - prices.length >= period + 1
  - period > 0

BEGIN
  IF prices.length < period + 1 THEN RETURN null END IF

  gains ← []
  losses ← []

  FOR i = 1 TO period DO
    delta ← prices[i] - prices[i - 1]
    IF delta > 0 THEN gains.push(delta) ELSE losses.push(Math.abs(delta)) END IF
  END FOR

  avgGain ← sum(gains) / period
  avgLoss ← sum(losses) / period

  // Wilder's smoothing for subsequent values
  FOR i = period + 1 TO prices.length - 1 DO
    // Loop invariant: avgGain and avgLoss are valid Wilder smoothed averages
    delta ← prices[i] - prices[i - 1]
    gain ← delta > 0 ? delta : 0
    loss ← delta < 0 ? Math.abs(delta) : 0
    avgGain ← (avgGain * (period - 1) + gain) / period
    avgLoss ← (avgLoss * (period - 1) + loss) / period
  END FOR

  IF avgLoss == 0 THEN RETURN 100 END IF
  rs ← avgGain / avgLoss
  RETURN 100 - (100 / (1 + rs))
END
```

### Trade Simulator - Apply Signal

```typescript
ALGORITHM applySignal(
  signal: TradeSignal,
  state: PortfolioState,
  candle: Candle,
  config: BacktestConfig
): PortfolioState

PRECONDITIONS:
  - signal.action IN ["buy", "sell"]
  - state.cash >= 0
  - candle.close > 0
  - config.commission >= 0

BEGIN
  executionPrice ← candle.close * (1 + config.slippage / 100)

  IF signal.action == "buy" THEN
    IF state.openPositions.length >= config.strategy.riskManagement.maxOpenPositions THEN
      RETURN state  // no-op, position limit reached
    END IF

    positionValue ← state.equity * (config.strategy.riskManagement.positionSizePct / 100)
    commissionCost ← positionValue * (config.commission / 100)
    totalCost ← positionValue + commissionCost

    IF totalCost > state.cash THEN
      RETURN state  // insufficient funds
    END IF

    quantity ← positionValue / executionPrice
    state.cash -= totalCost
    state.openPositions.push({
      entryTime: candle.openTime,
      entryPrice: executionPrice,
      quantity,
      side: "long"
    })

  ELSE IF signal.action == "sell" THEN
    IF state.openPositions.length == 0 THEN
      RETURN state  // nothing to sell
    END IF

    position ← state.openPositions.shift()  // FIFO
    proceeds ← position.quantity * executionPrice
    commissionCost ← proceeds * (config.commission / 100)
    netProceeds ← proceeds - commissionCost

    state.cash += netProceeds
    state.closedTrades.push({
      entryTime: position.entryTime,
      exitTime: candle.closeTime,
      side: position.side,
      entryPrice: position.entryPrice,
      exitPrice: executionPrice,
      quantity: position.quantity,
      pnl: netProceeds - (position.quantity * position.entryPrice),
      pnlPct: ((executionPrice - position.entryPrice) / position.entryPrice) * 100,
      commission: commissionCost
    })
  END IF

  ASSERT state.cash >= 0
  RETURN state
END
```

### Metrics Computation

```typescript
ALGORITHM computeMetrics(
  trades: Trade[],
  equityCurve: EquityPoint[],
  config: BacktestConfig
): PerformanceMetrics

PRECONDITIONS:
  - equityCurve.length >= 1
  - config.initialCapital > 0

BEGIN
  finalEquity ← equityCurve[last].equity
  totalReturn ← ((finalEquity - config.initialCapital) / config.initialCapital) * 100

  // Annualized return
  days ← daysBetween(config.from, config.to)
  annualizedReturn ← ((1 + totalReturn / 100) ^ (365 / days) - 1) * 100

  // Max drawdown
  peak ← equityCurve[0].equity
  maxDrawdown ← 0
  FOR each point IN equityCurve DO
    IF point.equity > peak THEN peak ← point.equity END IF
    drawdown ← (peak - point.equity) / peak * 100
    IF drawdown > maxDrawdown THEN maxDrawdown ← drawdown END IF
  END FOR

  // Sharpe ratio (annualized, risk-free rate = 0)
  returns ← computeDailyReturns(equityCurve)
  sharpeRatio ← (mean(returns) / stddev(returns)) * sqrt(252)

  // Win/loss stats
  winners ← trades.filter(t => t.pnl > 0)
  losers ← trades.filter(t => t.pnl <= 0)
  winRate ← (winners.length / trades.length) * 100
  grossProfit ← sum(winners.map(t => t.pnl))
  grossLoss ← Math.abs(sum(losers.map(t => t.pnl)))
  profitFactor ← grossLoss > 0 ? grossProfit / grossLoss : Infinity

  RETURN {
    totalReturn, annualizedReturn, sharpeRatio,
    maxDrawdown, winRate, profitFactor,
    totalTrades: trades.length,
    winningTrades: winners.length,
    losingTrades: losers.length,
    avgWin: winners.length > 0 ? mean(winners.map(t => t.pnlPct)) : 0,
    avgLoss: losers.length > 0 ? mean(losers.map(t => t.pnlPct)) : 0,
    equityCurve, trades
  }
END
```

### LLM Strategy Parser

```typescript
ALGORITHM parseStrategyResponse(rawResponse: string): StrategyDefinition

PRECONDITIONS:
  - rawResponse is non-empty string from LLM

BEGIN
  // Step 1: Extract JSON block (LLM may wrap in markdown)
  jsonMatch ← rawResponse.match(/```json\n?([\s\S]*?)\n?```/)
  jsonStr ← jsonMatch ? jsonMatch[1] : rawResponse.trim()

  // Step 2: Parse JSON
  TRY
    parsed ← JSON.parse(jsonStr)
  CATCH
    // Retry: attempt to extract first { ... } block
    jsonStr ← extractFirstJsonObject(rawResponse)
    parsed ← JSON.parse(jsonStr)
  END TRY

  // Step 3: Validate against StrategyDefinition schema (Zod)
  result ← StrategyDefinitionSchema.safeParse(parsed)
  IF NOT result.success THEN
    THROW ParseError("Invalid strategy structure: " + result.error.message)
  END IF

  RETURN result.data
END
```


## Key Functions with Formal Specifications

### `AuthService.login(dto: LoginDto): Promise<AuthResponse>`

```typescript
async login(dto: LoginDto): Promise<AuthResponse>
```

**Preconditions**:
- `dto.email` is a valid email string
- `dto.password` is a non-empty string

**Postconditions**:
- Returns `{ accessToken, refreshToken }` if credentials are valid
- Throws `UnauthorizedException` if user not found or password mismatch
- `accessToken` expires in 15 minutes
- `refreshToken` is persisted (hashed) to user record and expires in 7 days
- No mutation to user record on failed login

### `BacktestService.create(userId, dto): Promise<BacktestJob>`

```typescript
async create(userId: string, dto: CreateBacktestDto): Promise<BacktestJob>
```

**Preconditions**:
- `userId` corresponds to an existing user
- `dto.strategyId` corresponds to a strategy owned by `userId`
- `dto.config.from < dto.config.to`
- `dto.config.initialCapital > 0`

**Postconditions**:
- A `BacktestJob` record is persisted with `status: "pending"`
- A BullMQ job is enqueued with the backtest config
- Returns the persisted `BacktestJob` with `queueJobId` set
- Throws `NotFoundException` if strategy not found
- Throws `ForbiddenException` if strategy belongs to another user

### `BacktestEngine.run(config: BacktestConfig): Promise<BacktestResult>`

```typescript
async run(config: BacktestConfig): Promise<BacktestResult>
```

**Preconditions**:
- `config.candles` is non-empty and sorted ascending by `openTime`
- `config.initialCapital > 0`
- `config.strategy` is a valid `StrategyDefinition`

**Postconditions**:
- All open positions are closed at the end of the run
- `result.equityCurve.length === config.candles.length`
- `result.totalTrades === result.winningTrades + result.losingTrades`
- `result.sharpeRatio` is a finite number (or `NaN` if no variance in returns)
- Progress events emitted at least once per 100 candles

**Loop Invariants**:
- `portfolioState.cash >= 0` at the start of each candle iteration
- `trades[]` contains only fully closed (entry + exit) trade records

### `MarketService.getHistoricalData(params): Promise<Candle[]>`

```typescript
async getHistoricalData(params: MarketDataParams): Promise<Candle[]>
```

**Preconditions**:
- `params.symbol` is a non-empty string
- `params.from < params.to`
- `params.interval` is a valid `CandleInterval`

**Postconditions**:
- Returns candles sorted ascending by `openTime`
- All returned candles fall within `[params.from, params.to]`
- Result is cached in Redis with appropriate TTL
- Throws `MarketDataException` if data unavailable from all providers

### `StrategyExecutor.execute(strategy, context): TradeSignal`

```typescript
execute(strategy: StrategyDefinition, context: StrategyContext): TradeSignal
```

**Preconditions**:
- `strategy` is a valid `StrategyDefinition`
- `context.indicators` contains all keys referenced by `strategy.indicators`
- Execution runs inside VM2 sandbox with 500ms timeout

**Postconditions**:
- Returns `TradeSignal` with `action ∈ { "buy", "sell", "hold" }`
- Throws `SandboxTimeoutError` if execution exceeds 500ms
- Throws `SandboxError` if strategy code throws an unhandled exception
- No mutations to `context` object (sandbox isolation)

## Example Usage

### Creating and Running a Backtest

```typescript
// 1. Create a strategy
const strategy = await strategyService.create(userId, {
  name: "RSI Mean Reversion",
  symbol: "BTCUSDT",
  interval: "1h",
  type: "code",
  code: `
    if (indicators.rsi < 30) return { action: "buy" };
    if (indicators.rsi > 70) return { action: "sell" };
    return { action: "hold" };
  `,
  definition: {
    indicators: [{ type: "RSI", params: { period: 14 }, outputKey: "rsi" }],
    entryConditions: [],
    exitConditions: [],
    riskManagement: { positionSizePct: 10, stopLossPct: 5, takeProfitPct: 15, maxOpenPositions: 3 }
  }
})

// 2. Submit backtest
const job = await backtestService.create(userId, {
  strategyId: strategy._id,
  config: {
    symbol: "BTCUSDT",
    interval: "1h",
    from: new Date("2023-01-01"),
    to: new Date("2023-12-31"),
    initialCapital: 10000,
    commission: 0.1,
    slippage: 0.05
  }
})
// Returns: { backtestId: "...", status: "pending" }

// 3. Client subscribes to Socket.io room
socket.on(`backtest:${job._id}:progress`, (data) => {
  console.log(`Progress: ${data.pct}%, Equity: $${data.equity}`)
})
socket.on(`backtest:${job._id}:completed`, (result) => {
  console.log(`Sharpe: ${result.sharpeRatio}, Return: ${result.totalReturn}%`)
})
```

### LLM Strategy Generation

```typescript
// 1. Submit generation request
const { jobId } = await llmService.generateStrategy(userId, {
  prompt: "Create a momentum strategy using EMA crossover on ETHUSDT 4h chart with 2% stop loss"
})

// 2. Poll or receive via Socket.io
socket.on(`llm:${jobId}:completed`, async (data) => {
  const strategy = await strategyService.findById(data.strategyId, userId)
  console.log("Generated strategy:", strategy.definition)
})
```

### Market Data with Caching

```typescript
// Fetches from Redis → MongoDB → Binance (fallback chain)
const candles = await marketService.getHistoricalData({
  symbol: "BTCUSDT",
  interval: "1h",
  from: new Date("2023-01-01"),
  to: new Date("2023-12-31")
})
// Returns: Candle[] sorted ascending by openTime
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Trade count invariant

*For any* completed backtest run, `result.totalTrades` must equal `result.winningTrades + result.losingTrades`.

**Validates: Requirements 7.9**

### Property 2: Equity curve length invariant

*For any* completed backtest run, `result.equityCurve.length` must equal `config.candles.length`.

**Validates: Requirements 7.9**

### Property 3: Trade temporal ordering

*For any* trade produced by a backtest run, `trade.entryTime` must be strictly less than `trade.exitTime`.

**Validates: Requirements 7.1**

### Property 4: Non-negative portfolio cash

*For any* portfolio state at the start of any candle iteration during a backtest run, `state.cash` must be greater than or equal to 0.

**Validates: Requirements 7.4, 7.5**

### Property 5: RSI range invariant

*For any* non-empty price series and valid period, the RSI computation must return a value in the closed interval `[0, 100]` when sufficient data is available.

**Validates: Requirements 7.2**

### Property 6: SMA null for insufficient data

*For any* SMA computation with period P, the result must be `null` when `prices.length < P`.

**Validates: Requirements 7.3**

### Property 7: Access token expires before refresh token

*For any* successful login or token refresh, the `accessToken` expiry timestamp must be strictly less than the `refreshToken` expiry timestamp.

**Validates: Requirements 1.3**

### Property 8: Strategy signal action domain

*For any* strategy execution inside the VM2 sandbox, the returned `TradeSignal.action` must be one of `"buy"`, `"sell"`, or `"hold"`.

**Validates: Requirements 8.6**

### Property 9: Market data sorted ascending

*For any* historical market data request, all returned candles must be sorted in ascending order by `openTime`.

**Validates: Requirements 6.3**

### Property 10: LLM strategy parser round-trip

*For any* valid `StrategyDefinition` object, serializing it to JSON and then parsing it with `Strategy_Parser` must produce an equivalent `StrategyDefinition` that satisfies `StrategyDefinitionSchema`.

**Validates: Requirements 9.4, 9.5**

### Property 11: Backtest job status monotonicity

*For any* backtest job, the sequence of status values observed over its lifetime must follow the monotonic transition graph: `pending → running → (completed | failed | cancelled)`. No backward or invalid transitions are permitted.

**Validates: Requirements 3.2, 3.3, 3.6**

### Property 12: Sensitive fields excluded from API responses

*For any* API response from any endpoint, the response body must not contain the fields `passwordHash` or `refreshToken`.

**Validates: Requirements 1.7, 10.6**

### Property 13: Strategy ownership isolation

*For any* user and any strategy owned by a different user, all mutation operations (update, delete) and retrieval by ID must return a 403 ForbiddenException without modifying the strategy.

**Validates: Requirements 2.3, 2.4, 2.5**

### Property 14: Market data normalization

*For any* response from Binance or Alpha Vantage, the normalized output must conform to the common `Candle` type with all required fields populated.

**Validates: Requirements 6.4**

## Error Handling

### Scenario 1: Strategy Code Sandbox Timeout

**Condition**: User strategy code exceeds 500ms execution limit in VM2
**Response**: `SandboxTimeoutError` thrown, backtest job marked `failed` with descriptive error message
**Recovery**: User is notified via Socket.io `backtest:{id}:failed` event with error details

### Scenario 2: Market Data Unavailable

**Condition**: Binance API and Alpha Vantage both fail or return incomplete data
**Response**: `MarketDataException` thrown, backtest job marked `failed`
**Recovery**: Error logged with provider details; user prompted to retry or select different date range

### Scenario 3: LLM Returns Malformed JSON

**Condition**: LLM response cannot be parsed into valid `StrategyDefinition`
**Response**: Parser retries JSON extraction once; if still invalid, `ParseError` thrown
**Recovery**: LLM job marked `failed`; user notified with suggestion to rephrase prompt

### Scenario 4: BullMQ Worker Crash

**Condition**: Worker process crashes mid-backtest
**Response**: BullMQ automatically retries job up to 3 times with exponential backoff
**Recovery**: On final failure, job marked `failed` in MongoDB; Socket.io emits failure event

### Scenario 5: JWT Expired / Invalid

**Condition**: Request arrives with expired or tampered JWT
**Response**: `auth.middleware.ts` returns `401 Unauthorized` immediately
**Recovery**: Client uses refresh token endpoint to obtain new access token; if refresh token also expired, user must re-login

### Scenario 6: Concurrent Backtest Limit

**Condition**: User attempts to enqueue more than 5 concurrent backtest jobs
**Response**: `429 Too Many Requests` with `Retry-After` header
**Recovery**: Client polls existing jobs and retries after one completes

## Testing Strategy

### Unit Testing Approach

Test each module in isolation using Jest with mocked dependencies.

Key unit test targets:
- `BacktestEngine.run()`: deterministic output for fixed candle sequences
- `computeRSI()`, `computeSMA()`, `computeEMA()`, `computeBollinger()`: known-value assertions
- `MetricsCalculator.compute()`: verify Sharpe, drawdown, win rate formulas
- `StrategyParser.parse()`: valid JSON, markdown-wrapped JSON, malformed input
- `AuthService.login()`: valid credentials, wrong password, non-existent user
- `TradeSimulator.applySignal()`: buy/sell/hold, insufficient funds, position limits

### Property-Based Testing Approach

**Property Test Library**: `fast-check`

Key properties to test:
- RSI output always in `[0, 100]` for any non-empty price series
- Backtest equity curve length always equals candle count
- Total trades always equals winners + losers
- Portfolio cash never goes negative during any valid backtest run
- Metrics computation is deterministic (same input → same output)
- Strategy parser round-trips: `parse(serialize(definition))` equals original

### Integration Testing Approach

Use Supertest for HTTP layer integration tests against an in-memory MongoDB (mongodb-memory-server) and a test Redis instance.

Key integration test targets:
- Full auth flow: register → login → access protected route → refresh → logout
- Strategy CRUD with ownership enforcement
- Backtest job creation → queue enqueue → status polling
- Market data endpoint with Redis cache hit/miss scenarios

## Performance Considerations

- Backtest engine processes candles in a tight synchronous loop; avoid async I/O inside the loop
- Indicator buffers use circular arrays (fixed-size) to avoid unbounded memory growth for long date ranges
- Market data is chunked: fetch max 1000 candles per API call, paginate and merge
- BullMQ concurrency per worker is configurable (default: 2 backtest workers, 5 LLM workers)
- Redis caches market data with TTL proportional to interval granularity to reduce API rate limit pressure
- Socket.io rooms are scoped per `backtestId` to avoid broadcasting to unrelated clients
- MongoDB indexes: `{ userId: 1, createdAt: -1 }` on BacktestJob and Strategy collections

## Security Considerations

- All user-submitted strategy code runs inside VM2 sandbox with no access to Node.js built-ins, file system, or network
- VM2 execution timeout: 500ms hard limit per candle signal evaluation
- JWT secrets loaded from environment variables, never hardcoded
- Passwords hashed with bcrypt (cost factor 12)
- Refresh tokens stored as bcrypt hashes in MongoDB
- Rate limiting via `express-rate-limit` on auth endpoints (10 req/15min) and LLM endpoints (20 req/hour)
- All inputs validated with Zod schemas before reaching service layer
- MongoDB queries use parameterized Mongoose methods (no raw string interpolation)
- CORS restricted to known frontend origins via environment config
- Sensitive fields (`passwordHash`, `refreshToken`) excluded from all API response serializers

## Dependencies

| Package | Purpose |
|---|---|
| `express` | HTTP server framework |
| `mongoose` | MongoDB ODM |
| `bullmq` | Redis-backed job queue |
| `ioredis` | Redis client |
| `socket.io` | WebSocket server |
| `jsonwebtoken` | JWT signing/verification |
| `bcryptjs` | Password hashing |
| `zod` | Runtime schema validation |
| `vm2` | Sandboxed strategy execution |
| `@langchain/openai` / `@google/generative-ai` | LLM clients |
| `axios` | HTTP client for market data APIs |
| `winston` | Structured logging |
| `morgan` | HTTP request logging |
| `express-rate-limit` | Rate limiting middleware |
| `jest` + `supertest` | Testing |
| `fast-check` | Property-based testing |
| `mongodb-memory-server` | In-memory MongoDB for tests |
