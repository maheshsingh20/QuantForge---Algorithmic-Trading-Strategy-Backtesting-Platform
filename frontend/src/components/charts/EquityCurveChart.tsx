import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import type { EquityPoint } from "../../types"
import { transformEquityCurveForChart } from "../../lib/transformers"
import { formatDate, formatCurrency, formatPct } from "../../lib/formatters"

interface EquityCurveChartProps {
  data: EquityPoint[]
  initialCapital: number
  height?: number
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload: { time: string; equity: number; returnPct: number } }>
}) {
  if (!active || !payload?.length) return null
  const { time, equity, returnPct } = payload[0].payload
  const isPositive = returnPct >= 0

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-sm">
      <p className="text-gray-500 mb-1">{formatDate(time)}</p>
      <p className="font-semibold">{formatCurrency(equity)}</p>
      <p className={isPositive ? "text-green-600" : "text-red-600"}>
        {isPositive ? "+" : ""}{formatPct(returnPct)}
      </p>
    </div>
  )
}

export function EquityCurveChart({
  data,
  initialCapital,
  height = 300,
}: EquityCurveChartProps) {
  const chartData = transformEquityCurveForChart(data, initialCapital)
  const isPositive =
    chartData.length > 0
      ? chartData[chartData.length - 1].equity >= initialCapital
      : true

  const color = isPositive ? "#16a34a" : "#dc2626"

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
        <defs>
          <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.2} />
            <stop offset="95%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="time"
          tickFormatter={(v) => formatDate(v)}
          tick={{ fontSize: 11 }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v) => formatCurrency(v)}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={80}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="equity"
          stroke={color}
          strokeWidth={2}
          fill="url(#equityGradient)"
          dot={false}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
