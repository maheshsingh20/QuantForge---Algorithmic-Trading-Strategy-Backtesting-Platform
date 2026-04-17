import { Navigate, Route, Routes } from "react-router-dom"
import { useAuthStore } from "./store/auth.store"

// Layouts
import { AppLayout } from "./components/layout/AppLayout"
import { RequireAuth } from "./components/layout/RequireAuth"

// Auth pages
import { LoginPage } from "./pages/auth/LoginPage"
import { RegisterPage } from "./pages/auth/RegisterPage"

// App pages
import { DashboardPage } from "./pages/dashboard/DashboardPage"
import { StrategiesPage } from "./pages/strategies/StrategiesPage"
import { StrategyEditorPage } from "./pages/strategies/StrategyEditorPage"
import { StrategyDetailPage } from "./pages/strategies/StrategyDetailPage"
import { TemplatesPage } from "./pages/strategies/TemplatesPage"
import { BacktestsPage } from "./pages/backtests/BacktestsPage"
import { BacktestDetailPage } from "./pages/backtests/BacktestDetailPage"
import { ComparisonPage } from "./pages/compare/ComparisonPage"
import { LLMGeneratorPage } from "./pages/llm/LLMGeneratorPage"
import { MarketDataPage } from "./pages/market/MarketDataPage"

/**
 * Redirects already-authenticated users away from auth pages.
 */
function RedirectIfAuthenticated({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  if (isAuthenticated) return <Navigate to="/app/dashboard" replace />
  return <>{children}</>
}

export function App() {
  return (
    <Routes>
      {/* Root redirect */}
      <Route path="/" element={<Navigate to="/app/dashboard" replace />} />

      {/* Auth routes */}
      <Route
        path="/auth/login"
        element={
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        }
      />
      <Route
        path="/auth/register"
        element={
          <RedirectIfAuthenticated>
            <RegisterPage />
          </RedirectIfAuthenticated>
        }
      />

      {/* Protected app routes */}
      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Strategies */}
        <Route path="strategies" element={<StrategiesPage />} />
        <Route path="strategies/new" element={<StrategyEditorPage />} />
        <Route path="strategies/templates" element={<TemplatesPage />} />
        <Route path="strategies/:id" element={<StrategyDetailPage />} />
        <Route path="strategies/:id/edit" element={<StrategyEditorPage />} />

        {/* Backtests */}
        <Route path="backtests" element={<BacktestsPage />} />
        <Route path="backtests/:id" element={<BacktestDetailPage />} />
        <Route path="compare" element={<ComparisonPage />} />

        {/* LLM Generator */}
        <Route path="llm-generator" element={<LLMGeneratorPage />} />

        {/* Market Data */}
        <Route path="market" element={<MarketDataPage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/app/dashboard" replace />} />
    </Routes>
  )
}
