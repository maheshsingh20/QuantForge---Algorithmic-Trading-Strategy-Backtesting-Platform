import { useParams, useNavigate } from "react-router-dom"
import { ArrowLeft, Download } from "lucide-react"
import { useBacktest, useBacktestResult } from "../../hooks/useBacktests"
import { useBacktestProgress } from "../../hooks/useBacktestProgress"
import { ProgressBar } from "../../components/ui/ProgressBar"
import { StatusBadge } from "../../components/ui/StatusBadge"
import { EquityCurveChart } from "../../components/charts/EquityCurveChart"
import { MetricsTable } from "../../components/backtest/MetricsTable"
import { TradesList } from "../../components/backtest/TradesList"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Alert, AlertDescription } from "../../components/ui/alert"
import { Skeleton } from "../../components/ui/skeleton"
import { exportTradesToCsv, exportMetricsToCsv } from "../../lib/exportCsv"

export function BacktestDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: job, isLoading } = useBacktest(id ?? "")
  const { progress, liveEquity, isComplete, isFailed, error: socketError } =
    useBacktestProgress(
      job?.status === "running" || job?.status === "pending" ? id ?? null : null
    )

  const isCompleted = job?.status === "completed" || isComplete
  const { data: result } = useBacktestResult(id ?? "", isCompleted)

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-4xl">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!job) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Backtest not found.</AlertDescription>
      </Alert>
    )
  }

  const displayProgress = job.status === "running" ? Math.max(job.progress, progress) : progress

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            Backtest {job._id.slice(-8)}
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <StatusBadge status={job.status} />
            <span className="text-sm text-gray-500">
              {job.config.symbol} · {job.config.interval}
            </span>
          </div>
        </div>
      </div>

      {/* Running: show progress */}
      {(job.status === "running" || job.status === "pending") && !isFailed && (
        <Card>
          <CardContent className="pt-6 space-y-3">
            <ProgressBar
              value={displayProgress}
              label={`Running backtest… ${displayProgress.toFixed(0)}%`}
            />
            {liveEquity !== null && (
              <p className="text-sm text-gray-500">
                Live equity: <span className="font-medium">${liveEquity.toFixed(2)}</span>
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Failed */}
      {(job.status === "failed" || isFailed) && (
        <Alert variant="destructive">
          <AlertDescription>
            Backtest failed: {job.error ?? socketError ?? "Unknown error"}
          </AlertDescription>
        </Alert>
      )}

      {/* Completed: show results */}
      {isCompleted && result && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Equity Curve</CardTitle>
            </CardHeader>
            <CardContent>
              <EquityCurveChart
                data={result.equityCurve}
                initialCapital={job.config.initialCapital}
                height={300}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Performance Metrics</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportMetricsToCsv(job, result)}
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </Button>
            </CardHeader>
            <CardContent>
              <MetricsTable metrics={result} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Trades ({result.trades.length})</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportTradesToCsv(job, result)}
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <TradesList trades={result.trades} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
