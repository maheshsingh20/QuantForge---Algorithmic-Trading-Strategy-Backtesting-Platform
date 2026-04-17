# Implementation Plan: ATP Frontend

## Overview

Implement the ATP Frontend as a React 18 + Vite + TypeScript SPA. Tasks are ordered by dependency: foundation first (types, API layer, stores), then routing/layout, then feature pages, then integration wiring.

## Tasks

- [x] 1. Project foundation — types, utilities, and Zustand stores
  - [x] 1.1 Create `src/types/index.ts` with all shared TypeScript types
    - Define `CandleInterval`, `StrategyType`, `StrategyStatus`, `BacktestStatus`, `IndicatorType`
    - Define `User`, `AuthResponse`, `Strategy`, `BacktestJob`, `BacktestResult`, `BacktestConfig`, `EquityPoint`, `Trade`, `PerformanceMetrics`, `Candle`, `PaginatedResult`
    - Define Socket.io event payload types: `BacktestProgressEvent`, `BacktestCompletedEvent`, `BacktestFailedEvent`, `LLMCompletedEvent`, `LLMFailedEvent`
    - _Requirements: 4.1, 6.1, 8.1_

  - [x] 1.2 Create `src/lib/utils.ts` with `cn` helper and `src/lib/formatters.ts` with date/number formatters
    - `cn`: merge Tailwind classes via `clsx` + `tailwind-merge`
    - `formatters`: `formatDate(iso: string): string`, `formatCurrency(n: number): string`, `formatPct(n: number, decimals?: number): string`
    - _Requirements: 8.2, 8.7_

  - [x] 1.3 Create `src/store/auth.store.ts` (Zustand + persist middleware)
    - Fields: `accessToken`, `refreshToken`, `userId`, `isAuthenticated`
    - Actions: `setTokens`, `clearAuth`
    - Persist to `localStorage` under key `"atp-auth"`
    - `isAuthenticated` must always equal `accessToken !== null`
    - _Requirements: 1.7, 2.5_

  - [ ]* 1.4 Write property test for auth store consistency
    - **Property 1: Auth store consistency** — for any sequence of `setTokens`/`clearAuth` calls, `isAuthenticated === (accessToken !== null)`
    - **Validates: Requirements 1.7, 1.8, 2.5**

  - [x] 1.5 Create `src/store/ui.store.ts` (Zustand, no persistence)
    - Fields: `sidebarCollapsed`
    - Actions: `setSidebarCollapsed`, `toggleSidebar`
    - _Requirements: 3.5_

- [x] 2. API layer — Axios instance and API modules
  - [x] 2.1 Create `src/api/axios.ts` — configured Axios instance with request + response interceptors
    - Base URL from `VITE_API_URL` env var (default `http://localhost:3000`)
    - Request interceptor: attach `Authorization: Bearer <token>` from auth store
    - Response interceptor: on 401 + `!_retry` → call `POST /api/auth/refresh` → update store → retry; on failure → `clearAuth()` + redirect
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ]* 2.2 Write property test for authorization header on every authenticated request
    - **Property 8: Authorization header on every authenticated request** — for any non-null `accessToken` in the store, every outgoing request carries `Authorization: Bearer <accessToken>`
    - **Validates: Requirements 2.5**

  - [ ]* 2.3 Write property test for token refresh idempotency
    - **Property 2: Token refresh idempotency** — for any 401 response, exactly one refresh attempt is made; a second 401 on the retried request does not trigger another refresh
    - **Validates: Requirements 2.2, 2.4**

  - [x] 2.4 Create `src/api/auth.api.ts`, `src/api/strategy.api.ts`, `src/api/backtest.api.ts`, `src/api/llm.api.ts`, `src/api/market.api.ts`
    - Each module exports a typed object with functions wrapping the Axios instance
    - Export `StrategyQuery`, `BacktestQuery`, `CreateBacktestDto`, `HistoricalParams` interfaces
    - _Requirements: 1.1, 1.2, 4.1, 6.1, 9.1, 10.1_

  - [x] 2.5 Create `src/api/index.ts` barrel export
    - _Requirements: 4.1_

- [x] 3. Zod validation schemas
  - [x] 3.1 Create `src/lib/schemas.ts` with all form Zod schemas
    - `loginSchema`: email + password ≥ 8 chars
    - `registerSchema`: extends login + uppercase + digit + confirmPassword match
    - `strategyFormSchema`: name 1–100, description ≤ 500, symbol non-empty, interval enum, code ≤ 50 000, positionSizePct (0, 100], indicators/conditions arrays
    - `backtestConfigSchema`: symbol, interval, from/to ISO datetimes with `from < to` refinement, initialCapital > 0, commission 0–10, slippage 0–5
    - `llmPromptSchema`: prompt non-empty and not whitespace-only
    - _Requirements: 14.3, 14.4, 14.5, 14.6, 1.3, 1.4, 1.5, 6.4, 9.5_

  - [ ]* 3.2 Write property tests for form validation completeness
    - **Property 5: Form validation completeness** — for any input rejected by a Zod schema, the schema `.safeParse()` returns `success: false`; for any valid input, it returns `success: true`
    - Cover `strategyFormSchema` (`positionSizePct` boundaries), `backtestConfigSchema` (`from < to`), `registerSchema` (password rules), `llmPromptSchema` (whitespace rejection)
    - **Validates: Requirements 14.1, 1.3, 1.4, 1.5, 4.7, 5.4, 6.4, 9.5**

  - [ ]* 3.3 Write property test for whitespace prompt rejection
    - **Property 12: Whitespace prompt rejection** — for any string composed entirely of whitespace characters, `llmPromptSchema.safeParse()` returns `success: false`
    - **Validates: Requirements 9.5**

- [x] 4. Checkpoint — core foundation complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Routing and layout shell
  - [x] 5.1 Set up React Router v6 route tree in `src/main.tsx` / `src/App.tsx`
    - Public routes: `/auth/login`, `/auth/register`
    - Protected routes under `/app/*` wrapped in `RequireAuth`
    - Redirect `/` → `/app/dashboard`
    - Redirect authenticated users away from `/auth/*` → `/app/dashboard`
    - _Requirements: 3.1, 3.2, 3.4_

  - [x] 5.2 Create `src/components/layout/RequireAuth.tsx`
    - Read `accessToken` from auth store; if null redirect to `/auth/login` with `{ state: { from: location } }`
    - _Requirements: 1.8, 3.3_

  - [ ]* 5.3 Write property test for RequireAuth redirects
    - **Property 9: RequireAuth redirects for all unauthenticated app routes** — for any `/app/*` path with `accessToken === null`, `RequireAuth` redirects to `/auth/login` and preserves the path in `location.state`
    - **Validates: Requirements 1.8, 3.3**

  - [x] 5.4 Create `src/components/layout/Navbar.tsx` and `src/components/layout/Sidebar.tsx`
    - Navbar: logo, user menu (logout action), hamburger toggle
    - Sidebar: nav links to all `/app/*` routes, collapsible via `ui.store`
    - _Requirements: 3.5_

  - [x] 5.5 Create `src/components/layout/AppLayout.tsx`
    - Renders `Navbar` + `Sidebar` + `<Outlet />`
    - Passes `sidebarCollapsed` / `toggleSidebar` from `ui.store`
    - _Requirements: 3.5_

- [x] 6. Shared UI components
  - [x] 6.1 Add required shadcn/ui primitives to `src/components/ui/`
    - Button, Input, Label, Card, Badge, Alert, Toast/Toaster, Dialog, Select, Textarea, Table, Skeleton, Progress
    - _Requirements: 6.7, 8.3, 15.1, 15.2_

  - [x] 6.2 Create `src/components/ui/StatusBadge.tsx`
    - Maps `BacktestStatus` → colour: pending→yellow, running→blue, completed→green, failed→red, cancelled→grey
    - Must handle all 5 status values with no unstyled fallthrough
    - _Requirements: 6.7_

  - [ ]* 6.3 Write property test for StatusBadge exhaustiveness
    - **Property 6: Backtest status badge exhaustiveness** — for every value in `BacktestStatus` union, `StatusBadge` renders a non-empty badge with a distinct colour class
    - **Validates: Requirements 6.7**

  - [x] 6.4 Create `src/components/ui/ProgressBar.tsx`
    - Props: `value: number` (0–100), `label?: string`
    - Clamps value to [0, 100]; value must be monotonically non-decreasing in usage
    - _Requirements: 7.2_

- [x] 7. Auth pages and hooks
  - [x] 7.1 Create `src/hooks/useAuth.ts` — `useLoginMutation`, `useRegisterMutation`, `useLogoutMutation`
    - `useLoginMutation`: on success call `setTokens()` + navigate to `/app/dashboard`
    - `useRegisterMutation`: same
    - `useLogoutMutation`: optimistically `clearAuth()` on mutate, navigate to `/auth/login` on success
    - _Requirements: 1.1, 1.2, 1.6_

  - [x] 7.2 Create `src/pages/auth/LoginPage.tsx`
    - React Hook Form + `loginSchema` + `useLoginMutation`
    - Inline field-level error messages
    - _Requirements: 1.2, 1.3, 14.1, 14.2, 14.5_

  - [x] 7.3 Create `src/pages/auth/RegisterPage.tsx`
    - React Hook Form + `registerSchema` + `useRegisterMutation`
    - Inline field-level errors for email, password, confirmPassword
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 14.6_

- [x] 8. Socket.io connection manager
  - [x] 8.1 Create `src/hooks/useSocket.ts` — singleton Socket.io client
    - Connect with `{ auth: { token: accessToken }, transports: ["websocket"], reconnectionAttempts: 5, reconnectionDelay: 1000 }`
    - On `connect_error` with `"unauthorized"`: refresh token and reconnect
    - On `clearAuth()`: disconnect and nullify instance
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

  - [ ]* 8.2 Write property test for socket singleton invariant
    - **Property 11: Socket singleton invariant** — for any number of `useSocket()` calls within a session, the same instance is returned and the total active connection count never exceeds one
    - **Validates: Requirements 11.1**

- [x] 9. Strategy hooks and pages
  - [x] 9.1 Create `src/hooks/useStrategies.ts`
    - `useStrategies(query?)`: `staleTime: 30_000`, queryKey `["strategies", query]`
    - `useStrategy(id)`: `staleTime: 30_000`, queryKey `["strategy", id]`, `enabled: !!id`
    - `useCreateStrategy`, `useUpdateStrategy`, `useDeleteStrategy` with cache invalidation
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 13.1_

  - [x] 9.2 Create `src/pages/strategies/StrategiesPage.tsx`
    - Paginated list via `useStrategies`
    - `FilterBar` for symbol/status/search filtering (no page reload)
    - `StrategyCard` with edit/delete/run-backtest actions
    - `StatusBadge` for strategy status
    - _Requirements: 4.1, 4.4, 4.8, 4.9_

  - [x] 9.3 Create `src/components/ui/CodeEditor.tsx` — lazy-loaded Monaco wrapper
    - `React.lazy` + `Suspense` wrapping `@monaco-editor/react`
    - Props: `value`, `onChange`, `language` (default `"javascript"`), `height` (default `"400px"`), `readOnly`
    - _Requirements: 5.1, 5.2, 5.3, 5.5_

  - [x] 9.4 Create `src/pages/strategies/StrategyEditorPage.tsx`
    - Handles both `/app/strategies/new` and `/app/strategies/:id/edit`
    - React Hook Form + `strategyFormSchema` + `useCreateStrategy` / `useUpdateStrategy`
    - Embeds `CodeEditor`; updates `code` field on change
    - Pre-fills form when editing (via `useStrategy(id)`)
    - _Requirements: 4.2, 4.3, 4.6, 4.7, 5.1, 5.3, 5.4, 14.3_

  - [x] 9.5 Create `src/pages/strategies/StrategyDetailPage.tsx`
    - Fetches strategy via `useStrategy(id)`
    - Read-only `CodeEditor` (`readOnly: true`)
    - Embeds `RunBacktestForm` with `backtestConfigSchema`
    - On submit: `useCreateBacktest()` → navigate to `/app/backtests/:backtestId`
    - _Requirements: 4.5, 5.5, 6.1, 14.4_

- [x] 10. Checkpoint — strategy CRUD complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Backtest hooks and real-time progress
  - [x] 11.1 Create `src/hooks/useBacktests.ts`
    - `useBacktests(query?)`: `refetchInterval` 5 000 ms when any job is `"running"`, else `false`; `staleTime: 10_000`
    - `useBacktest(id)`, `useBacktestResult(id, enabled)`
    - `useCreateBacktest`: on success invalidate `["backtests"]`
    - `useCancelBacktest`: on success invalidate `["backtests"]` + `["backtest", id]`
    - _Requirements: 6.1, 6.2, 6.3, 6.6, 13.2, 13.3_

  - [x] 11.2 Create `src/hooks/useBacktestProgress.ts`
    - On mount with non-null `backtestId`: `socket.emit("join", "backtest:{id}")`
    - Listen to `progress`, `completed`, `failed` events; update local state
    - On `completed`: invalidate `["backtest", id]` + `["backtest", id, "result"]`
    - On unmount: `socket.emit("leave", ...)` + remove all listeners
    - Fallback polling at 3 000 ms if socket disconnects
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [ ]* 11.3 Write property test for socket listener cleanup
    - **Property 3: Socket listener cleanup** — after unmounting `useBacktestProgress`, the count of active listeners for `backtest:{id}:*` events equals zero
    - **Validates: Requirements 7.5**

  - [ ]* 11.4 Write property test for progress monotonicity
    - **Property 10: Progress monotonicity** — for any sequence of `backtest:{id}:progress` events, the `pct` values passed to `ProgressBar` are monotonically non-decreasing
    - **Validates: Requirements 7.7**

- [x] 12. Backtest pages and results display
  - [x] 12.1 Create `src/pages/backtests/BacktestsPage.tsx`
    - Paginated list via `useBacktests`
    - `StatusBadge` per job; cancel action via `useCancelBacktest`
    - _Requirements: 6.2, 6.3, 6.6, 6.7_

  - [x] 12.2 Create `src/lib/lttb.ts` — LTTB downsampling utility
    - `lttb(points: EquityPoint[], threshold: number): EquityPoint[]`
    - When `points.length <= threshold` return input unchanged
    - When `points.length > threshold` return ~`threshold` points
    - _Requirements: 8.5_

  - [ ]* 12.3 Write property test for equity curve display length invariant
    - **Property 4: Equity curve display length invariant** — for any `EquityPoint[]` with ≤ 5 000 points, `transformEquityCurveForChart` output length equals input length; for > 5 000 points, output length ≈ 500
    - **Validates: Requirements 8.2, 8.5**

  - [x] 12.4 Create `src/lib/transformers.ts` — `transformEquityCurveForChart`
    - Computes `returnPct = ((equity - initialCapital) / initialCapital) * 100` per point
    - Rounds equity and returnPct to 2 decimal places
    - Calls `lttb` when input length > 5 000
    - _Requirements: 8.2, 8.5_

  - [x] 12.5 Create `src/components/charts/EquityCurveChart.tsx`
    - Recharts `AreaChart` with custom tooltip showing date, equity, return%
    - Props: `data: EquityPoint[]`, `initialCapital: number`, `height?: number`
    - _Requirements: 8.2_

  - [x] 12.6 Create `src/components/backtest/MetricsTable.tsx`
    - Displays all `PerformanceMetrics` fields
    - `winRate` displayed as `(winningTrades / totalTrades) * 100` rounded to 1 decimal place
    - _Requirements: 8.3, 8.7_

  - [ ]* 12.7 Write property test for metrics display accuracy
    - **Property 7: Metrics display accuracy** — for any `BacktestResult` where `totalTrades > 0`, the displayed `winRate` equals `(winningTrades / totalTrades) * 100` rounded to 1 decimal place within ±0.1%
    - **Validates: Requirements 8.7**

  - [x] 12.8 Create `src/components/backtest/TradesList.tsx`
    - Sortable columns: `entryTime`, `side`, `entryPrice`, `exitPrice`, `pnl`, `pnlPct`
    - Virtual scrolling via `@tanstack/react-virtual` when trades > 100
    - Default page size 20
    - _Requirements: 8.4, 8.6_

  - [x] 12.9 Create `src/pages/backtests/BacktestDetailPage.tsx`
    - Shows `ProgressBar` while `status === "running"` (via `useBacktestProgress`)
    - Shows `EquityCurveChart` + `MetricsTable` + `TradesList` when `status === "completed"`
    - Shows error alert when `status === "failed"`
    - _Requirements: 7.2, 7.3, 7.4, 8.1, 15.3_

- [x] 13. Checkpoint — backtest flow complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. LLM Generator page and hook
  - [x] 14.1 Create `src/hooks/useLLMGeneration.ts`
    - State: `{ status, strategyId, error }`
    - On non-null `jobId`: set `status="pending"`, listen to `llm:{jobId}:completed` / `:failed`
    - On `completed`: invalidate `["strategies"]`, set `status="completed"` + `strategyId`
    - On `failed`: set `status="failed"` + `error`
    - On unmount / jobId change: remove listeners
    - _Requirements: 9.1, 9.2, 9.3_

  - [x] 14.2 Create `src/pages/llm/LLMGeneratorPage.tsx`
    - `LLMPromptForm` with `llmPromptSchema` validation (non-empty, non-whitespace)
    - Disable form while `status === "pending"`
    - On `completed`: navigate to `/app/strategies/:strategyId`
    - On `failed`: show error + retry button that resets `jobId`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 15.4_

- [x] 15. Market data page and hooks
  - [x] 15.1 Create `src/hooks/useMarket.ts`
    - `useSymbols()`: `staleTime: 300_000`, queryKey `["market", "symbols"]`
    - `usePrice(symbol)`: `refetchInterval: 10_000`, `enabled: !!symbol`
    - `useHistoricalData(params)`: `enabled: !!params`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 13.4, 13.5_

  - [x] 15.2 Create `src/pages/market/MarketDataPage.tsx`
    - `SymbolSearch` component backed by `useSymbols`
    - `PriceDisplay` showing live price (auto-refreshes every 10s)
    - Historical candle table/chart on symbol + date range selection
    - _Requirements: 10.1, 10.2, 10.3_

- [x] 16. Dashboard page
  - [x] 16.1 Create `src/pages/dashboard/DashboardPage.tsx`
    - `StatsCard` components for total strategy count and recent backtest activity
    - `RecentBacktestsList` fetching last 5 jobs via `useBacktests({ limit: 5 })`
    - Quick-action buttons navigating to `/app/strategies/new` and `/app/strategies`
    - _Requirements: 12.1, 12.2, 12.3_

- [x] 17. Error handling and global feedback
  - [x] 17.1 Add global error handling in Axios response interceptor for 403 and 429
    - 403: surface inline alert "Access denied" via TanStack Query error state
    - 429: display toast notification with retry-after from response body
    - Network errors: display user-facing message; clear loading state
    - _Requirements: 15.1, 15.2, 15.5_

  - [x] 17.2 Add `<Toaster />` to `AppLayout` and wire toast calls from mutation `onError` handlers
    - _Requirements: 15.2_

- [x] 18. Final checkpoint — wire everything together
  - [x] 18.1 Wire all page components into the router in `src/App.tsx`
    - Confirm all routes resolve to the correct page components
    - Confirm `RequireAuth` wraps all `/app/*` routes
    - Confirm auth redirect for already-authenticated users on `/auth/*`
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

  - [x] 18.2 Create `src/main.tsx` entry point
    - Mount `QueryClientProvider`, `BrowserRouter`, `App`
    - Configure `QueryClient` with default `staleTime` and `retry` settings
    - _Requirements: 13.1, 13.2_

  - [x] 18.3 Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property tests use `fast-check` and should be placed in `src/__tests__/properties/`
- Unit/integration tests use Vitest + React Testing Library + MSW
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at each major milestone
