# Implementation Plan: Algorithmic Trading Platform (ATP)

## Overview

Ordered implementation plan for the ATP backend. Tasks follow dependency order: infrastructure and config first, then core types and data models, then the backtest engine and sandbox, then all service modules, then queue/worker wiring, then Socket.io, and finally HTTP layer integration. Property-based tests use `fast-check` and are tied to the correctness properties defined in the design document.

## Tasks

- [x] 1. Project infrastructure and configuration
  - Create `tsconfig.json` with strict mode, `src` rootDir, and `dist` outDir
  - Create `package.json` with all dependencies from the design dependency table
  - Implement `src/config/env.ts` — load and validate all env vars (MONGO_URI, REDIS_URL, JWT_SECRET, JWT_REFRESH_SECRET, BINANCE_API_KEY, ALPHA_VANTAGE_KEY, LLM_PROVIDER, OPENAI_API_KEY, GEMINI_API_KEY, FRONTEND_ORIGIN) using Zod; throw on missing required vars
  - Implement `src/config/db.ts` — Mongoose connection with retry logic and connection event logging
  - Implement `src/config/redis.ts` — ioredis client singleton with error/reconnect handling
  - Implement `src/config/llm.ts` — factory that returns the configured LLM client (Gemini or OpenAI) based on `LLM_PROVIDER` env var
  - Implement `src/utils/logger.ts` — Winston logger with JSON format for production, pretty for dev
  - Implement `src/utils/constants.ts` — `CANDLE_INTERVALS`, `CACHE_TTL_MAP` (interval → seconds), `MAX_CONCURRENT_BACKTESTS = 5`, `STRATEGY_CODE_MAX_CHARS = 50000`
  - Create `docker-compose.yml` with MongoDB and Redis services
  - _Requirements: 6.2_

- [x] 2. Core TypeScript types
  - Implement `src/types/strategy.types.ts` — `CandleInterval`, `StrategyType`, `StrategyStatus`, `IndicatorConfig`, `RiskConfig`, `StrategyDefinition`, `TradeSignal`, `StrategyContext`, `ValidationResult`
  - Implement `src/types/backtest.types.ts` — `BacktestStatus`, `BacktestConfig`, `PortfolioState`, `OpenPosition`, `Trade`, `EquityPoint`, `BacktestResult`, `PerformanceMetrics`
  - Define Zod schemas: `StrategyDefinitionSchema`, `BacktestConfigSchema`, `CreateStrategyDtoSchema`, `CreateBacktestDtoSchema`, `RegisterDtoSchema`, `LoginDtoSchema` in their respective module `validation` files
  - _Requirements: 2.6, 2.7, 3.8, 9.2_

- [x] 3. Data models (Mongoose schemas)
  - Implement `src/modules/auth/model.ts` — User schema with indexes on `email` (unique); exclude `passwordHash` and `refreshToken` from default JSON serialization via `toJSON` transform
  - Implement `src/modules/strategy/model.ts` — Strategy schema with compound index `{ userId: 1, createdAt: -1 }`; validate `positionSizePct` and `stopLossPct` at schema level
  - Implement `src/modules/backtest/model.ts` — BacktestJob schema with compound index `{ userId: 1, createdAt: -1 }`; default `status: "pending"`, `progress: 0`
  - Implement `src/modules/marketData/model.ts` — Candle schema with compound unique index `{ symbol: 1, interval: 1, openTime: 1 }`
  - _Requirements: 1.7, 2.7, 10.6_

- [x] 4. Repository layer
  - Implement `src/modules/auth/repository.ts` — `createUser`, `findByEmail`, `findById`, `updateRefreshToken`
  - Implement `src/modules/strategy/repository.ts` — `create`, `findByUser` (with pagination + symbol/status filter), `findById`, `update`, `delete`
  - Implement `src/modules/backtest/repository.ts` — `create`, `findById`, `findByUser` (paginated), `updateStatus`, `countActiveByUser` (counts `pending` + `running` jobs)
  - Implement `src/modules/marketData/repository.ts` — `saveCandles` (upsert by symbol+interval+openTime), `findCandles` (range query sorted by openTime asc)
  - _Requirements: 2.2, 3.5, 6.3_

- [x] 5. Backtest engine — indicators
  - Implement `src/backtestEngine/indicators/rsi.ts` — `computeRSI(prices: number[], period: number): number | null` using Wilder's smoothing; return `null` when `prices.length < period + 1`
  - Implement `src/backtestEngine/indicators/sma.ts` — `computeSMA(prices: number[], period: number): number | null`; return `null` when `prices.length < period`
  - Implement `src/backtestEngine/indicators/ema.ts` — `computeEMA(prices: number[], period: number): number | null`; return `null` when `prices.length < period`
  - Implement `src/backtestEngine/indicators/bollinger.ts` — `computeBollinger(prices: number[], period: number, stdDevMult: number): { upper: number; middle: number; lower: number } | null`; return `null` when `prices.length < period`
  - _Requirements: 7.2, 7.3_

  - [ ]* 5.1 Write property test: RSI range invariant
    - **Property 5: RSI range invariant** — for any non-empty price series of length >= period+1, `computeRSI` must return a value in `[0, 100]`
    - Use `fc.array(fc.float({ min: 0.01, max: 100000 }), { minLength: 15 })` and `fc.integer({ min: 1, max: 14 })`
    - **Validates: Requirements 7.2**

  - [ ]* 5.2 Write property test: SMA null for insufficient data
    - **Property 6: SMA null for insufficient data** — for any period P, `computeSMA` must return `null` when `prices.length < P`
    - **Validates: Requirements 7.3**

- [x] 6. Backtest engine — trade simulator
  - Implement `src/backtestEngine/tradeSimulator.ts` — `applySignal`, `checkExitConditions` (stop-loss / take-profit), `closeAllPositions`
  - Enforce: position limit check before buy, cash sufficiency check before buy, no-op sell when no open positions, FIFO position closing
  - `state.cash` must never go negative after any operation; add assertion
  - _Requirements: 7.4, 7.5, 7.6, 7.7_

  - [ ]* 6.1 Write property test: non-negative portfolio cash
    - **Property 4: Non-negative portfolio cash** — for any sequence of buy/sell signals applied to a valid initial portfolio state, `state.cash >= 0` after every `applySignal` call
    - Use `fc.array(fc.constantFrom("buy", "sell", "hold"))` for signal sequences
    - **Validates: Requirements 7.4, 7.5**

- [x] 7. Backtest engine — metrics calculator
  - Implement `src/backtestEngine/metrics.ts` — `compute(trades, equityCurve, config): PerformanceMetrics`
  - Compute: `totalReturn`, `annualizedReturn`, `sharpeRatio` (annualized, risk-free=0), `maxDrawdown`, `maxDrawdownDuration`, `winRate`, `profitFactor`, `totalTrades`, `winningTrades`, `losingTrades`, `avgWin`, `avgLoss`
  - Handle edge cases: zero trades, zero variance in returns (sharpeRatio = NaN), zero gross loss (profitFactor = Infinity)
  - _Requirements: 7.8, 7.9_

  - [ ]* 7.1 Write property test: trade count invariant
    - **Property 1: Trade count invariant** — `result.totalTrades === result.winningTrades + result.losingTrades` for any non-empty trade list
    - **Validates: Requirements 7.9**

- [x] 8. Backtest engine — strategy executor (VM2 sandbox)
  - Implement `src/sandbox/vmRunner.ts` — `SandboxTimeoutError` and `SandboxError` custom error classes
  - Implement `src/backtestEngine/strategyExecutor.ts` — run strategy code inside VM2 with no built-ins, 500ms timeout; freeze `context` before passing to sandbox; validate returned `TradeSignal.action` is one of `"buy" | "sell" | "hold"`
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

  - [ ]* 8.1 Write property test: strategy signal action domain
    - **Property 8: Strategy signal action domain** — for any valid strategy code that returns a signal, `TradeSignal.action` must be one of `"buy"`, `"sell"`, or `"hold"`
    - **Validates: Requirements 8.6**

- [x] 9. Backtest engine — core loop
  - Implement `src/backtestEngine/engine.ts` — `BacktestEngine.run(config)`: iterate candles ascending, update indicator buffers, compute indicators, build context, execute strategy, apply signal, check exits, record equity snapshot, emit progress every 100 candles, close all positions at end
  - Wire together: `strategyExecutor`, `tradeSimulator`, `metricsCalculator`, indicator functions
  - Emit progress via a callback/event emitter injected at construction time (decoupled from Socket.io)
  - _Requirements: 7.1, 7.2, 7.3, 7.7, 7.8, 7.9, 4.1_

  - [ ]* 9.1 Write property test: equity curve length invariant
    - **Property 2: Equity curve length invariant** — `result.equityCurve.length === config.candles.length` for any valid backtest config
    - Use `fc.array(fc.record({ open, high, low, close, volume, openTime, closeTime }), { minLength: 1 })`
    - **Validates: Requirements 7.9**

  - [ ]* 9.2 Write property test: trade temporal ordering
    - **Property 3: Trade temporal ordering** — for any trade in `result.trades`, `trade.entryTime < trade.exitTime`
    - **Validates: Requirements 7.1**

- [x] 10. Checkpoint — core engine tests pass
  - Ensure all indicator, trade simulator, metrics, and engine unit/property tests pass. Ask the user if questions arise.

- [x] 11. Strategy parser
  - Implement `src/modules/llm/strategy.parser.ts` — `parse(rawResponse: string): StrategyDefinition`
  - Handle plain JSON and markdown-fenced JSON blocks (` ```json ... ``` `)
  - On initial parse failure, retry by extracting first `{...}` block
  - Validate parsed object against `StrategyDefinitionSchema` (Zod); throw `ParseError` with field details on failure
  - _Requirements: 9.1, 9.2, 9.3_

  - [ ]* 11.1 Write property test: LLM strategy parser round-trip
    - **Property 10: LLM strategy parser round-trip** — `parse(JSON.stringify(definition))` must produce an equivalent `StrategyDefinition` for any valid `StrategyDefinition` generated by `fc.record(...)` matching the schema
    - **Validates: Requirements 9.4, 9.5**

- [x] 12. Auth module
  - Implement `src/modules/auth/service.ts` — `register` (bcrypt cost 12, return tokens), `login` (validate credentials, sign tokens, persist refresh token hash), `refreshToken` (rotate refresh token), `logout` (add access token to Redis blacklist), `validateToken`
  - Access token TTL: 15 min; refresh token TTL: 7 days
  - Never include `passwordHash` or `refreshToken` in returned objects
  - Implement `src/modules/auth/controller.ts` and `src/modules/auth/routes.ts`
  - Implement `src/modules/auth/validation.ts` — Zod schemas for `RegisterDto` and `LoginDto`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

  - [ ]* 12.1 Write property test: access token expires before refresh token
    - **Property 7: Access token expires before refresh token** — for any successful login, `decode(accessToken).exp < decode(refreshToken).exp`
    - **Validates: Requirements 1.3**

  - [ ]* 12.2 Write property test: sensitive fields excluded from API responses
    - **Property 12: Sensitive fields excluded** — for any `AuthResponse` object returned by `register` or `login`, the serialized JSON must not contain `passwordHash` or `refreshToken`
    - **Validates: Requirements 1.7, 10.6**

- [x] 13. Strategy module
  - Implement `src/modules/strategy/service.ts` — `create`, `findAll` (paginated, filtered), `findById` (ownership check → 403), `update` (ownership check → 403), `delete` (ownership check → 403), `validateCode` (length <= 50000, static check)
  - Validate `positionSizePct > 0 && <= 100` and `stopLossPct > 0` if provided before persisting
  - Implement `src/modules/strategy/controller.ts` and `src/modules/strategy/routes.ts`
  - Implement `src/modules/strategy/validation.ts` — Zod schemas for `CreateStrategyDto` and `UpdateStrategyDto`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [ ]* 13.1 Write property test: strategy ownership isolation
    - **Property 13: Strategy ownership isolation** — for any strategy owned by userA, all mutation/retrieval calls with userB's ID must return 403 without modifying the strategy
    - **Validates: Requirements 2.3, 2.4, 2.5**

- [x] 14. Market data module
  - Implement `src/modules/marketData/service.ts` — `getHistoricalData` with fallback chain: Redis cache → MongoDB → Binance API → Alpha Vantage API; paginate external API calls to max 1000 candles per request; cache results in Redis with TTL from `CACHE_TTL_MAP`; throw `MarketDataException` if all providers fail
  - Implement Binance and Alpha Vantage adapters inside `service.ts` or separate files; normalize all responses to `Candle` type
  - Return candles sorted ascending by `openTime`
  - Implement `src/modules/marketData/controller.ts` and `src/modules/marketData/routes.ts`
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [ ]* 14.1 Write property test: market data sorted ascending
    - **Property 9: Market data sorted ascending** — for any set of candles returned by `getHistoricalData`, every consecutive pair must satisfy `candles[i].openTime <= candles[i+1].openTime`
    - **Validates: Requirements 6.3**

  - [ ]* 14.2 Write property test: market data normalization
    - **Property 14: Market data normalization** — for any raw Binance or Alpha Vantage response fixture, the normalized output must have all required `Candle` fields populated with correct types
    - **Validates: Requirements 6.4**

- [x] 15. Middlewares
  - Implement `src/middlewares/auth.middleware.ts` — verify JWT, check Redis blacklist, attach `req.user`; return 401 for missing/expired/blacklisted tokens
  - Implement `src/middlewares/error.middleware.ts` — centralized error handler mapping custom errors (`UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `ParseError`, `SandboxTimeoutError`, etc.) to correct HTTP status codes; never leak stack traces in production
  - Implement `src/middlewares/rateLimit.middleware.ts` — `authRateLimit` (10 req/15min per IP) and `llmRateLimit` (20 req/hour per authenticated user) using `express-rate-limit`
  - _Requirements: 1.8, 10.1, 10.3, 10.4_

- [x] 16. Queue and worker infrastructure
  - Implement `src/queue/queue.ts` — BullMQ `Queue` factory with shared Redis connection
  - Implement `src/queue/backtest.queue.ts` — `backtestQueue` instance; export `enqueueBacktest(jobData)`
  - Implement `src/queue/llm.queue.ts` — `llmQueue` instance; export `enqueueLLMJob(jobData)`
  - _Requirements: 3.1, 5.1_

- [x] 17. Socket.io server
  - Implement `src/sockets/socket.ts` — initialize Socket.io server attached to the HTTP server; export `getIO()` singleton
  - Implement `src/sockets/backtest.socket.ts` — helpers: `joinBacktestRoom(socket, backtestId)`, `emitProgress(backtestId, data)`, `emitCompleted(backtestId, result)`, `emitFailed(backtestId, error)`; scope all events to room `backtest:{backtestId}`
  - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 18. Backtest worker
  - Implement `src/workers/backtest.worker.ts` — BullMQ Worker consuming `backtestQueue`; on job start: update status to `"running"`; fetch candles via `MarketService`; instantiate `BacktestEngine` with progress callback that calls `emitProgress`; on success: save result, update status to `"completed"`, call `emitCompleted`; on failure: update status to `"failed"`, call `emitFailed`; configure 3 retries with exponential backoff
  - Handle `SandboxTimeoutError` and `MarketDataException` with descriptive error messages
  - _Requirements: 3.2, 3.3, 4.1, 4.2, 4.3, 8.3_

- [x] 19. LLM worker and prompt builder
  - Implement `src/modules/llm/prompt.builder.ts` — `buildStrategyPrompt(userPrompt, context?)`: construct a structured prompt that instructs the LLM to return a JSON `StrategyDefinition` matching the schema; include schema definition in the prompt
  - Implement `src/workers/llm.worker.ts` — BullMQ Worker consuming `llmQueue`; call `PromptBuilder.buildStrategyPrompt`; submit to configured LLM provider; call `StrategyParser.parse`; on `ParseError`: retry once; if still failing: emit `failed` via Socket.io with rephrase suggestion; on success: persist strategy via `StrategyService`, emit `completed` with `strategyId`
  - Implement `src/modules/llm/service.ts` — `generateStrategy` (enqueue job, return `jobId`), `getJobStatus`
  - Implement `src/modules/llm/controller.ts` and `src/modules/llm/routes.ts`
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 20. Backtest module — service and routes
  - Implement `src/modules/backtest/service.ts` — `create` (verify strategy ownership, check concurrent job limit → 429, validate config dates and capital, persist job, enqueue), `findById` (ownership check → 403), `findAll` (paginated), `cancel` (update status to `"cancelled"`), `getResult`
  - Implement `src/modules/backtest/controller.ts` and `src/modules/backtest/routes.ts`
  - Implement `src/modules/backtest/validation.ts` — Zod schema for `CreateBacktestDto`
  - _Requirements: 3.1, 3.4, 3.5, 3.6, 3.7, 3.8_

  - [ ]* 20.1 Write property test: backtest job status monotonicity
    - **Property 11: Backtest job status monotonicity** — for any sequence of status transitions applied to a BacktestJob, only valid forward transitions (`pending → running → completed | failed | cancelled`) are accepted; any backward or invalid transition must be rejected
    - **Validates: Requirements 3.2, 3.3, 3.6**

- [x] 21. Express app wiring
  - Implement `src/app.ts` — create Express app; apply `cors` (origins from env), `helmet`, `morgan`, `express.json()`; mount all module routers under `/api/auth`, `/api/strategies`, `/api/backtest`, `/api/llm`, `/api/market`; apply `authRateLimit` to auth routes, `llmRateLimit` to LLM routes; mount `auth.middleware` on all protected routes; mount `error.middleware` last
  - Implement `server.ts` — create HTTP server, attach Socket.io, connect MongoDB and Redis, start listening
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.7_

- [x] 22. Checkpoint — integration smoke tests
  - Write Supertest integration tests (using `mongodb-memory-server` and test Redis) covering: register → login → access protected route → refresh → logout; strategy CRUD with ownership enforcement; backtest job creation with concurrent limit enforcement; market data endpoint cache hit/miss
  - Ensure all unit, property, and integration tests pass. Ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use `fast-check` and correspond to the numbered correctness properties in `design.md`
- Checkpoints at tasks 10 and 22 ensure incremental validation before proceeding
