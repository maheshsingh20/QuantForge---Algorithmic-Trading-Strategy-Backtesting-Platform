# Design Document: ATP Frontend

## Overview

The ATP Frontend is a React 18 single-page application that provides the complete user interface for the Algorithmic Trading Platform. It enables traders to authenticate, manage strategies (including a code editor and LLM generator), submit and monitor backtests with real-time progress, and inspect detailed performance results including equity curves and trade lists. The frontend communicates with the existing Express/TypeScript backend via REST (Axios) and WebSockets (Socket.io-client), with TanStack Query managing server state and Zustand managing client-side auth and UI state.

The application is built with Vite + TypeScript, styled with Tailwind CSS v3 and shadcn/ui components, and uses React Router v6 for client-side routing. Real-time backtest progress and LLM generation status are delivered via Socket.io events. All forms use React Hook Form with Zod validation schemas that mirror the backend's validation rules.

## Architecture

```mermaid
graph TD
    subgraph Browser
        Router[React Router v6]
        Pages[Page Components]
        SharedComp[Shared Components]
        Hooks[Custom Hooks]
        TQ[TanStack Query Cache]
        Zustand[Zustand Stores]
        SocketMgr[Socket.io Manager]
    end

    subgraph API Layer
        AxiosInst[Axios Instance + Interceptors]
        AuthAPI[auth.api]
        StratAPI[strategy.api]
        BacktestAPI[backtest.api]
        LLMAPI[llm.api]
        MarketAPI[market.api]
    end

    subgraph Backend
        REST[Express REST API]
        WS[Socket.io Server]
    end

    Router --> Pages
    Pages --> Hooks
    Pages --> SharedComp
    Hooks --> TQ
    Hooks --> Zustand
    Hooks --> SocketMgr
    TQ --> AxiosInst
    AxiosInst --> AuthAPI
    AxiosInst --> StratAPI
    AxiosInst --> BacktestAPI
    AxiosInst --> LLMAPI
    AxiosInst --> MarketAPI
    AuthAPI --> REST
    StratAPI --> REST
    BacktestAPI --> REST
    LLMAPI --> REST
    MarketAPI --> REST
    SocketMgr --> WS
```

## Routing Architecture

```mermaid
graph TD
    Root["/  RootLayout"]
    Auth["/auth  AuthLayout"]
    App["/app  AppLayout - protected"]

    Root --> Auth
    Root --> App

    Auth --> Login["/auth/login  LoginPage"]
    Auth --> Register["/auth/register  RegisterPage"]

    App --> Dashboard["/app/dashboard  DashboardPage"]
    App --> Strategies["/app/strategies  StrategiesPage"]
    App --> StratDetail["/app/strategies/:id  StrategyDetailPage"]
    App --> StratNew["/app/strategies/new  StrategyEditorPage"]
    App --> StratEdit["/app/strategies/:id/edit  StrategyEditorPage"]
    App --> Backtests["/app/backtests  BacktestsPage"]
    App --> BacktestDetail["/app/backtests/:id  BacktestDetailPage"]
    App --> LLMGen["/app/llm-generator  LLMGeneratorPage"]
    App --> Market["/app/market  MarketDataPage"]
```

`AppLayout` wraps all authenticated routes. It renders `Navbar` + `Sidebar` + `<Outlet />`. A `RequireAuth` guard component checks the Zustand auth store; if no access token is present it redirects to `/auth/login` with the intended path in `location.state`.

## Sequence Diagrams

### Token Refresh Interceptor Flow

```mermaid
sequenceDiagram
    participant Comp as React Component
    participant TQ as TanStack Query
    participant Axios as Axios Instance
    participant Interceptor as Response Interceptor
    participant AuthAPI as auth.api
    participant Backend as Express API

    Comp->>TQ: useQuery / useMutation
    TQ->>Axios: HTTP request (expired access token)
    Axios->>Backend: GET /api/strategies
    Backend-->>Axios: 401 Unauthorized
    Axios->>Interceptor: onRejected(error)
    Interceptor->>Interceptor: check error.response.status === 401
    Interceptor->>Interceptor: check !originalRequest._retry
    Interceptor->>AuthAPI: refreshToken(storedRefreshToken)
    AuthAPI->>Backend: POST /api/auth/refresh
    Backend-->>AuthAPI: { accessToken, refreshToken }
    AuthAPI->>Interceptor: new tokens
    Interceptor->>Interceptor: update Zustand auth store
    Interceptor->>Axios: retry originalRequest with new token
    Axios->>Backend: GET /api/strategies (new token)
    Backend-->>Axios: 200 OK
    Axios-->>TQ: response data
    TQ-->>Comp: updated data
```

### Backtest Submission + Real-Time Progress

```mermaid
sequenceDiagram
    participant User as User
    participant Page as BacktestDetailPage
    participant Hook as useBacktestProgress
    participant TQ as TanStack Query
    participant Socket as Socket.io Client
    participant API as Axios
    participant Backend as Express + Socket.io

    User->>Page: clicks "Run Backtest"
    Page->>TQ: mutate createBacktest(config)
    TQ->>API: POST /api/backtest
    API->>Backend: POST /api/backtest
    Backend-->>API: 202 { backtestId }
    API-->>TQ: backtestId
    TQ-->>Page: onSuccess(backtestId)
    Page->>Hook: useBacktestProgress(backtestId)
    Hook->>Socket: socket.emit("join", "backtest:{backtestId}")
    loop Every 100 candles
        Backend-->>Socket: backtest:{id}:progress { pct, equity }
        Socket-->>Hook: onProgress callback
        Hook->>Hook: update local progress state
        Hook-->>Page: { progress, liveEquity }
        Page->>Page: re-render progress bar + live equity
    end
    Backend-->>Socket: backtest:{id}:completed { metrics }
    Socket-->>Hook: onCompleted callback
    Hook->>TQ: invalidateQueries(["backtest", backtestId])
    TQ->>API: GET /api/backtest/:id/result
    API-->>TQ: BacktestResult
    TQ-->>Page: full result data
    Page->>Page: render equity chart + metrics table
```

### LLM Strategy Generation Flow

```mermaid
sequenceDiagram
    participant User as User
    participant Page as LLMGeneratorPage
    participant Hook as useLLMGeneration
    participant TQ as TanStack Query
    participant Socket as Socket.io Client
    participant API as Axios
    participant Backend as Express + Socket.io

    User->>Page: submits natural language prompt
    Page->>TQ: mutate generateStrategy(prompt)
    TQ->>API: POST /api/llm/generate
    API->>Backend: POST /api/llm/generate
    Backend-->>API: 202 { jobId }
    API-->>TQ: jobId
    TQ-->>Page: onSuccess(jobId)
    Page->>Hook: useLLMGeneration(jobId)
    Hook->>Socket: listen on llm:{jobId}:completed / :failed
    Backend-->>Socket: llm:{jobId}:completed { strategyId }
    Socket-->>Hook: onCompleted
    Hook->>TQ: invalidateQueries(["strategies"])
    Hook-->>Page: { status: "completed", strategyId }
    Page->>Page: show success + link to strategy
```

## Components and Interfaces

### Layout Components

**Purpose**: Provide the persistent shell (navbar, sidebar, protected route wrapper) for all authenticated pages.

```typescript
// AppLayout: authenticated shell
interface AppLayoutProps {} // no props, uses <Outlet />

// Navbar: top bar with user menu and notifications
interface NavbarProps {
  onMenuToggle: () => void
}

// Sidebar: left nav with route links
interface SidebarProps {
  collapsed: boolean
  onCollapse: (v: boolean) => void
}

// RequireAuth: route guard
interface RequireAuthProps {
  children: React.ReactNode
}
// Redirects to /auth/login if useAuthStore().accessToken is null
```

### Auth Pages

**Purpose**: Login and registration forms with Zod-validated React Hook Form.

```typescript
// LoginPage: /auth/login
// No props. Uses useLoginMutation(), redirects to /app/dashboard on success.

// RegisterPage: /auth/register
// No props. Uses useRegisterMutation(), redirects to /app/dashboard on success.

// Shared form schema
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
})
```

### Dashboard Page

**Purpose**: Overview of platform activity — recent backtests, strategy count, quick-action buttons.

```typescript
// DashboardPage: /app/dashboard
// Composes: StatsCard[], RecentBacktestsList, QuickActions

interface StatsCardProps {
  label: string
  value: string | number
  trend?: { value: number; direction: "up" | "down" }
  icon: LucideIcon
}

interface RecentBacktestsListProps {
  limit?: number  // default 5
}
// Uses useBacktests({ limit }) query
```

### Strategies Page

**Purpose**: Paginated list of user strategies with create/edit/delete actions.

```typescript
// StrategiesPage: /app/strategies
// Composes: StrategyCard[], CreateStrategyButton, FilterBar

interface StrategyCardProps {
  strategy: Strategy
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onRunBacktest: (id: string) => void
}

interface FilterBarProps {
  value: StrategyFilters
  onChange: (filters: StrategyFilters) => void
}

interface StrategyFilters {
  symbol?: string
  status?: StrategyStatus
  search?: string
}
```

### Strategy Editor Page

**Purpose**: Create or edit a strategy. Contains a Monaco-style code editor (via a `<CodeEditor>` wrapper) and a structured definition form.

```typescript
// StrategyEditorPage: /app/strategies/new and /app/strategies/:id/edit
// Reads :id from params; if present, fetches strategy and pre-fills form.

interface CodeEditorProps {
  value: string
  onChange: (code: string) => void
  language?: "javascript" | "typescript"  // default "javascript"
  height?: string  // default "400px"
  readOnly?: boolean
}
// Wraps @monaco-editor/react (or a textarea fallback)

const strategyFormSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  symbol: z.string().min(1),
  interval: z.enum(["1m", "5m", "15m", "1h", "4h", "1d"]),
  type: z.enum(["code", "llm-generated", "hybrid"]),
  code: z.string().max(50000).optional(),
  status: z.enum(["draft", "active", "archived"]),
  tags: z.array(z.string()).optional(),
  definition: z.object({
    indicators: z.array(z.object({
      type: z.enum(["RSI", "SMA", "EMA", "BOLLINGER"]),
      params: z.record(z.number()),
      outputKey: z.string(),
    })),
    entryConditions: z.array(z.object({
      field: z.string(), operator: z.string(), value: z.number(),
    })),
    exitConditions: z.array(z.object({
      field: z.string(), operator: z.string(), value: z.number(),
    })),
    riskManagement: z.object({
      positionSizePct: z.number().gt(0).lte(100),
      stopLossPct: z.number().gt(0).nullable(),
      takeProfitPct: z.number().gt(0).nullable(),
      maxOpenPositions: z.number().int().min(1),
    }),
  }).nullable().optional(),
})
```

### Strategy Detail Page

**Purpose**: Read-only view of a strategy with a "Run Backtest" panel.

```typescript
// StrategyDetailPage: /app/strategies/:id

interface RunBacktestFormProps {
  strategyId: string
  defaultSymbol: string
  defaultInterval: CandleInterval
  onSubmit: (config: BacktestConfig) => void
  isLoading: boolean
}

const backtestConfigSchema = z.object({
  symbol: z.string().min(1),
  interval: z.enum(["1m", "5m", "15m", "1h", "4h", "1d"]),
  from: z.string().datetime(),
  to: z.string().datetime(),
  initialCapital: z.number().positive(),
  commission: z.number().min(0).max(10),
  slippage: z.number().min(0).max(5),
}).refine(d => new Date(d.from) < new Date(d.to), {
  message: "Start date must be before end date",
  path: ["to"],
})
```

### Backtests Page

**Purpose**: Paginated list of all backtest jobs with status badges and links to detail.

```typescript
// BacktestsPage: /app/backtests

interface BacktestRowProps {
  job: BacktestJob
  onCancel: (id: string) => void
}

interface StatusBadgeProps {
  status: BacktestStatus
  // Maps: pending→yellow, running→blue, completed→green, failed→red, cancelled→gray
}
```

### Backtest Detail Page

**Purpose**: Real-time progress bar during execution; equity curve chart, metrics table, and trades list after completion.

```typescript
// BacktestDetailPage: /app/backtests/:id

interface ProgressBarProps {
  value: number  // 0-100
  label?: string
}

interface EquityCurveChartProps {
  data: EquityPoint[]
  initialCapital: number
  height?: number  // default 300
}
// Uses Recharts AreaChart with custom tooltip showing date + equity + return%

interface MetricsTableProps {
  metrics: PerformanceMetrics
}
// Renders: totalReturn, annualizedReturn, sharpeRatio, maxDrawdown,
//          winRate, profitFactor, totalTrades, avgWin, avgLoss

interface TradesListProps {
  trades: Trade[]
  pageSize?: number  // default 20
}
// Sortable columns: entryTime, side, entryPrice, exitPrice, pnl, pnlPct
```

### LLM Generator Page

**Purpose**: Natural language prompt input → real-time generation status → link to generated strategy.

```typescript
// LLMGeneratorPage: /app/llm-generator

interface LLMPromptFormProps {
  onSubmit: (prompt: string) => void
  isLoading: boolean
}

interface GenerationStatusProps {
  jobId: string | null
  status: "idle" | "pending" | "completed" | "failed"
  strategyId?: string
  error?: string
}
```

### Market Data Page

**Purpose**: Symbol search, price display, and historical candle preview.

```typescript
// MarketDataPage: /app/market

interface SymbolSearchProps {
  onSelect: (symbol: string) => void
}

interface PriceDisplayProps {
  symbol: string
  price: number | null
  isLoading: boolean
}
```

## Data Models (TypeScript Types)

These mirror the backend types exactly, using string IDs (MongoDB ObjectId serialized as string in JSON responses).

```typescript
// src/types/index.ts

export type CandleInterval = "1m" | "5m" | "15m" | "1h" | "4h" | "1d"
export type StrategyType = "code" | "llm-generated" | "hybrid"
export type StrategyStatus = "draft" | "active" | "archived"
export type BacktestStatus = "pending" | "running" | "completed" | "failed" | "cancelled"
export type IndicatorType = "RSI" | "SMA" | "EMA" | "BOLLINGER"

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

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// Socket.io event payloads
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
```

## Zustand Store Shapes

```typescript
// src/store/auth.store.ts
interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  userId: string | null
  isAuthenticated: boolean

  setTokens: (tokens: { accessToken: string; refreshToken: string; userId: string }) => void
  clearAuth: () => void
}

// Persisted to localStorage via zustand/middleware persist
// Key: "atp-auth"

// src/store/ui.store.ts
interface UIState {
  sidebarCollapsed: boolean
  setSidebarCollapsed: (v: boolean) => void
  toggleSidebar: () => void
}
```

## API Client Functions

### Axios Instance

```typescript
// src/api/axios.ts

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000",
  headers: { "Content-Type": "application/json" },
  timeout: 30_000,
})

// Request interceptor: attach Authorization header
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Response interceptor: handle 401 → token refresh → retry
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean }
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const { refreshToken } = useAuthStore.getState()
      if (!refreshToken) {
        useAuthStore.getState().clearAuth()
        window.location.href = "/auth/login"
        return Promise.reject(error)
      }
      try {
        const { data } = await axios.post<AuthResponse>(
          `${api.defaults.baseURL}/api/auth/refresh`,
          { refreshToken }
        )
        useAuthStore.getState().setTokens(data)
        original.headers!.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch {
        useAuthStore.getState().clearAuth()
        window.location.href = "/auth/login"
        return Promise.reject(error)
      }
    }
    return Promise.reject(error)
  }
)
```

**Preconditions**:
- `VITE_API_URL` is set in `.env` or defaults to `http://localhost:3000`
- `useAuthStore` is initialized before any API call

**Postconditions**:
- Every outgoing request carries `Authorization: Bearer <token>` if authenticated
- On 401: exactly one refresh attempt is made; on failure, auth is cleared and user is redirected
- `_retry` flag prevents infinite refresh loops

### Auth API

```typescript
// src/api/auth.api.ts

export const authApi = {
  register: (dto: { email: string; password: string }) =>
    api.post<AuthResponse>("/api/auth/register", dto).then(r => r.data),

  login: (dto: { email: string; password: string }) =>
    api.post<AuthResponse>("/api/auth/login", dto).then(r => r.data),

  refresh: (refreshToken: string) =>
    api.post<AuthResponse>("/api/auth/refresh", { refreshToken }).then(r => r.data),

  logout: () =>
    api.post<void>("/api/auth/logout").then(r => r.data),
}
```

### Strategy API

```typescript
// src/api/strategy.api.ts

export interface StrategyQuery {
  page?: number
  limit?: number
  symbol?: string
  status?: StrategyStatus
}

export const strategyApi = {
  list: (query?: StrategyQuery) =>
    api.get<PaginatedResult<Strategy>>("/api/strategies", { params: query }).then(r => r.data),

  get: (id: string) =>
    api.get<Strategy>(`/api/strategies/${id}`).then(r => r.data),

  create: (dto: Omit<Strategy, "_id" | "userId" | "createdAt" | "updatedAt">) =>
    api.post<Strategy>("/api/strategies", dto).then(r => r.data),

  update: (id: string, dto: Partial<Omit<Strategy, "_id" | "userId" | "createdAt" | "updatedAt">>) =>
    api.patch<Strategy>(`/api/strategies/${id}`, dto).then(r => r.data),

  delete: (id: string) =>
    api.delete<void>(`/api/strategies/${id}`).then(r => r.data),
}
```

### Backtest API

```typescript
// src/api/backtest.api.ts

export interface CreateBacktestDto {
  strategyId: string
  config: BacktestConfig
}

export interface BacktestQuery {
  page?: number
  limit?: number
  status?: BacktestStatus
}

export const backtestApi = {
  create: (dto: CreateBacktestDto) =>
    api.post<{ backtestId: string }>("/api/backtest", dto).then(r => r.data),

  list: (query?: BacktestQuery) =>
    api.get<PaginatedResult<BacktestJob>>("/api/backtest", { params: query }).then(r => r.data),

  get: (id: string) =>
    api.get<BacktestJob>(`/api/backtest/${id}`).then(r => r.data),

  getResult: (id: string) =>
    api.get<BacktestResult>(`/api/backtest/${id}/result`).then(r => r.data),

  cancel: (id: string) =>
    api.delete<void>(`/api/backtest/${id}`).then(r => r.data),
}
```

### LLM API

```typescript
// src/api/llm.api.ts

export const llmApi = {
  generate: (dto: { prompt: string }) =>
    api.post<{ jobId: string }>("/api/llm/generate", dto).then(r => r.data),
}
```

### Market API

```typescript
// src/api/market.api.ts

export interface HistoricalParams {
  symbol: string
  interval: CandleInterval
  from: string
  to: string
}

export const marketApi = {
  getSymbols: () =>
    api.get<string[]>("/api/market/symbols").then(r => r.data),

  getPrice: (symbol: string) =>
    api.get<{ symbol: string; price: number }>(`/api/market/price/${symbol}`).then(r => r.data),

  getHistorical: (params: HistoricalParams) =>
    api.get<Candle[]>("/api/market/historical", { params }).then(r => r.data),
}
```

## Custom Hook Signatures

### Auth Hooks

```typescript
// src/hooks/useAuth.ts

// Mutation: POST /api/auth/login
function useLoginMutation(): UseMutationResult<AuthResponse, AxiosError, LoginFormValues>
// onSuccess: calls setTokens(), navigate("/app/dashboard")

// Mutation: POST /api/auth/register
function useRegisterMutation(): UseMutationResult<AuthResponse, AxiosError, RegisterFormValues>
// onSuccess: calls setTokens(), navigate("/app/dashboard")

// Mutation: POST /api/auth/logout
function useLogoutMutation(): UseMutationResult<void, AxiosError, void>
// onSuccess: calls clearAuth(), navigate("/auth/login")
// onMutate: optimistically clears auth store
```

### Strategy Hooks

```typescript
// src/hooks/useStrategies.ts

// Query: GET /api/strategies
function useStrategies(query?: StrategyQuery): UseQueryResult<PaginatedResult<Strategy>>
// queryKey: ["strategies", query]
// staleTime: 30_000ms

// Query: GET /api/strategies/:id
function useStrategy(id: string): UseQueryResult<Strategy>
// queryKey: ["strategy", id]
// enabled: !!id

// Mutation: POST /api/strategies
function useCreateStrategy(): UseMutationResult<Strategy, AxiosError, CreateStrategyInput>
// onSuccess: invalidateQueries(["strategies"])

// Mutation: PATCH /api/strategies/:id
function useUpdateStrategy(id: string): UseMutationResult<Strategy, AxiosError, UpdateStrategyInput>
// onSuccess: invalidateQueries(["strategies"]), invalidateQueries(["strategy", id])

// Mutation: DELETE /api/strategies/:id
function useDeleteStrategy(): UseMutationResult<void, AxiosError, string>
// onSuccess: invalidateQueries(["strategies"])
```

### Backtest Hooks

```typescript
// src/hooks/useBacktests.ts

// Query: GET /api/backtest
function useBacktests(query?: BacktestQuery): UseQueryResult<PaginatedResult<BacktestJob>>
// queryKey: ["backtests", query]
// refetchInterval: (data) => data?.data.some(j => j.status === "running") ? 5000 : false

// Query: GET /api/backtest/:id
function useBacktest(id: string): UseQueryResult<BacktestJob>
// queryKey: ["backtest", id]
// enabled: !!id

// Query: GET /api/backtest/:id/result
function useBacktestResult(id: string, enabled: boolean): UseQueryResult<BacktestResult>
// queryKey: ["backtest", id, "result"]
// enabled: enabled && !!id

// Mutation: POST /api/backtest
function useCreateBacktest(): UseMutationResult<{ backtestId: string }, AxiosError, CreateBacktestDto>
// onSuccess: invalidateQueries(["backtests"])

// Mutation: DELETE /api/backtest/:id
function useCancelBacktest(): UseMutationResult<void, AxiosError, string>
// onSuccess: invalidateQueries(["backtests"]), invalidateQueries(["backtest", id])
```

### Socket.io Hooks

```typescript
// src/hooks/useSocket.ts

// Returns the singleton Socket.io client instance.
// Connects on first call, disconnects when all consumers unmount.
function useSocket(): Socket

// Preconditions: user is authenticated (accessToken present in auth store)
// Postconditions: socket.auth = { token: accessToken }; socket is connected

// src/hooks/useBacktestProgress.ts

interface BacktestProgressState {
  progress: number          // 0-100, from socket events
  liveEquity: number | null // latest equity from socket events
  isComplete: boolean
  isFailed: boolean
  error: string | null
}

function useBacktestProgress(backtestId: string | null): BacktestProgressState
// Algorithm:
//   1. Get socket from useSocket()
//   2. On mount (backtestId truthy): socket.emit("join", `backtest:${backtestId}`)
//   3. socket.on(`backtest:${backtestId}:progress`, handler) → update progress + liveEquity
//   4. socket.on(`backtest:${backtestId}:completed`, handler) → set isComplete=true, invalidate query
//   5. socket.on(`backtest:${backtestId}:failed`, handler) → set isFailed=true, error
//   6. On unmount: socket.emit("leave", `backtest:${backtestId}`), remove listeners

// src/hooks/useLLMGeneration.ts

interface LLMGenerationState {
  status: "idle" | "pending" | "completed" | "failed"
  strategyId: string | null
  error: string | null
}

function useLLMGeneration(jobId: string | null): LLMGenerationState
// Algorithm:
//   1. Get socket from useSocket()
//   2. When jobId changes to non-null: set status="pending"
//   3. socket.on(`llm:${jobId}:completed`, handler) → set status="completed", strategyId
//   4. socket.on(`llm:${jobId}:failed`, handler) → set status="failed", error
//   5. On unmount or jobId change: remove listeners
```

### Market Hooks

```typescript
// src/hooks/useMarket.ts

function useSymbols(): UseQueryResult<string[]>
// queryKey: ["market", "symbols"]
// staleTime: 5 * 60 * 1000 (5 minutes)

function usePrice(symbol: string | null): UseQueryResult<{ symbol: string; price: number }>
// queryKey: ["market", "price", symbol]
// enabled: !!symbol
// refetchInterval: 10_000 (10 seconds for live price)

function useHistoricalData(params: HistoricalParams | null): UseQueryResult<Candle[]>
// queryKey: ["market", "historical", params]
// enabled: !!params
```

## Algorithmic Pseudocode

### Token Refresh Interceptor

```pascal
ALGORITHM responseInterceptor(error: AxiosError): Promise<AxiosResponse>

PRECONDITIONS:
  - error.response exists
  - useAuthStore is accessible from module scope

BEGIN
  IF error.response.status != 401 THEN
    RETURN Promise.reject(error)
  END IF

  original ← error.config
  IF original._retry = true THEN
    // Already retried once — avoid infinite loop
    clearAuth()
    redirect("/auth/login")
    RETURN Promise.reject(error)
  END IF

  original._retry ← true
  refreshToken ← useAuthStore.getState().refreshToken

  IF refreshToken IS NULL THEN
    clearAuth()
    redirect("/auth/login")
    RETURN Promise.reject(error)
  END IF

  TRY
    response ← await axios.post("/api/auth/refresh", { refreshToken })
    newTokens ← response.data  // { accessToken, refreshToken, userId }
    useAuthStore.getState().setTokens(newTokens)
    original.headers.Authorization ← "Bearer " + newTokens.accessToken
    RETURN await api(original)  // retry original request
  CATCH refreshError
    clearAuth()
    redirect("/auth/login")
    RETURN Promise.reject(refreshError)
  END TRY
END
```

**Postconditions**:
- If refresh succeeds: original request is retried with new token; caller receives original response
- If refresh fails: auth store is cleared; user is redirected to login
- `_retry` flag ensures at most one refresh attempt per failed request

**Loop Invariants**: N/A (no loops)

### Socket.io Connection Manager

```pascal
ALGORITHM getOrCreateSocket(): Socket

PRECONDITIONS:
  - accessToken is available in auth store

BEGIN
  IF socketInstance IS NOT NULL AND socketInstance.connected THEN
    RETURN socketInstance
  END IF

  token ← useAuthStore.getState().accessToken
  socketInstance ← io(VITE_API_URL, {
    auth: { token },
    transports: ["websocket"],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  })

  socketInstance.on("connect_error", (err) => {
    IF err.message = "unauthorized" THEN
      // Token expired during socket lifetime — attempt refresh
      refreshTokenAndReconnect()
    END IF
  })

  RETURN socketInstance
END

ALGORITHM refreshTokenAndReconnect(): void
BEGIN
  TRY
    newTokens ← await authApi.refresh(useAuthStore.getState().refreshToken)
    useAuthStore.getState().setTokens(newTokens)
    socketInstance.auth ← { token: newTokens.accessToken }
    socketInstance.connect()
  CATCH
    clearAuth()
    redirect("/auth/login")
  END TRY
END
```

**Postconditions**:
- Exactly one socket instance exists per authenticated session
- Socket carries valid JWT in `auth.token` at all times
- On auth failure: user is redirected to login

### Backtest Progress Subscription

```pascal
ALGORITHM subscribeToBacktestProgress(
  backtestId: string,
  onProgress: (pct: number, equity: number) => void,
  onComplete: (result: BacktestResult) => void,
  onFail: (error: string) => void
): () => void  // returns cleanup function

PRECONDITIONS:
  - backtestId is non-empty string
  - socket is connected

BEGIN
  socket ← getOrCreateSocket()
  progressEvent ← "backtest:" + backtestId + ":progress"
  completedEvent ← "backtest:" + backtestId + ":completed"
  failedEvent ← "backtest:" + backtestId + ":failed"

  socket.emit("join", "backtest:" + backtestId)

  progressHandler ← ({ pct, equity }) => onProgress(pct, equity)
  completedHandler ← (result) => onComplete(result)
  failedHandler ← ({ error }) => onFail(error)

  socket.on(progressEvent, progressHandler)
  socket.on(completedEvent, completedHandler)
  socket.on(failedEvent, failedHandler)

  // Return cleanup function for useEffect
  RETURN () => {
    socket.emit("leave", "backtest:" + backtestId)
    socket.off(progressEvent, progressHandler)
    socket.off(completedEvent, completedHandler)
    socket.off(failedEvent, failedHandler)
  }
END
```

**Postconditions**:
- All three event listeners are registered before any events can arrive
- Cleanup function removes all listeners and leaves the room
- No memory leaks: cleanup is called on component unmount

### Equity Curve Chart Data Transformation

```pascal
ALGORITHM transformEquityCurveForChart(
  points: EquityPoint[],
  initialCapital: number
): ChartDataPoint[]

PRECONDITIONS:
  - points.length >= 1
  - initialCapital > 0

BEGIN
  result ← []

  FOR each point IN points DO
    returnPct ← ((point.equity - initialCapital) / initialCapital) * 100
    result.push({
      date: formatDate(point.time),       // "MMM dd, yyyy"
      equity: round(point.equity, 2),
      returnPct: round(returnPct, 2),
    })
  END FOR

  RETURN result
END
```

**Postconditions**:
- `result.length === points.length`
- All `returnPct` values are relative to `initialCapital`
- Dates are formatted consistently for Recharts XAxis tick rendering

## Key Functions with Formal Specifications

### `useBacktestProgress(backtestId: string | null): BacktestProgressState`

**Preconditions**:
- `backtestId` is either null (hook is idle) or a valid MongoDB ObjectId string
- Socket.io client is connected and authenticated

**Postconditions**:
- When `backtestId` is null: returns `{ progress: 0, liveEquity: null, isComplete: false, isFailed: false, error: null }`
- When `backtestId` is set: subscribes to three socket events for that backtest
- `progress` is monotonically non-decreasing (0 → 100) during a run
- On component unmount: all socket listeners are removed and room is left
- `isComplete` and `isFailed` are mutually exclusive

### `useSocket(): Socket`

**Preconditions**:
- `useAuthStore().accessToken` is non-null (user is authenticated)
- `VITE_API_URL` environment variable is set

**Postconditions**:
- Returns the same singleton socket instance across all callers in the same session
- Socket `auth.token` always reflects the current access token
- On `connect_error` with "unauthorized": triggers token refresh and reconnect
- Socket is disconnected and nullified when `clearAuth()` is called

### `transformEquityCurveForChart(points, initialCapital): ChartDataPoint[]`

**Preconditions**:
- `points` is a non-empty array of `EquityPoint`
- `initialCapital > 0`
- `points` are sorted ascending by `time`

**Postconditions**:
- Returns array of same length as `points`
- Each `returnPct` is computed as `((equity - initialCapital) / initialCapital) * 100`
- All numeric values are rounded to 2 decimal places
- No mutations to input `points` array

### `useCreateBacktest(): UseMutationResult`

**Preconditions**:
- User is authenticated
- `dto.strategyId` references a strategy owned by the current user
- `dto.config.from < dto.config.to` (enforced by Zod schema before mutation fires)
- `dto.config.initialCapital > 0`

**Postconditions**:
- On success: `["backtests"]` query cache is invalidated
- On success: returns `{ backtestId }` which is used to navigate to `/app/backtests/:id`
- On 403: error is surfaced to the form as "You don't own this strategy"
- On 429: error is surfaced as "Too many concurrent backtests, please wait"

## Example Usage

### Running a Backtest from StrategyDetailPage

```typescript
// StrategyDetailPage.tsx (simplified)
function StrategyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: strategy } = useStrategy(id!)
  const createBacktest = useCreateBacktest()

  const form = useForm<BacktestConfigFormValues>({
    resolver: zodResolver(backtestConfigSchema),
    defaultValues: {
      symbol: strategy?.symbol ?? "BTCUSDT",
      interval: strategy?.interval ?? "1h",
      initialCapital: 10000,
      commission: 0.1,
      slippage: 0.05,
    },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    const { backtestId } = await createBacktest.mutateAsync({
      strategyId: id!,
      config: values,
    })
    navigate(`/app/backtests/${backtestId}`)
  })

  return <RunBacktestForm onSubmit={onSubmit} isLoading={createBacktest.isPending} />
}
```

### Consuming Real-Time Progress in BacktestDetailPage

```typescript
// BacktestDetailPage.tsx (simplified)
function BacktestDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: job } = useBacktest(id!)
  const { data: result } = useBacktestResult(id!, job?.status === "completed")
  const { progress, liveEquity, isComplete, isFailed, error } = useBacktestProgress(
    job?.status === "running" ? id! : null
  )

  return (
    <div>
      {job?.status === "running" && (
        <ProgressBar value={progress} label={`${progress.toFixed(1)}%`} />
      )}
      {isComplete && result && (
        <>
          <EquityCurveChart data={result.equityCurve} initialCapital={job!.config.initialCapital} />
          <MetricsTable metrics={result} />
          <TradesList trades={result.trades} />
        </>
      )}
      {isFailed && <ErrorAlert message={error ?? job?.error ?? "Backtest failed"} />}
    </div>
  )
}
```

### LLM Generator with Socket.io Status

```typescript
// LLMGeneratorPage.tsx (simplified)
function LLMGeneratorPage() {
  const [jobId, setJobId] = useState<string | null>(null)
  const navigate = useNavigate()
  const generateMutation = useMutation({
    mutationFn: (prompt: string) => llmApi.generate({ prompt }),
    onSuccess: ({ jobId }) => setJobId(jobId),
  })
  const { status, strategyId, error } = useLLMGeneration(jobId)

  useEffect(() => {
    if (status === "completed" && strategyId) {
      navigate(`/app/strategies/${strategyId}`)
    }
  }, [status, strategyId])

  return (
    <div>
      <LLMPromptForm
        onSubmit={(prompt) => generateMutation.mutate(prompt)}
        isLoading={generateMutation.isPending || status === "pending"}
      />
      <GenerationStatus jobId={jobId} status={status} strategyId={strategyId} error={error} />
    </div>
  )
}
```

## Error Handling

### Scenario 1: API 401 on Protected Route

**Condition**: Access token is expired; refresh token is also expired or missing.
**Response**: Interceptor clears auth store, redirects to `/auth/login` with `{ state: { from: location } }`.
**Recovery**: User logs in again; `RequireAuth` redirects back to the originally requested route.

### Scenario 2: API 403 Forbidden

**Condition**: User attempts to access a resource they don't own (strategy, backtest).
**Response**: TanStack Query surfaces the error; page renders an inline `<Alert variant="destructive">` with "Access denied".
**Recovery**: User navigates back to their own resources.

### Scenario 3: API 429 Too Many Requests

**Condition**: User submits a backtest while already at the 5-concurrent-job limit.
**Response**: Mutation `onError` handler reads `error.response.data.message` and displays a toast notification with the retry-after duration.
**Recovery**: User waits for a running backtest to complete before retrying.

### Scenario 4: Socket.io Disconnection During Backtest

**Condition**: Network interruption while a backtest is running.
**Response**: Socket.io client auto-reconnects (up to 5 attempts with 1s delay). Progress state is preserved in component state; on reconnect the room is re-joined.
**Recovery**: If reconnect succeeds, progress events resume. If all attempts fail, the page falls back to polling `useBacktest(id)` with `refetchInterval: 3000` until status changes.

### Scenario 5: LLM Generation Failure

**Condition**: Backend LLM worker fails to parse the LLM response after retry.
**Response**: `llm:{jobId}:failed` socket event is received; `useLLMGeneration` sets `status="failed"` and `error` message.
**Recovery**: `GenerationStatus` component shows the error with a "Try rephrasing your prompt" suggestion and a retry button that resets `jobId` and re-submits.

### Scenario 6: Form Validation Errors

**Condition**: User submits a form with invalid data (e.g., `from >= to` in backtest config).
**Response**: Zod schema validation via React Hook Form surfaces field-level errors inline before any API call is made.
**Recovery**: User corrects the highlighted fields and resubmits.

## Testing Strategy

### Unit Testing Approach

Test pure utility functions and Zustand store actions in isolation using Vitest.

Key test cases:
- `transformEquityCurveForChart`: verify length invariant, returnPct calculation, rounding
- `authStore.setTokens` / `clearAuth`: verify state transitions
- Zod schemas: valid and invalid inputs for each form schema
- `formatters.ts`: date formatting, number formatting for metrics display

### Property-Based Testing Approach

**Property Test Library**: fast-check

Key properties:
- For any `EquityPoint[]` with `initialCapital > 0`, `transformEquityCurveForChart` output length equals input length
- For any valid `BacktestResult`, `totalTrades === winningTrades + losingTrades` (mirrors backend invariant, validated on display)
- For any `Strategy` with `positionSizePct ∈ (0, 100]`, the Zod schema accepts it; for `positionSizePct <= 0` or `> 100`, it rejects

### Integration Testing Approach

Use React Testing Library + MSW (Mock Service Worker) to mock the backend API.

Key integration tests:
- Login flow: submit form → MSW returns tokens → auth store updated → redirect to dashboard
- Backtest submission: fill config form → MSW returns `{ backtestId }` → navigate to detail page
- Socket.io progress: use `socket.io-mock` to emit progress events → verify `ProgressBar` value updates
- Token refresh: MSW returns 401 on first request, then 200 after refresh → verify original request is retried

## Performance Considerations

- TanStack Query `staleTime` is set per-query based on data volatility: strategies (30s), backtests (10s for running jobs via `refetchInterval`), market symbols (5min), prices (10s)
- Equity curve charts with thousands of points use Recharts' built-in data sampling; for very large datasets (>5000 points), downsample to ~500 points before rendering using LTTB (Largest-Triangle-Three-Buckets) algorithm
- The `TradesList` component uses virtual scrolling (via `@tanstack/react-virtual`) for backtests with >100 trades
- Code editor (`@monaco-editor/react`) is lazy-loaded via `React.lazy` + `Suspense` to avoid blocking the initial bundle
- Socket.io connection is a singleton — not recreated on re-renders

## Security Considerations

- Access tokens are stored in Zustand (in-memory) and persisted to `localStorage` via the persist middleware. Refresh tokens are also stored in `localStorage`. This is a deliberate trade-off for UX; a more secure alternative (httpOnly cookies) would require backend changes.
- All API calls go through the Axios instance which always attaches the current token — no token is ever hardcoded or logged
- The code editor does not execute user code in the browser; it is purely a text editor. Code execution happens server-side in the VM2 sandbox
- CORS is enforced by the backend; the frontend's `VITE_API_URL` must match the backend's allowed origins
- Zod validation on all forms prevents malformed data from reaching the API

## Dependencies

| Package | Version | Purpose |
|---|---|---|
| react | ^18.3 | UI framework |
| react-dom | ^18.3 | DOM renderer |
| react-router-dom | ^6.26 | Client-side routing |
| @tanstack/react-query | ^5.56 | Server state management |
| zustand | ^4.5 | Client state (auth, UI) |
| axios | ^1.7 | HTTP client |
| socket.io-client | ^4.7 | WebSocket real-time events |
| react-hook-form | ^7.53 | Form state management |
| zod | ^3.23 | Schema validation |
| @hookform/resolvers | ^3.9 | RHF + Zod integration |
| recharts | ^2.12 | Equity curve charts |
| @monaco-editor/react | ^4.6 | Code editor for strategy code |
| lucide-react | ^0.441 | Icon library |
| tailwindcss | ^3.4 | Utility-first CSS |
| @radix-ui/react-* | latest | Headless UI primitives (via shadcn/ui) |
| class-variance-authority | ^0.7 | shadcn/ui variant utility |
| clsx | ^2.1 | Conditional class names |
| tailwind-merge | ^2.5 | Tailwind class deduplication |
| vite | ^5.4 | Build tool |
| typescript | ^5.5 | Type safety |
| vitest | ^2.1 | Unit/integration testing |
| @testing-library/react | ^16 | Component testing |
| msw | ^2.4 | API mocking for tests |
| fast-check | ^3.22 | Property-based testing |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Auth store consistency

For any sequence of `setTokens` and `clearAuth` calls, `isAuthenticated` must equal `accessToken !== null`. These two fields must never be out of sync.

**Validates: Requirements 1.7, 1.8, 2.5**

### Property 2: Token refresh idempotency

For any failed request that triggers the refresh interceptor, exactly one refresh attempt is made. The `_retry` flag ensures that a second 401 on the retried request does not trigger another refresh loop.

**Validates: Requirements 2.2, 2.4**

### Property 3: Socket listener cleanup

For any `useBacktestProgress(backtestId)` hook instance, the number of active socket listeners for `backtest:{backtestId}:*` events after unmount must equal zero. No listener is registered more than once per hook instance.

**Validates: Requirements 7.5**

### Property 4: Equity curve display length invariant

For any `BacktestResult` rendered by `BacktestDetailPage`, the number of data points passed to `EquityCurveChart` must equal `result.equityCurve.length` when the array has 5,000 or fewer points (no points are dropped or duplicated during transformation). When the array exceeds 5,000 points, the downsampled output must contain approximately 500 points.

**Validates: Requirements 8.2, 8.5**

### Property 5: Form validation completeness

For any form submission in the application, the Zod schema validation runs before any API call is made. No invalid payload (as defined by the schema) ever reaches the Axios instance.

**Validates: Requirements 14.1, 1.3, 1.4, 1.5, 4.7, 5.4, 6.4, 9.5**

### Property 6: Backtest status badge exhaustiveness

For any `BacktestStatus` value (`"pending" | "running" | "completed" | "failed" | "cancelled"`), the `StatusBadge` component renders a non-empty, visually distinct badge. No status value falls through to an unstyled default.

**Validates: Requirements 6.7**

### Property 7: Metrics display accuracy

For any `BacktestResult` where `totalTrades > 0`, the `MetricsTable` displays `winRate` as `(winningTrades / totalTrades) * 100` rounded to one decimal place. The displayed value must match the backend-computed value within floating-point rounding tolerance (±0.1%).

**Validates: Requirements 8.7**

### Property 8: Authorization header on every authenticated request

For any HTTP request made by the Axios_Instance while the Auth_Store contains a non-null `accessToken`, the outgoing request must carry an `Authorization: Bearer <accessToken>` header.

**Validates: Requirements 2.5**

### Property 9: RequireAuth redirects for all unauthenticated app routes

For any path matching `/app/*`, when the Auth_Store `accessToken` is null, the RequireAuth component must redirect to `/auth/login` and preserve the original path in `location.state`.

**Validates: Requirements 1.8, 3.3**

### Property 10: Progress monotonicity

For any sequence of `backtest:{id}:progress` events received during a single backtest run, the `pct` values passed to the ProgressBar component must be monotonically non-decreasing (each value ≥ the previous value).

**Validates: Requirements 7.7**

### Property 11: Socket singleton invariant

For any number of component mounts and re-renders within a single authenticated session, the Socket_Manager must return the same socket instance. The total number of active socket connections must never exceed one.

**Validates: Requirements 11.1**

### Property 12: Whitespace prompt rejection

For any string composed entirely of whitespace characters (spaces, tabs, newlines), the LLM prompt validation must reject the input and no `POST /api/llm/generate` request must be made.

**Validates: Requirements 9.5**
