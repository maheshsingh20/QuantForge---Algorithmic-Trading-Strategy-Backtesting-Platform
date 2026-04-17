import type { BacktestResult, BacktestJob } from "../types"

function toCsvRow(values: (string | number)[]): string {
  return values.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
}

export function exportTradesToCsv(job: BacktestJob, result: BacktestResult): void {
  const headers = ["Entry Time", "Exit Time", "Side", "Entry Price", "Exit Price", "Quantity", "PnL", "PnL %", "Commission"]
  const rows = result.trades.map((t) =>
    toCsvRow([
      t.entryTime,
      t.exitTime,
      t.side,
      t.entryPrice,
      t.exitPrice,
      t.quantity,
      t.pnl.toFixed(4),
      t.pnlPct.toFixed(4),
      t.commission.toFixed(4),
    ])
  )

  const csv = [toCsvRow(headers), ...rows].join("\n")
  downloadCsv(csv, `trades_${job.config.symbol}_${job._id.slice(-8)}.csv`)
}

export function exportMetricsToCsv(job: BacktestJob, result: BacktestResult): void {
  const rows = [
    ["Symbol", job.config.symbol],
    ["Interval", job.config.interval],
    ["From", job.config.from],
    ["To", job.config.to],
    ["Initial Capital", job.config.initialCapital],
    ["Total Return %", result.totalReturn.toFixed(2)],
    ["Annualized Return %", result.annualizedReturn.toFixed(2)],
    ["Sharpe Ratio", result.sharpeRatio.toFixed(4)],
    ["Max Drawdown %", result.maxDrawdown.toFixed(2)],
    ["Win Rate %", result.winRate.toFixed(2)],
    ["Profit Factor", result.profitFactor.toFixed(4)],
    ["Total Trades", result.totalTrades],
    ["Winning Trades", result.winningTrades],
    ["Losing Trades", result.losingTrades],
    ["Avg Win %", result.avgWin.toFixed(2)],
    ["Avg Loss %", result.avgLoss.toFixed(2)],
  ]

  const csv = rows.map((r) => toCsvRow(r)).join("\n")
  downloadCsv(csv, `metrics_${job.config.symbol}_${job._id.slice(-8)}.csv`)
}

function downloadCsv(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
