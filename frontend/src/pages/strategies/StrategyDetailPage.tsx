import { useParams, useNavigate } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Edit } from "lucide-react"
import { useStrategy } from "../../hooks/useStrategies"
import { useCreateBacktest } from "../../hooks/useBacktests"
import { backtestConfigSchema, type BacktestConfigValues } from "../../lib/schemas"
import { CodeEditor } from "../../components/ui/CodeEditor"
import { StatusBadge } from "../../components/ui/StatusBadge"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Alert, AlertDescription } from "../../components/ui/alert"
import { Skeleton } from "../../components/ui/skeleton"

export function StrategyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: strategy, isLoading } = useStrategy(id ?? "")
  const { mutate: createBacktest, isPending, error } = useCreateBacktest()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BacktestConfigValues>({
    resolver: zodResolver(backtestConfigSchema),
    defaultValues: {
      symbol: strategy?.symbol ?? "",
      interval: strategy?.interval ?? "1h",
      from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      to: new Date().toISOString(),
      initialCapital: 10000,
      commission: 0.1,
      slippage: 0.05,
    },
  })

  const onSubmit = (config: BacktestConfigValues) => {
    if (!id) return
    createBacktest(
      { strategyId: id, config },
      {
        onSuccess: ({ backtestId }) =>
          navigate(`/app/backtests/${backtestId}`),
      }
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-3xl">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!strategy) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Strategy not found.</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{strategy.name}</h1>
          {strategy.description && (
            <p className="text-gray-500 mt-1">{strategy.description}</p>
          )}
          <div className="flex items-center gap-3 mt-2">
            <StatusBadge status={strategy.status} />
            <span className="text-sm text-gray-500">{strategy.symbol}</span>
            <span className="text-sm text-gray-500">{strategy.interval}</span>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`/app/strategies/${id}/edit`)}
        >
          <Edit className="w-4 h-4" />
          Edit
        </Button>
      </div>

      {/* Code viewer */}
      <Card>
        <CardHeader>
          <CardTitle>Strategy Code</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <CodeEditor
            value={strategy.code}
            onChange={() => { }}
            readOnly
            height="350px"
          />
        </CardContent>
      </Card>

      {/* Run backtest form */}
      <Card>
        <CardHeader>
          <CardTitle>Run Backtest</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {(error.response?.data as { message?: string })?.message ??
                    "Failed to start backtest"}
                </AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="bt-symbol">Symbol</Label>
                <Input id="bt-symbol" {...register("symbol")} />
                {errors.symbol && (
                  <p className="text-xs text-red-600">{errors.symbol.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bt-interval">Interval</Label>
                <select
                  id="bt-interval"
                  className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
                  {...register("interval")}
                >
                  {["1m", "5m", "15m", "1h", "4h", "1d"].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bt-from">From</Label>
                <Input id="bt-from" type="datetime-local" {...register("from")} />
                {errors.from && (
                  <p className="text-xs text-red-600">{errors.from.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bt-to">To</Label>
                <Input id="bt-to" type="datetime-local" {...register("to")} />
                {errors.to && (
                  <p className="text-xs text-red-600">{errors.to.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bt-capital">Initial Capital ($)</Label>
                <Input
                  id="bt-capital"
                  type="number"
                  step="100"
                  {...register("initialCapital", { valueAsNumber: true })}
                />
                {errors.initialCapital && (
                  <p className="text-xs text-red-600">{errors.initialCapital.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bt-commission">Commission (%)</Label>
                <Input
                  id="bt-commission"
                  type="number"
                  step="0.01"
                  {...register("commission", { valueAsNumber: true })}
                />
              </div>
            </div>

            <Button type="submit" disabled={isPending}>
              {isPending ? "Starting…" : "Run Backtest"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
