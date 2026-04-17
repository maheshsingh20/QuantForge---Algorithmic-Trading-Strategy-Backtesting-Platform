# Requirements Document

## Introduction

The Algorithmic Trading Platform (ATP) is a modular Express.js/TypeScript backend that enables users to create, manage, backtest, and generate algorithmic trading strategies. Users authenticate via JWT, define strategies manually or via LLM generation (Gemini/OpenAI), run historical backtests asynchronously through a BullMQ job queue, and receive real-time progress updates over Socket.io WebSockets. The platform integrates with Binance and Alpha Vantage for market data, uses MongoDB for persistence, Redis for caching and queuing, and sandboxes user-defined strategy code via VM2 for safe execution.

## Glossary

- **Auth_Service**: The authentication service responsible for user registration, login, token issuance, refresh, and logout.
- **Auth_Repository**: The data access layer for user persistence and retrieval.
- **Strategy_Service**: The service responsible for CRUD operations on trading strategies.
- **Strategy_Repository**: The data access layer for strategy persistence and retrieval.
- **Backtest_Service**: The service responsible for creating, queuing, and retrieving backtest jobs.
- **Backtest_Worker**: The BullMQ worker that processes backtest jobs asynchronously.
- **Backtest_Engine**: The core computation engine that iterates candles, runs indicators, executes sandboxed strategy code, simulates trades, and computes metrics.
- **Strategy_Executor**: The component that runs strategy code inside a VM2 sandbox.
- **Trade_Simulator**: The component that applies trade signals to portfolio state and tracks open/closed positions.
- **Metrics_Calculator**: The component that computes performance metrics from completed trades and equity curve.
- **LLM_Service**: The service responsible for accepting natural language prompts and enqueuing LLM generation jobs.
- **LLM_Worker**: The BullMQ worker that calls Gemini/OpenAI, parses the response, and persists the generated strategy.
- **Prompt_Builder**: The component that constructs structured prompts for LLM inference.
- **Strategy_Parser**: The component that parses raw LLM responses into validated `StrategyDefinition` objects.
- **Market_Service**: The service responsible for fetching, caching, and normalizing OHLCV market data.
- **Market_Repository**: The data access layer for persisting and retrieving candle data in MongoDB.
- **API**: The Express.js HTTP server exposing all REST endpoints.
- **Socket_Server**: The Socket.io server that pushes real-time progress and completion events to connected clients.
- **Redis**: The in-memory data store used for token blacklisting, market data caching, and BullMQ job queuing.
- **MongoDB**: The persistent document store for users, strategies, backtest jobs, and candle data.
- **Candle**: A normalized OHLCV data point with fields: symbol, interval, openTime, open, high, low, close, volume, closeTime.
- **StrategyDefinition**: A structured JSON object describing indicators, entry/exit conditions, and risk management config.
- **BacktestJob**: A MongoDB document tracking the lifecycle of a backtest request (status, config, result, progress).
- **BacktestResult**: The computed output of a completed backtest including metrics, equity curve, and trade list.
- **TradeSignal**: The output of strategy execution: `{ action: "buy" | "sell" | "hold", quantity?: number }`.
- **PortfolioState**: The mutable state of the simulated portfolio during a backtest run (cash, open positions, closed trades).
- **CandleInterval**: One of `"1m" | "5m" | "15m" | "1h" | "4h" | "1d"`.
- **JWT**: JSON Web Token used for stateless authentication.
- **BullMQ**: The Redis-backed job queue library used for async backtest and LLM jobs.

---

## Requirements

### Requirement 1: User Authentication

**User Story:** As a user, I want to register and log in securely, so that I can access the platform and protect my strategies and backtest data.

#### Acceptance Criteria

1. WHEN a user submits a valid email and password to the registration endpoint, THE Auth_Service SHALL create a new user record, hash the password using bcrypt with a cost factor of at least 12, and return an access token and refresh token.
2. WHEN a user attempts to register with an email that already exists, THE Auth_Service SHALL return a 409 Conflict error without creating a duplicate record.
3. WHEN a user submits valid credentials to the login endpoint, THE Auth_Service SHALL return an access token with a 15-minute TTL and a refresh token with a 7-day TTL.
4. WHEN a user submits invalid credentials to the login endpoint, THE Auth_Service SHALL throw an UnauthorizedException and SHALL NOT mutate the user record.
5. WHEN a valid refresh token is submitted to the refresh endpoint, THE Auth_Service SHALL rotate the refresh token, persist the new token hash, and return a new access token and refresh token.
6. WHEN a user logs out, THE Auth_Service SHALL add the access token to the Redis blacklist so that subsequent requests using that token are rejected.
7. THE Auth_Service SHALL never include the `passwordHash` or `refreshToken` fields in any API response.
8. WHEN a request arrives with an expired or invalid JWT, THE API SHALL return 401 Unauthorized without processing the request.

---

### Requirement 2: Strategy Management

**User Story:** As a trader, I want to create, view, update, and delete my trading strategies, so that I can manage my portfolio of algorithmic approaches.

#### Acceptance Criteria

1. WHEN a user submits a valid strategy payload, THE Strategy_Service SHALL persist the strategy with the user's ID as owner and return the created strategy document.
2. WHEN a user requests their strategy list, THE Strategy_Service SHALL return only strategies owned by that user, with support for pagination and optional filtering by symbol and status.
3. WHEN a user requests a strategy by ID that belongs to another user, THE Strategy_Service SHALL return a 403 ForbiddenException.
4. WHEN a user attempts to update a strategy owned by another user, THE Strategy_Service SHALL return a 403 ForbiddenException without modifying the strategy.
5. WHEN a user attempts to delete a strategy owned by another user, THE Strategy_Service SHALL return a 403 ForbiddenException without deleting the strategy.
6. WHEN strategy code is submitted, THE Strategy_Service SHALL validate the code structure before persisting and SHALL reject code exceeding 50,000 characters.
7. WHEN a strategy is created or updated, THE Strategy_Service SHALL validate that `positionSizePct` is greater than 0 and at most 100, and that `stopLossPct`, if provided, is greater than 0.

---

### Requirement 3: Backtest Job Lifecycle

**User Story:** As a trader, I want to submit backtests against historical data and track their progress, so that I can evaluate the performance of my strategies.

#### Acceptance Criteria

1. WHEN a user submits a backtest request with a valid strategy ID and config, THE Backtest_Service SHALL verify strategy ownership, persist a BacktestJob with status `"pending"`, enqueue a BullMQ job, and return 202 Accepted with the `backtestId`.
2. WHEN a backtest job is processed by the Backtest_Worker, THE Backtest_Worker SHALL update the job status to `"running"`, fetch historical candle data, execute the Backtest_Engine, and update the status to `"completed"` or `"failed"` upon completion.
3. WHEN a backtest job fails after 3 BullMQ retry attempts, THE Backtest_Worker SHALL mark the BacktestJob status as `"failed"` in MongoDB and emit a failure event via the Socket_Server.
4. WHEN a user requests a backtest job belonging to another user, THE Backtest_Service SHALL return a 403 ForbiddenException.
5. WHEN a user has 5 or more concurrent backtest jobs in `"pending"` or `"running"` status, THE Backtest_Service SHALL return 429 Too Many Requests with a `Retry-After` header.
6. WHEN a user cancels a backtest job, THE Backtest_Service SHALL update the job status to `"cancelled"`.
7. WHEN a backtest job is created with a `strategyId` that does not exist, THE Backtest_Service SHALL return a 404 NotFoundException.
8. WHEN a backtest config is submitted with `from >= to` or `initialCapital <= 0`, THE Backtest_Service SHALL return a 400 Bad Request error.

---

### Requirement 4: Real-Time Backtest Progress

**User Story:** As a trader, I want to receive real-time progress updates during a backtest, so that I can monitor execution without polling.

#### Acceptance Criteria

1. WHEN a backtest job is running, THE Backtest_Worker SHALL emit a progress event via the Socket_Server every 100 candles processed, including the percentage complete and current equity value.
2. WHEN a backtest job completes, THE Socket_Server SHALL emit a `completed` event to the backtest's Socket.io room containing the final BacktestResult metrics.
3. WHEN a backtest job fails, THE Socket_Server SHALL emit a `failed` event to the backtest's Socket.io room containing the error details.
4. THE Socket_Server SHALL scope all backtest events to a room identified by `backtest:{backtestId}` to prevent broadcasting to unrelated clients.

---

### Requirement 5: LLM Strategy Generation

**User Story:** As a trader, I want to describe a trading strategy in natural language and have it generated automatically, so that I can create strategies without writing code.

#### Acceptance Criteria

1. WHEN a user submits a natural language prompt to the LLM generation endpoint, THE LLM_Service SHALL enqueue a BullMQ job and return 202 Accepted with a `jobId`.
2. WHEN the LLM_Worker processes a job, THE Prompt_Builder SHALL construct a structured prompt from the user's input and THE LLM_Worker SHALL submit it to the configured Gemini or OpenAI provider.
3. WHEN the LLM returns a valid JSON response (including markdown-wrapped JSON), THE Strategy_Parser SHALL extract and parse it into a valid StrategyDefinition.
4. WHEN the LLM returns malformed JSON, THE Strategy_Parser SHALL attempt one retry extraction; IF the retry also fails, THEN THE LLM_Worker SHALL mark the job as failed and notify the user via Socket_Server with a suggestion to rephrase the prompt.
5. WHEN LLM strategy generation completes successfully, THE LLM_Worker SHALL persist the generated strategy to MongoDB and emit a `completed` event via the Socket_Server containing the `strategyId`.
6. THE LLM_Service SHALL rate-limit LLM generation endpoints to 20 requests per hour per user.

---

### Requirement 6: Market Data Retrieval and Caching

**User Story:** As the platform, I want to reliably fetch and cache historical market data, so that backtests can access accurate OHLCV data efficiently.

#### Acceptance Criteria

1. WHEN historical market data is requested, THE Market_Service SHALL attempt to serve it from the following fallback chain in order: Redis cache → MongoDB → Binance API → Alpha Vantage API.
2. WHEN market data is fetched from an external provider (Binance or Alpha Vantage), THE Market_Service SHALL cache the result in Redis with a TTL proportional to the candle interval (e.g., 5 minutes for 1m data, 1 hour for 1d data).
3. THE Market_Service SHALL return candles sorted ascending by `openTime` for any historical data request.
4. THE Market_Service SHALL normalize all provider-specific response formats into the common `Candle` type before returning or caching data.
5. WHEN all configured market data providers are unavailable, THE Market_Service SHALL throw a `MarketDataException` and the associated backtest job SHALL be marked as `"failed"`.
6. WHEN fetching data from external APIs, THE Market_Service SHALL paginate requests to a maximum of 1000 candles per API call and merge the results.

---

### Requirement 7: Backtest Engine Computation

**User Story:** As the platform, I want the backtest engine to accurately simulate trading strategies against historical data, so that users receive reliable performance metrics.

#### Acceptance Criteria

1. WHEN the Backtest_Engine runs, THE Backtest_Engine SHALL iterate over candles in ascending `openTime` order, compute indicator values, execute the sandboxed strategy, apply trade signals, and record equity snapshots for every candle.
2. THE Backtest_Engine SHALL compute RSI using Wilder's smoothing method, returning `null` when the price series length is less than `period + 1`.
3. THE Backtest_Engine SHALL compute SMA, EMA, and Bollinger Bands indicators, returning `null` for each when insufficient price data is available for the configured period.
4. WHEN a buy signal is received and the position limit (`maxOpenPositions`) has been reached, THE Trade_Simulator SHALL ignore the signal and return the current portfolio state unchanged.
5. WHEN a buy signal is received and available cash is insufficient to cover the position cost plus commission, THE Trade_Simulator SHALL ignore the signal and return the current portfolio state unchanged.
6. WHEN a sell signal is received with no open positions, THE Trade_Simulator SHALL ignore the signal and return the current portfolio state unchanged.
7. WHEN the Backtest_Engine completes iterating all candles, THE Trade_Simulator SHALL close all remaining open positions at the last candle's close price before computing metrics.
8. THE Metrics_Calculator SHALL compute totalReturn, annualizedReturn, sharpeRatio, maxDrawdown, maxDrawdownDuration, winRate, profitFactor, totalTrades, winningTrades, losingTrades, avgWin, and avgLoss from the completed trade list and equity curve.
9. WHEN a backtest run completes, THE Backtest_Engine SHALL guarantee that `result.totalTrades === result.winningTrades + result.losingTrades` and `result.equityCurve.length === config.candles.length`.

---

### Requirement 8: Strategy Sandbox Execution

**User Story:** As the platform, I want user-submitted strategy code to run in an isolated sandbox, so that malicious or buggy code cannot affect the host system.

#### Acceptance Criteria

1. THE Strategy_Executor SHALL run all user-submitted strategy code inside a VM2 sandbox with no access to Node.js built-ins, the file system, or the network.
2. THE Strategy_Executor SHALL enforce a hard execution timeout of 500ms per candle signal evaluation.
3. WHEN strategy execution exceeds 500ms, THE Strategy_Executor SHALL throw a `SandboxTimeoutError`, and THE Backtest_Worker SHALL mark the associated BacktestJob as `"failed"` with a descriptive error message.
4. WHEN strategy code throws an unhandled exception inside the sandbox, THE Strategy_Executor SHALL throw a `SandboxError` without propagating the exception to the host process.
5. THE Strategy_Executor SHALL guarantee that the `context` object passed to the sandbox is not mutated by the strategy code.
6. FOR ALL strategy executions, the returned `TradeSignal.action` SHALL be one of `"buy"`, `"sell"`, or `"hold"`.

---

### Requirement 9: Strategy Parser and Serializer

**User Story:** As the platform, I want to reliably parse and validate LLM-generated strategy definitions, so that only well-formed strategies are persisted.

#### Acceptance Criteria

1. WHEN a raw LLM response string is provided, THE Strategy_Parser SHALL extract the JSON content, handling both plain JSON and markdown code-fenced JSON blocks.
2. WHEN a parsed JSON object is available, THE Strategy_Parser SHALL validate it against the `StrategyDefinitionSchema` using Zod and return a typed `StrategyDefinition` on success.
3. WHEN schema validation fails, THE Strategy_Parser SHALL throw a `ParseError` with a descriptive message identifying the invalid fields.
4. THE Strategy_Parser SHALL produce output that satisfies `StrategyDefinitionSchema` for any valid `StrategyDefinition` input (round-trip property: parse(serialize(definition)) equals original).
5. WHEN a `StrategyDefinition` is serialized to JSON and then parsed, THE Strategy_Parser SHALL produce an equivalent `StrategyDefinition` object.

---

### Requirement 10: API Security and Input Validation

**User Story:** As a platform operator, I want all API endpoints to be secured and all inputs validated, so that the system is protected against unauthorized access and malformed data.

#### Acceptance Criteria

1. THE API SHALL require a valid, non-expired JWT on all protected endpoints, returning 401 Unauthorized for missing or invalid tokens.
2. THE API SHALL validate all request payloads against Zod schemas before passing data to the service layer, returning 400 Bad Request for invalid inputs.
3. THE Auth_Service SHALL rate-limit authentication endpoints (register, login, refresh) to 10 requests per 15 minutes per IP address.
4. THE LLM_Service SHALL rate-limit LLM generation endpoints to 20 requests per hour per authenticated user.
5. THE API SHALL restrict CORS to known frontend origins configured via environment variables.
6. THE API SHALL never expose `passwordHash` or `refreshToken` fields in any HTTP response body.
7. THE API SHALL use parameterized Mongoose query methods for all MongoDB interactions, with no raw string interpolation in queries.
