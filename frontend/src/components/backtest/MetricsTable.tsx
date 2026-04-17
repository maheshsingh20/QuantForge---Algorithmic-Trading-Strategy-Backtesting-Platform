import type { PerformanceMetrics } from "../../types"
import { formatPct, formatCurrency } from "../../lib/formatters"

interface MetricsTableProps {
  metrics: PerformanceMetrics
}

export function MetricsTable({ metrics }: MetricsTableProps) {
  const winRate =
    metrics.totalTrades > 0
      ? Math.round((metrics.winningTrades / metrics.totalTrades) * 100 * 10) / 10
      : 0

  const rows = [
    { label: "Total Return", value: formatPct(metrics.totalReturn) },
    { label: "Annualized Return", value: formatPct(metrics.annualizedReturn) },
    { label: "Sharpe Ratio", value: metrics.sharpeRatio.toFixed(2) },
    { label: "Max Drawdown", value: formatPct(metrics.maxDrawdown) },
    { label: "Max Drawdown Duration", value: `${metrics.maxDrawdownDuration} days` },
    { label: "Win Rate", value: formatPct(winRate, 1) },
    { label: "Profit Factor", value: metrics.profitFactor.toFixed(2) },
    { label: "Total Trades", value: metrics.totalTrades.toString() },
    { label: "Winning Trades", value: metrics.winningTrades.toString() },
    { label: "Losing Trades", value: metrics.losingTrades.toString() },
    { label: "Avg Win", value: formatCurrency(metrics.avgWin) },
    { label: "Avg Loss", value: formatCurrency(metrics.avgLoss) },
  ]

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {rows.map(({ label, value }) => (
        <div key={label} className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs text-gray-500 mb-0.5">{label}</p>
          <p className="font-semibold text-gray-900">{value}</p>
        </div>
      ))}
    </div>
  )
}
