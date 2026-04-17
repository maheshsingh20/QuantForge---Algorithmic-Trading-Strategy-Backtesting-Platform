# Algorithmic Trading Platform (ATP)

A full-stack web application for building, testing, and analyzing algorithmic trading strategies. Write strategy code or generate it with AI, backtest against real historical market data, and analyze performance with detailed metrics and charts.

---

## Features

- **Strategy Management** — Create, edit, and organize trading strategies with a built-in Monaco code editor
- **Strategy Templates** — 6 pre-built templates (RSI Mean Reversion, EMA Crossover, Bollinger Band Squeeze, and more) to get started instantly
- **LLM Strategy Generator** — Describe a strategy in plain English and let AI (Gemini/OpenAI) generate the code automatically
- **Backtesting Engine** — Run historical backtests with configurable capital, commission, and slippage. Supports RSI, SMA, EMA, and Bollinger Band indicators
- **Real-Time Progress** — Watch backtest execution live via WebSockets with a progress bar and live equity display
- **Performance Analytics** — Equity curve chart, Sharpe ratio, max drawdown, win rate, profit factor, and full trade list
- **Strategy Comparison** — Compare up to 5 backtests side by side with overlaid equity curves and a metrics table
- **CSV Export** — Export trade lists and performance metrics to CSV
- **Market Data** — Browse live prices and historical OHLCV candle data with a candlestick chart (Binance + Alpha Vantage)
- **Secure Auth** — JWT authentication with refresh token rotation and Redis-backed token blacklist

---

## Tech Stack

### Backend
| Layer | Technology |
|---|---|
| Runtime | Node.js + TypeScript |
| Framework | Express.js |
| Database | MongoDB (Mongoose) |
| Cache / Queue | Redis + BullMQ |
| Real-time | Socket.io |
| Auth | JWT + bcrypt |
| Validation | Zod |
| Sandbox | VM2 |
| LLM | Gemini / OpenAI |
| Market Data | Binance API + Alpha Vantage |
| Logging | Winston + Morgan |
| Testing | Jest + fast-check (property-based) |

### Frontend
| Layer | Technology |
|---|---|
| Framework | React 18 + Vite + TypeScript |
| Styling | Tailwind CSS v3 + shadcn/ui |
| Routing | React Router v6 |
| Server State | TanStack Query v5 |
| Client State | Zustand |
| Forms | React Hook Form + Zod |
| Charts | Recharts |
| Code Editor | Monaco Editor |
| WebSockets | Socket.io-client |
| HTTP | Axios |

---

## Project Structure

```
ATP/
├── backend/                  # Express API server
│   ├── src/
│   │   ├── config/           # DB, Redis, LLM, env config
│   │   ├── modules/          # Feature modules (auth, strategy, backtest, llm, marketData)
│   │   ├── backtestEngine/   # Core backtest logic (indicators, simulator, metrics)
│   │   ├── queue/            # BullMQ job queues
│   │   ├── workers/          # BullMQ workers (backtest, LLM)
│   │   ├── sandbox/          # VM2 sandboxed strategy execution
│   │   ├── sockets/          # Socket.io server
│   │   ├── middlewares/      # Auth, error, rate limiting
│   │   └── utils/            # Logger, helpers, constants
│   ├── .env.example
│   ├── docker-compose.yml
│   └── package.json
│
└── frontend/                 # React SPA
    ├── src/
    │   ├── api/              # Axios instance + API modules
    │   ├── components/       # Shared UI components + layout
    │   ├── hooks/            # Custom React hooks
    │   ├── pages/            # Route-level page components
    │   ├── store/            # Zustand stores (auth, UI)
    │   ├── lib/              # Utilities (cn, formatters, schemas, LTTB)
    │   └── types/            # TypeScript types
    ├── .env.example
    └── package.json
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- Docker (for MongoDB and Redis)

### 1. Clone and install

```bash
git clone <repo-url>
cd ATP

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 2. Start infrastructure

```bash
cd backend
docker compose up -d
```

This starts MongoDB on port `27017` and Redis on port `6379`.

### 3. Configure environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:

```env
MONGO_URI=mongodb://localhost:27017/atp
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-here
JWT_REFRESH_SECRET=your-refresh-secret-here
BINANCE_API_KEY=your-binance-api-key
ALPHA_VANTAGE_KEY=your-alpha-vantage-key
LLM_PROVIDER=gemini          # or "openai"
GEMINI_API_KEY=your-gemini-key
OPENAI_API_KEY=              # leave blank if using Gemini
FRONTEND_ORIGIN=http://localhost:5173
PORT=3000
NODE_ENV=development
```

```bash
cd ../frontend
cp .env.example .env
# VITE_API_URL=http://localhost:3000  (already set)
```

### 4. Run

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

- Backend: http://localhost:3000
- Frontend: http://localhost:5173
- Health check: http://localhost:3000/health

---

## API Keys

| Key | Required | Where to get |
|---|---|---|
| `BINANCE_API_KEY` | For market data | [Binance API Management](https://www.binance.com/en/my/settings/api-management) |
| `ALPHA_VANTAGE_KEY` | Fallback market data | [Alpha Vantage](https://www.alphavantage.co/support/#api-key) |
| `GEMINI_API_KEY` | LLM strategy generation | [Google AI Studio](https://aistudio.google.com/app/apikey) |
| `OPENAI_API_KEY` | Alternative LLM | [OpenAI Platform](https://platform.openai.com/api-keys) |

> Market data and LLM features require real API keys. Auth, strategy CRUD, and backtesting work without them.

---

## Running Tests

```bash
cd backend
npm test
```

The test suite includes unit tests and property-based tests (via `fast-check`) covering:
- Indicator computations (RSI, SMA, EMA, Bollinger)
- Trade simulator invariants (cash never negative)
- Metrics calculator (trade count invariant)

---

## Pages

| Route | Description |
|---|---|
| `/app/dashboard` | Overview stats, recent backtests, quick actions |
| `/app/strategies` | Strategy list with filter and search |
| `/app/strategies/templates` | 6 pre-built strategy templates |
| `/app/strategies/new` | Create strategy with code editor |
| `/app/strategies/:id` | Strategy detail + run backtest |
| `/app/strategies/:id/edit` | Edit strategy |
| `/app/backtests` | All backtest jobs with status |
| `/app/backtests/:id` | Live progress + results (chart, metrics, trades) |
| `/app/compare` | Side-by-side backtest comparison |
| `/app/llm-generator` | AI strategy generation from natural language |
| `/app/market` | Symbol search, live prices, candlestick chart |

---

## Architecture

```
User → React UI
         ↓ REST (Axios + JWT)
     Express API
         ↓
   ┌─────┴──────┐
   │            │
Strategy    Backtest Controller
  CRUD           ↓
           BullMQ Queue
                ↓
         Backtest Worker
                ↓
         Backtest Engine
         (indicators + VM2 sandbox + trade simulator)
                ↓
           MongoDB (results)
                ↓
         Socket.io → UI (real-time progress)
```

---

## License

MIT
