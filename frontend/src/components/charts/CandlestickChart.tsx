import {
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Bar,
  Cell,
} from "recharts"
import type { Candle } from "../../types"
import { formatDate, formatCurrency } from "../../lib/formatters"

interface CandlestickChartProps {
  candles: Candle[]
  height?: number
}

interface CandleBar {
  time: string
  open: number
  close: number
  high: number
  low: number
  // For Recharts Bar: [low, high] range and [open, close] body
  range: [number, number]
  body: [number, number]
  isGreen: boolean
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload: CandleBar }>
}) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-xs space-y-1">
      <p className="font-semibold text-gray-700">{formatDate(d.time)}</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
        <span className="text-gray-500">Open</span>
        <span className="font-medium">{formatCurrency(d.open)}</span>
        <span className="text-gray-500">High</span>
        <span className="font-medium text-green-600">{formatCurrency(d.high)}</span>
        <span className="text-gray-500">Low</span>
        <span className="font-medium text-red-600">{formatCurrency(d.low)}</span>
        <span className="text-gray-500">Close</span>
        <span className={`font-medium ${d.isGreen ? "text-green-600" : "text-red-600"}`}>
          {formatCurrency(d.close)}
        </span>
      </div>
    </div>
  )
}

export function CandlestickChart({ candles, height = 350 }: CandlestickChartProps) {
  // Downsample to max 100 candles for performance
  const sample = candles.length > 100
    ? candles.filter((_, i) => i % Math.ceil(candles.length / 100) === 0)
    : candles

  const data: CandleBar[] = sample.map((c) => ({
    time: c.openTime,
    open: c.open,
    close: c.close,
    high: c.high,
    low: c.low,
    range: [c.low, c.high],
    body: [Math.min(c.open, c.close), Math.max(c.open, c.close)],
    isGreen: c.close >= c.open,
  }))

  const allPrices = data.flatMap((d) => [d.low, d.high])
  const minPrice = Math.min(...allPrices)
  const maxPrice = Math.max(...allPrices)
  const padding = (maxPrice - minPrice) * 0.05

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="time"
          tickFormatter={(v) => formatDate(v)}
          tick={{ fontSize: 10 }}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          domain={[minPrice - padding, maxPrice + padding]}
          tickFormatter={(v) => formatCurrency(v)}
          tick={{ fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={85}
        />
        <Tooltip content={<CustomTooltip />} />

        {/* Wick (high-low range) */}
        <Bar dataKey="range" barSize={1}>
          {data.map((entry, i) => (
            <Cell key={i} fill={entry.isGreen ? "#16a34a" : "#dc2626"} />
          ))}
        </Bar>

        {/* Body (open-close) */}
        <Bar dataKey="body" barSize={6}>
          {data.map((entry, i) => (
            <Cell key={i} fill={entry.isGreen ? "#16a34a" : "#dc2626"} />
          ))}
        </Bar>
      </ComposedChart>
    </ResponsiveContainer>
  )
}
