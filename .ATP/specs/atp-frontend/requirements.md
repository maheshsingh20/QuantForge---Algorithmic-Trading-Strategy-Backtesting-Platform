# Requirements Document

## Introduction

The ATP Frontend is a React 18 single-page application (SPA) that provides the complete user interface for the Algorithmic Trading Platform. It enables traders to authenticate, manage trading strategies (including a code editor and LLM-based generator), submit and monitor backtests with real-time progress, and inspect detailed performance results. The frontend communicates with the existing Express/TypeScript backend via REST (Axios) and WebSockets (Socket.io-client), with TanStack Query managing server state and Zustand managing client-side auth and UI state.

## Glossary

- **SPA**: Single-Page Application — the entire UI is served as one HTML document with client-side routing.
- **App**: The ATP Frontend SPA.
- **Auth_Store**: The Zustand store (`atp-auth`) that holds `accessToken`, `refreshToken`, `userId`, and `isAuthenticated`.
- **Axios_Instance**: The configured Axios HTTP client with request/response interceptors.
- **TanStack_Query**: The server-state management library (React Query v5) used for caching and synchronising API data.
- **Socket_Manager**: The singleton Socket.io-client instance that manages the WebSocket connection to the backend.
- **RequireAuth**: The route guard component that redirects unauthenticated users to `/auth/login`.
- **Strategy**: A user-defined trading algorithm stored in the backend, identified by a MongoDB ObjectId string.
- **BacktestJob**: A backend record representing a single backtest execution, with a `status` of `pending | running | completed | failed | cancelled`.
- **BacktestResult**: The full result payload of a completed backtest, including equity curve, trades, and performance metrics.
- **LLM_Generator**: The backend service that converts a natural-language prompt into a Strategy via an LLM.
- **CodeEditor**: The Monaco-based code editor component used for editing strategy code.
- **Zod_Schema**: A Zod validation schema that mirrors backend validation rules and is used with React Hook Form.
- **MSW**: Mock Service Worker — used in tests to intercept and mock HTTP requests.
- **LTTB**: Largest-Triangle-Three-Buckets — a downsampling algorithm for large time-series datasets.
- **EquityPoint**: A `{ time: string; equity: number }` data point in a backtest equity curve.
- **PerformanceMetrics**: The set of computed statistics for a completed backtest (totalReturn, sharpeRatio, maxDrawdown, winRate, etc.).
- **CandleInterval**: One of `"1m" | "5m" | "15m" | "1h" | "4h" | "1d"`.
- **AccessToken**: A short-lived JWT used to authenticate REST and WebSocket requests.
- **RefreshToken**: A longer-lived token used to obtain a new AccessToken when the current one expires.

---

## Requirements

### Requirement 1: User Authentication

**User Story:** As a trader, I want to register and log in to the platform, so that I can securely access my strategies and backtests.

#### Acceptance Criteria

1. WHEN a user submits a valid registration form, THE App SHALL send a `POST /api/auth/register` request and, on success, store the returned tokens in the Auth_Store and navigate to `/app/dashboard`.
2. WHEN a user submits a valid login form, THE App SHALL send a `POST /api/auth/login` request and, on success, store the returned tokens in the Auth_Store and navigate to `/app/dashboard`.
3. WHEN a user submits a registration form with an email that does not match the email format, THE App SHALL display a field-level validation error and not send any API request.
4. WHEN a user submits a registration form with a password shorter than 8 characters or missing an uppercase letter or digit, THE App SHALL display a field-level validation error and not send any API request.
5. WHEN a user submits a registration form where `confirmPassword` does not equal `password`, THE App SHALL display a field-level error on the `confirmPassword` field and not send any API request.
6. WHEN a user clicks the logout action, THE App SHALL send a `POST /api/auth/logout` request, clear the Auth_Store, and navigate to `/auth/login`.
7. THE Auth_Store SHALL persist `accessToken`, `refreshToken`, and `userId` to `localStorage` under the key `"atp-auth"`.
8. WHILE the Auth_Store `accessToken` is null, THE RequireAuth component SHALL redirect the user to `/auth/login`, preserving the originally requested path in `location.state`.

---

### Requirement 2: Token Refresh and Session Continuity

**User Story:** As a trader, I want my session to be automatically renewed when my access token expires, so that I am not interrupted mid-workflow.

#### Acceptance Criteria

1. WHEN the Axios_Instance receives a `401` response and the request has not already been retried, THE Axios_Instance SHALL attempt to refresh the session by sending a `POST /api/auth/refresh` request with the stored RefreshToken.
2. WHEN the token refresh succeeds, THE Axios_Instance SHALL update the Auth_Store with the new tokens and retry the original request exactly once with the new AccessToken.
3. WHEN the token refresh fails or the RefreshToken is null, THE Axios_Instance SHALL clear the Auth_Store and redirect the user to `/auth/login`.
4. IF a retried request (with `_retry = true`) receives a second `401` response, THEN THE Axios_Instance SHALL clear the Auth_Store and redirect to `/auth/login` without making another refresh attempt.
5. THE Axios_Instance SHALL attach an `Authorization: Bearer <accessToken>` header to every outgoing request when the Auth_Store contains a non-null AccessToken.

---

### Requirement 3: Protected Routing and Navigation

**User Story:** As a trader, I want the application to enforce authentication on all trading pages, so that my data is not accessible without logging in.

#### Acceptance Criteria

1. THE App SHALL expose the following authenticated routes under `/app`: `/app/dashboard`, `/app/strategies`, `/app/strategies/new`, `/app/strategies/:id`, `/app/strategies/:id/edit`, `/app/backtests`, `/app/backtests/:id`, `/app/llm-generator`, `/app/market`.
2. THE App SHALL expose unauthenticated routes at `/auth/login` and `/auth/register`.
3. WHEN an unauthenticated user navigates to any `/app/*` route, THE RequireAuth component SHALL redirect to `/auth/login`.
4. WHEN an authenticated user navigates to `/auth/login` or `/auth/register`, THE App SHALL redirect to `/app/dashboard`.
5. THE AppLayout component SHALL render a persistent Navbar and Sidebar alongside the active page content for all `/app/*` routes.

---

### Requirement 4: Strategy Management (CRUD)

**User Story:** As a trader, I want to create, view, edit, and delete my trading strategies, so that I can manage my algorithmic trading portfolio.

#### Acceptance Criteria

1. WHEN a user navigates to `/app/strategies`, THE App SHALL fetch and display a paginated list of the user's strategies via `GET /api/strategies`.
2. WHEN a user submits a valid strategy creation form, THE App SHALL send a `POST /api/strategies` request and, on success, invalidate the `["strategies"]` TanStack_Query cache.
3. WHEN a user submits a valid strategy update form, THE App SHALL send a `PATCH /api/strategies/:id` request and, on success, invalidate both the `["strategies"]` and `["strategy", id]` TanStack_Query caches.
4. WHEN a user confirms deletion of a strategy, THE App SHALL send a `DELETE /api/strategies/:id` request and, on success, invalidate the `["strategies"]` TanStack_Query cache.
5. WHEN a user navigates to `/app/strategies/:id`, THE App SHALL fetch and display the strategy details via `GET /api/strategies/:id`.
6. WHEN a user navigates to `/app/strategies/:id/edit`, THE App SHALL pre-fill the strategy editor form with the existing strategy data.
7. IF a strategy form is submitted with a `name` field that is empty or exceeds 100 characters, THEN THE App SHALL display a field-level validation error and not send any API request.
8. THE StrategiesPage SHALL support filtering strategies by `symbol`, `status`, and free-text `search` without requiring a page reload.
9. THE App SHALL display a `StatusBadge` for each strategy reflecting its `status` value (`draft`, `active`, or `archived`).

---

### Requirement 5: Strategy Code Editor

**User Story:** As a trader, I want to write and edit strategy code in a browser-based code editor, so that I can define custom algorithmic logic without leaving the platform.

#### Acceptance Criteria

1. THE StrategyEditorPage SHALL embed a CodeEditor component that accepts and displays JavaScript or TypeScript code.
2. THE CodeEditor component SHALL be lazy-loaded via `React.lazy` and `Suspense` to avoid blocking the initial application bundle.
3. WHEN the CodeEditor value changes, THE StrategyEditorPage SHALL update the strategy form's `code` field in real time.
4. IF the `code` field exceeds 50,000 characters, THEN THE App SHALL display a field-level validation error and not send any API request.
5. WHERE a strategy is opened in read-only mode (e.g., on the StrategyDetailPage), THE CodeEditor SHALL render with `readOnly: true` and prevent user edits.

---

### Requirement 6: Backtest Submission and Management

**User Story:** As a trader, I want to submit backtests for my strategies and manage the resulting jobs, so that I can evaluate strategy performance over historical data.

#### Acceptance Criteria

1. WHEN a user submits a valid backtest configuration form, THE App SHALL send a `POST /api/backtest` request with the `strategyId` and `config` payload and, on success, navigate to `/app/backtests/:backtestId`.
2. WHEN a user navigates to `/app/backtests`, THE App SHALL fetch and display a paginated list of the user's backtest jobs via `GET /api/backtest`.
3. WHEN a user cancels a backtest job, THE App SHALL send a `DELETE /api/backtest/:id` request and, on success, invalidate the `["backtests"]` and `["backtest", id]` TanStack_Query caches.
4. IF a backtest configuration form is submitted with a `from` date that is not before the `to` date, THEN THE App SHALL display a field-level validation error on the `to` field and not send any API request.
5. IF a backtest configuration form is submitted with `initialCapital` that is not a positive number, THEN THE App SHALL display a field-level validation error and not send any API request.
6. WHILE any backtest job in the list has `status === "running"`, THE App SHALL refetch the backtest list every 5,000 milliseconds.
7. THE BacktestsPage SHALL display a `StatusBadge` for each job that maps `pending` to yellow, `running` to blue, `completed` to green, `failed` to red, and `cancelled` to grey, with no status value falling through to an unstyled default.

---

### Requirement 7: Real-Time Backtest Progress

**User Story:** As a trader, I want to see live progress updates while a backtest is running, so that I know the job is active and can estimate completion time.

#### Acceptance Criteria

1. WHEN a backtest job has `status === "running"`, THE BacktestDetailPage SHALL subscribe to Socket.io events for that backtest by emitting `join backtest:{backtestId}` on the Socket_Manager.
2. WHEN the Socket_Manager receives a `backtest:{id}:progress` event, THE BacktestDetailPage SHALL update the progress bar value and the live equity display without a full page reload.
3. WHEN the Socket_Manager receives a `backtest:{id}:completed` event, THE App SHALL invalidate the `["backtest", id]` and `["backtest", id, "result"]` TanStack_Query caches and fetch the full BacktestResult.
4. WHEN the Socket_Manager receives a `backtest:{id}:failed` event, THE BacktestDetailPage SHALL display an error message containing the failure reason.
5. WHEN the BacktestDetailPage unmounts, THE App SHALL emit `leave backtest:{backtestId}` on the Socket_Manager and remove all associated socket event listeners.
6. IF the Socket_Manager disconnects during a running backtest and all reconnection attempts fail, THEN THE App SHALL fall back to polling `GET /api/backtest/:id` every 3,000 milliseconds until the job status changes.
7. THE progress value displayed by the ProgressBar component SHALL be monotonically non-decreasing from 0 to 100 during a single backtest run.

---

### Requirement 8: Backtest Results Display

**User Story:** As a trader, I want to view detailed backtest results including an equity curve, performance metrics, and a trade list, so that I can evaluate my strategy's historical performance.

#### Acceptance Criteria

1. WHEN a backtest job has `status === "completed"`, THE BacktestDetailPage SHALL fetch the full result via `GET /api/backtest/:id/result` and render the EquityCurveChart, MetricsTable, and TradesList components.
2. THE EquityCurveChart SHALL render an area chart using the `equityCurve` data from the BacktestResult, with a custom tooltip showing date, equity value, and return percentage relative to `initialCapital`.
3. THE MetricsTable SHALL display all fields from PerformanceMetrics: `totalReturn`, `annualizedReturn`, `sharpeRatio`, `maxDrawdown`, `winRate`, `profitFactor`, `totalTrades`, `avgWin`, and `avgLoss`.
4. THE TradesList SHALL display trades in a sortable table with columns for `entryTime`, `side`, `entryPrice`, `exitPrice`, `pnl`, and `pnlPct`, paginated at 20 trades per page by default.
5. WHERE the `equityCurve` array contains more than 5,000 points, THE App SHALL downsample the data to approximately 500 points using the LTTB algorithm before passing it to the EquityCurveChart.
6. WHERE the `trades` array contains more than 100 entries, THE TradesList SHALL use virtual scrolling to render only the visible rows.
7. FOR any BacktestResult where `totalTrades > 0`, THE MetricsTable SHALL display `winRate` as `(winningTrades / totalTrades) * 100` rounded to one decimal place.

---

### Requirement 9: LLM Strategy Generation

**User Story:** As a trader, I want to describe a trading strategy in plain English and have the platform generate the strategy code automatically, so that I can create strategies without writing code.

#### Acceptance Criteria

1. WHEN a user submits a non-empty natural language prompt, THE LLMGeneratorPage SHALL send a `POST /api/llm/generate` request and, on success, store the returned `jobId` and begin listening for Socket.io events.
2. WHEN the Socket_Manager receives an `llm:{jobId}:completed` event, THE App SHALL invalidate the `["strategies"]` TanStack_Query cache and navigate to `/app/strategies/:strategyId`.
3. WHEN the Socket_Manager receives an `llm:{jobId}:failed` event, THE LLMGeneratorPage SHALL display the error message and a "Try rephrasing your prompt" suggestion with a retry button.
4. WHILE an LLM generation job is in progress, THE LLMGeneratorPage SHALL display a pending status indicator and disable the prompt submission form.
5. IF a user submits an empty or whitespace-only prompt, THEN THE App SHALL display a validation error and not send any API request.

---

### Requirement 10: Market Data Display

**User Story:** As a trader, I want to search for trading symbols and view current prices and historical candle data, so that I can make informed decisions when configuring strategies and backtests.

#### Acceptance Criteria

1. WHEN a user navigates to `/app/market`, THE App SHALL fetch the list of available symbols via `GET /api/market/symbols` and display them in a searchable interface.
2. WHEN a user selects a symbol, THE App SHALL fetch the current price via `GET /api/market/price/:symbol` and refresh it every 10,000 milliseconds.
3. WHEN a user selects a symbol and a date range, THE App SHALL fetch historical candle data via `GET /api/market/historical` and display the results.
4. THE market symbols list SHALL be cached by TanStack_Query with a `staleTime` of 300,000 milliseconds (5 minutes).

---

### Requirement 11: WebSocket Connection Management

**User Story:** As a trader, I want the WebSocket connection to be stable and automatically recover from interruptions, so that real-time updates are not permanently lost.

#### Acceptance Criteria

1. THE Socket_Manager SHALL maintain a single Socket.io connection instance per authenticated session; no new connection SHALL be created on component re-renders.
2. WHEN the Socket_Manager is initialised, THE App SHALL set `socket.auth = { token: accessToken }` using the current AccessToken from the Auth_Store.
3. WHEN the Socket_Manager receives a `connect_error` event with message `"unauthorized"`, THE App SHALL attempt to refresh the AccessToken and reconnect the socket with the new token.
4. IF the token refresh during socket reconnection fails, THEN THE App SHALL clear the Auth_Store and redirect the user to `/auth/login`.
5. THE Socket_Manager SHALL attempt automatic reconnection up to 5 times with a 1,000 millisecond delay between attempts before giving up.
6. WHEN `clearAuth()` is called on the Auth_Store, THE App SHALL disconnect and nullify the Socket_Manager instance.

---

### Requirement 12: Dashboard Overview

**User Story:** As a trader, I want a dashboard that summarises my platform activity, so that I can quickly assess the state of my strategies and recent backtests.

#### Acceptance Criteria

1. WHEN a user navigates to `/app/dashboard`, THE App SHALL display summary statistics including total strategy count and recent backtest activity.
2. THE DashboardPage SHALL display the 5 most recent backtest jobs by default, fetched via `GET /api/backtest` with `limit=5`.
3. THE DashboardPage SHALL provide quick-action buttons that navigate to strategy creation and backtest submission.

---

### Requirement 13: Server State Caching and Synchronisation

**User Story:** As a trader, I want the application to keep displayed data fresh without unnecessary network requests, so that the UI is responsive and accurate.

#### Acceptance Criteria

1. THE App SHALL use TanStack_Query with a `staleTime` of 30,000 milliseconds for strategy list and detail queries.
2. THE App SHALL use TanStack_Query with a `staleTime` of 10,000 milliseconds for backtest job queries.
3. WHILE any backtest job in the list has `status === "running"`, THE App SHALL use a `refetchInterval` of 5,000 milliseconds for the backtest list query.
4. THE App SHALL use TanStack_Query with a `staleTime` of 300,000 milliseconds for the market symbols query.
5. THE App SHALL use TanStack_Query with a `refetchInterval` of 10,000 milliseconds for the current price query of a selected symbol.

---

### Requirement 14: Form Validation

**User Story:** As a trader, I want all forms to validate my input before submission, so that I receive immediate feedback on errors without waiting for a server response.

#### Acceptance Criteria

1. THE App SHALL validate all forms using Zod schemas integrated with React Hook Form via `@hookform/resolvers/zod` before any API call is made.
2. WHEN a form field fails validation, THE App SHALL display the error message inline beneath the relevant field.
3. THE strategy form Zod_Schema SHALL enforce: `name` between 1 and 100 characters, `description` at most 500 characters, `symbol` non-empty, `interval` one of the valid CandleInterval values, `code` at most 50,000 characters, and `positionSizePct` in the range (0, 100].
4. THE backtest configuration Zod_Schema SHALL enforce: `symbol` non-empty, `interval` valid CandleInterval, `from` and `to` as ISO datetime strings with `from < to`, `initialCapital` positive, `commission` between 0 and 10, and `slippage` between 0 and 5.
5. THE login Zod_Schema SHALL enforce: `email` as a valid email address and `password` at least 8 characters.
6. THE registration Zod_Schema SHALL enforce all login schema rules plus: `password` containing at least one uppercase letter and one digit, and `confirmPassword` equal to `password`.

---

### Requirement 15: Error Handling and User Feedback

**User Story:** As a trader, I want the application to handle API errors gracefully and inform me of what went wrong, so that I can take corrective action.

#### Acceptance Criteria

1. WHEN an API request returns a `403` response, THE App SHALL display an inline alert with the message "Access denied".
2. WHEN an API request returns a `429` response, THE App SHALL display a toast notification containing the retry-after duration from the response body.
3. WHEN a backtest job has `status === "failed"`, THE BacktestDetailPage SHALL display an error alert with the failure message from `job.error`.
4. WHEN an LLM generation job fails, THE LLMGeneratorPage SHALL display the error message and a retry button that resets the job state and allows resubmission.
5. IF a network error occurs during any API request, THEN THE App SHALL display a user-facing error message and not leave the UI in a permanently loading state.
