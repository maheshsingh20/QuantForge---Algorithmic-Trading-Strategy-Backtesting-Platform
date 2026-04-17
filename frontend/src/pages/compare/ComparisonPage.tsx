import { useState } from "react"
import { useBacktests } from "../../hooks/useBacktests"
import { useBacktestResult } from "../../hooks/useBacktests"
import { EquityCurveChart } from "../../components/charts/EquityCurveChart"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Button } from "../../components/ui/button"
import { StatusBadge } from "../../components/ui/StatusBadge"
import { Skeleton } from "../../components/ui/skeleton"
import { formatPct, formatDate } from "../../lib/formatters"
import { cn } from "../../lib/utils"
import type { BacktestJob, BacktestResult, EquityPoint } from "../../types"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts"

const COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6"]

// ─── Comparison Chart ─────────────────────────────────────────────────────────

interface ComparisonChartProps {
  items: Array<{ job: BacktestJob; result: BacktestResult; color: string }>
}

function ComparisonChart({ items }: ComparisonChartProps) {
  if (items.length === 0) return null

  // Normalize all curves to return % relative to initial capital
  const allTimes = new Set<string>()
  items.forEach(({ result }) =>
    result.equityCurve.forEach((p) => allTimes.add(p.time))
  )

  const sortedTimes = Array.from(allTimes).sort()

  const chartData = sortedTimes.map((time) => {
    const point: Record<string, string | number> = { time }
    items.forEach(({ job, result, color: _c }, i) => {
      const match = result.equityCurve.find((p) => p.time === time)
      if (match) {
        const returnPct =
          ((match.equity - job.config.initialCapital) / job.config.initialCapital) * 100
        point[`strategy_${i}`] = Math.round(returnPct * 100) / 100
      }
    })
    return point
  })

  return (
    <ResponsiveContainer width="100%" height={350}>
      <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="time"
          tickFormatter={(v) => formatDate(v)}
          tick={{ fontSize: 11 }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v) => `${v}%`}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          formatter={(value: number, name: string) => {
            const idx = parseInt(name.replace("strategy_", ""))
            const label = items[idx]?.job.config.symbol ?? name
            return [`${value.toFixed(2)}%`, label]
          }}
          labelFormatter={(v) => formatDate(v as string)}
        />
        <Legend
          formatter={(_value, entry) => {
            const idx = parseInt((entry.dataKey as string).replace("strategy_", ""))
            const item = items[idx]
            return `${item?.job.config.symbol} ${item?.job.config.interval}`
          }}
        />
        {items.map(({ color }, i) => (
          <Area
            key={i}
            type="monotone"
            dataKey={`strategy_${i}`}
            stroke={color}
            fill={color}
            fillOpacity={0.08}
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

// ─── Metrics Row ──────────────────────────────────────────────────────────────

function MetricsRow({
  items,
}: {
  items: Array<{ job: BacktestJob; result: BacktestResult; color: string }>
}) {
  const metrics = [
    { key: "totalReturn", label: "Total Return", fmt: (v: number) => formatPct(v) },
    { key: "sharpeRatio", label: "Sharpe", fmt: (v: number) => v.toFixed(2) },
    { key: "maxDrawdown", label: "Max DD", fmt: (v: number) => formatPct(v) },
    { key: "winRate", label: "Win Rate", fmt: (v: number) => formatPct(v, 1) },
    { key: "profitFactor", label: "Profit Factor", fmt: (v: number) => v.toFixed(2) },
    { key: "totalTrades", label: "Trades", fmt: (v: number) => v.toString() },
  ]

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200">
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Metric</th>
            {items.map(({ job, color }, i) => (
              <th key={i} className="px-4 py-2 text-left text-xs font-medium" style={{ color }}>
                {job.config.symbol} {job.config.interval}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map(({ key, label, fmt }) => {
            const values = items.map(({ result }) => result[key as keyof BacktestResult] as number)
            const best = key === "maxDrawdown"
              ? Math.min(...values)
              : Math.max(...values)

            return (
              <tr key={key} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-2.5 text-gray-600 font-medium">{label}</td>
                {values.map((v, i) => (
                  <td
                    key={i}
                    className={cn(
                      "px-4 py-2.5 font-semibold",
                      v === best ? "text-green-600" : "text-gray-900"
                    )}
                  >
                    {fmt(v)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ─── Backtest Selector ────────────────────────────────────────────────────────

function BacktestSelector({
  selected,
  onToggle,
}: {
  selected: Set<string>
  onToggle: (id: string) => void
}) {
  const { data, isLoading } = useBacktests({ limit: 50, status: "completed" })

  if (isLoading) return <Skeleton className="h-48 w-full" />

  const completed = data?.data ?? []

  if (completed.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-4">
        No completed backtests yet. Run some backtests first.
      </p>
    )
  }

  return (
    <div className="space-y-2 max-h-72 overflow-y-auto">
      {completed.map((job) => (
        <label
          key={job._id}
          className={cn(
            "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
            selected.has(job._id)
              ? "border-blue-500 bg-blue-50"
              : "border-gray-200 hover:bg-gray-50"
          )}
        >
          <input
            type="checkbox"
            checked={selected.has(job._id)}
            onChange={() => onToggle(job._id)}
            className="rounded"
            disabled={!selected.has(job._id) && selected.size >= 5}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">{job.config.symbol}</span>
              <span className="text-xs text-gray-500">{job.config.interval}</span>
              <StatusBadge status={job.status} />
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {formatDate(job.config.from)} → {formatDate(job.config.to)} ·{" "}
              ${job.config.initialCapital.toLocaleString()}
            </p>
          </div>
        </label>
      ))}
    </div>
  )
}

// ─── Result Loader ────────────────────────────────────────────────────────────

function useComparisonResults(ids: string[]) {
  const r0 = useBacktestResult(ids[0] ?? "", !!ids[0])
  const r1 = useBacktestResult(ids[1] ?? "", !!ids[1])
  const r2 = useBacktestResult(ids[2] ?? "", !!ids[2])
  const r3 = useBacktestResult(ids[3] ?? "", !!ids[3])
  const r4 = useBacktestResult(ids[4] ?? "", !!ids[4])
  return [r0, r1, r2, r3, r4].slice(0, ids.length)
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function ComparisonPage() {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const { data: backtestsData } = useBacktests({ limit: 50, status: "completed" })

  const selectedIds = Array.from(selected)
  const results = useComparisonResults(selectedIds)

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < 5) next.add(id)
      return next
    })
  }

  const comparisonItems = selectedIds
    .map((id, i) => {
      const job = backtestsData?.data.find((j) => j._id === id)
      const result = results[i]?.data
      if (!job || !result) return null
      return { job, result, color: COLORS[i] }
    })
    .filter(Boolean) as Array<{ job: BacktestJob; result: BacktestResult; color: string }>

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Strategy Comparison</h1>
        <p className="text-gray-500 mt-1">
          Select up to 5 completed backtests to compare side by side.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Selector */}
        <Card>
          <CardHeader>
            <CardTitle>Select Backtests ({selected.size}/5)</CardTitle>
          </CardHeader>
          <CardContent>
            <BacktestSelector selected={selected} onToggle={toggle} />
            {selected.size > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full"
                onClick={() => setSelected(new Set())}
              >
                Clear selection
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Return % Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            {comparisonItems.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-gray-400">
                Select at least one backtest to see the chart
              </div>
            ) : (
              <ComparisonChart items={comparisonItems} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Metrics table */}
      {comparisonItems.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Metrics Comparison</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <MetricsRow items={comparisonItems} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
