import { useState } from "react"
import { Search, TrendingUp, BarChart2, Table } from "lucide-react"
import { useSymbols, usePrice, useHistoricalData } from "../../hooks/useMarket"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Skeleton } from "../../components/ui/skeleton"
import { CandlestickChart } from "../../components/charts/CandlestickChart"
import { formatCurrency, formatDate } from "../../lib/formatters"
import type { CandleInterval } from "../../types"
import type { HistoricalParams } from "../../api/market.api"

function SymbolSearch({
  onSelect,
}: {
  onSelect: (symbol: string) => void
}) {
  const [query, setQuery] = useState("")
  const { data: symbols, isLoading } = useSymbols()

  const filtered = symbols?.filter((s) =>
    s.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
        <Input
          placeholder="Search symbols…"
          className="pl-8"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-md divide-y divide-gray-100">
          {filtered?.slice(0, 20).map((symbol) => (
            <button
              key={symbol}
              className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 transition-colors"
              onClick={() => onSelect(symbol)}
            >
              {symbol}
            </button>
          ))}
          {filtered?.length === 0 && (
            <p className="px-3 py-2 text-sm text-gray-500">No symbols found</p>
          )}
        </div>
      )}
    </div>
  )
}

function PriceDisplay({
  symbol,
}: {
  symbol: string
}) {
  const { data, isLoading } = usePrice(symbol)

  return (
    <div className="flex items-center gap-3">
      <TrendingUp className="w-5 h-5 text-green-600" />
      <div>
        <p className="text-sm text-gray-500">{symbol}</p>
        {isLoading ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <p className="text-2xl font-bold text-gray-900">
            {data ? formatCurrency(data.price) : "—"}
          </p>
        )}
      </div>
    </div>
  )
}

export function MarketDataPage() {
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null)
  const [interval, setInterval] = useState<CandleInterval>("1h")
  const [from, setFrom] = useState(
    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)
  )
  const [to, setTo] = useState(new Date().toISOString().slice(0, 16))
  const [histParams, setHistParams] = useState<HistoricalParams | null>(null)
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart")

  const { data: candles, isLoading: candlesLoading } = useHistoricalData(histParams)

  const handleFetchHistory = () => {
    if (!selectedSymbol) return
    setHistParams({
      symbol: selectedSymbol,
      interval,
      from: new Date(from).toISOString(),
      to: new Date(to).toISOString(),
    })
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Market Data</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Symbol search */}
        <Card>
          <CardHeader>
            <CardTitle>Select Symbol</CardTitle>
          </CardHeader>
          <CardContent>
            <SymbolSearch onSelect={setSelectedSymbol} />
          </CardContent>
        </Card>

        {/* Live price */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Live Price</CardTitle>
          </CardHeader>
          <CardContent>
            {selectedSymbol ? (
              <PriceDisplay symbol={selectedSymbol} />
            ) : (
              <p className="text-gray-500 text-sm">Select a symbol to see live price</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Historical data */}
      {selectedSymbol && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Historical Candles — {selectedSymbol}</CardTitle>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant={viewMode === "chart" ? "default" : "outline"}
                onClick={() => setViewMode("chart")}
              >
                <BarChart2 className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant={viewMode === "table" ? "default" : "outline"}
                onClick={() => setViewMode("table")}
              >
                <Table className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="space-y-1.5">
                <Label>Interval</Label>
                <select
                  className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm"
                  value={interval}
                  onChange={(e) => setInterval(e.target.value as CandleInterval)}
                >
                  {["1m", "5m", "15m", "1h", "4h", "1d"].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>From</Label>
                <Input
                  type="datetime-local"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>To</Label>
                <Input
                  type="datetime-local"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
              <Button onClick={handleFetchHistory}>Fetch</Button>
            </div>

            {candlesLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : candles && candles.length > 0 ? (
              viewMode === "chart" ? (
                <CandlestickChart candles={candles} height={350} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200">
                        {["Time", "Open", "High", "Low", "Close", "Volume"].map((h) => (
                          <th key={h} className="px-3 py-2 text-left text-xs font-medium text-gray-500">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {candles.slice(0, 100).map((c, i) => (
                        <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="px-3 py-2 text-gray-500">{formatDate(c.openTime)}</td>
                          <td className="px-3 py-2">{formatCurrency(c.open)}</td>
                          <td className="px-3 py-2 text-green-600">{formatCurrency(c.high)}</td>
                          <td className="px-3 py-2 text-red-600">{formatCurrency(c.low)}</td>
                          <td className="px-3 py-2 font-medium">{formatCurrency(c.close)}</td>
                          <td className="px-3 py-2 text-gray-500">{c.volume.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {candles.length > 100 && (
                    <p className="text-xs text-gray-500 mt-2 px-3">
                      Showing 100 of {candles.length} candles
                    </p>
                  )}
                </div>
              )
            ) : histParams ? (
              <p className="text-gray-500 text-sm">No candles found for the selected range.</p>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
