import { useNavigate } from "react-router-dom"
import { useCreateStrategy } from "../../hooks/useStrategies"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Badge } from "../../components/ui/badge"
import { Copy, Zap } from "lucide-react"

interface Template {
  name: string
  description: string
  symbol: string
  interval: "1m" | "5m" | "15m" | "1h" | "4h" | "1d"
  tags: string[]
  difficulty: "Beginner" | "Intermediate" | "Advanced"
  code: string
  definition: {
    indicators: Array<{ type: "RSI" | "SMA" | "EMA" | "BOLLINGER"; params: Record<string, number>; outputKey: string }>
    entryConditions: Array<{ field: string; operator: string; value: number }>
    exitConditions: Array<{ field: string; operator: string; value: number }>
    riskManagement: { positionSizePct: number; stopLossPct: number | null; takeProfitPct: number | null; maxOpenPositions: number }
  }
}

const TEMPLATES: Template[] = [
  {
    name: "RSI Mean Reversion",
    description: "Buy when RSI is oversold (< 30), sell when overbought (> 70). Classic mean reversion on hourly candles.",
    symbol: "BTCUSDT",
    interval: "1h",
    tags: ["RSI", "Mean Reversion", "Crypto"],
    difficulty: "Beginner",
    code: `// RSI Mean Reversion Strategy
// Buy when RSI < 30 (oversold), sell when RSI > 70 (overbought)
if (indicators.rsi !== null) {
  if (indicators.rsi < 30) return { action: "buy" };
  if (indicators.rsi > 70) return { action: "sell" };
}
return { action: "hold" };`,
    definition: {
      indicators: [{ type: "RSI", params: { period: 14 }, outputKey: "rsi" }],
      entryConditions: [{ field: "rsi", operator: "<", value: 30 }],
      exitConditions: [{ field: "rsi", operator: ">", value: 70 }],
      riskManagement: { positionSizePct: 10, stopLossPct: 5, takeProfitPct: 10, maxOpenPositions: 1 },
    },
  },
  {
    name: "EMA Crossover",
    description: "Buy when fast EMA (9) crosses above slow EMA (21). Trend-following strategy on 4h candles.",
    symbol: "ETHUSDT",
    interval: "4h",
    tags: ["EMA", "Trend Following", "Crossover"],
    difficulty: "Beginner",
    code: `// EMA Crossover Strategy
// Buy when fast EMA crosses above slow EMA
// Sell when fast EMA crosses below slow EMA
const fast = indicators.ema_fast;
const slow = indicators.ema_slow;
if (fast !== null && slow !== null) {
  if (fast > slow && portfolio.openPositions.length === 0) return { action: "buy" };
  if (fast < slow && portfolio.openPositions.length > 0) return { action: "sell" };
}
return { action: "hold" };`,
    definition: {
      indicators: [
        { type: "EMA", params: { period: 9 }, outputKey: "ema_fast" },
        { type: "EMA", params: { period: 21 }, outputKey: "ema_slow" },
      ],
      entryConditions: [{ field: "ema_fast", operator: ">", value: 0 }],
      exitConditions: [{ field: "ema_fast", operator: "<", value: 0 }],
      riskManagement: { positionSizePct: 15, stopLossPct: 3, takeProfitPct: 9, maxOpenPositions: 1 },
    },
  },
  {
    name: "Bollinger Band Squeeze",
    description: "Buy when price touches the lower Bollinger Band, sell at the middle band. Works well in ranging markets.",
    symbol: "BTCUSDT",
    interval: "1h",
    tags: ["Bollinger Bands", "Mean Reversion", "Volatility"],
    difficulty: "Intermediate",
    code: `// Bollinger Band Squeeze Strategy
// Buy when price touches lower band, sell at middle band
const upper = indicators.bb_upper;
const middle = indicators.bb_middle;
const lower = indicators.bb_lower;
if (upper !== null && middle !== null && lower !== null) {
  if (candle.close <= lower) return { action: "buy" };
  if (candle.close >= middle && portfolio.openPositions.length > 0) return { action: "sell" };
}
return { action: "hold" };`,
    definition: {
      indicators: [
        { type: "BOLLINGER", params: { period: 20, stdDevMult: 2 }, outputKey: "bb" },
      ],
      entryConditions: [{ field: "bb_lower", operator: ">=", value: 0 }],
      exitConditions: [{ field: "bb_middle", operator: "<=", value: 0 }],
      riskManagement: { positionSizePct: 10, stopLossPct: 4, takeProfitPct: 8, maxOpenPositions: 2 },
    },
  },
  {
    name: "SMA Trend Filter",
    description: "Only buy when price is above the 200 SMA (uptrend). Uses RSI for entry timing. Combines trend + momentum.",
    symbol: "BTCUSDT",
    interval: "1d",
    tags: ["SMA", "RSI", "Trend Filter", "Multi-indicator"],
    difficulty: "Intermediate",
    code: `// SMA Trend Filter + RSI Entry
// Only trade in the direction of the trend (price > SMA200)
// Use RSI for precise entry/exit timing
const sma200 = indicators.sma200;
const rsi = indicators.rsi;
if (sma200 !== null && rsi !== null) {
  const inUptrend = candle.close > sma200;
  if (inUptrend && rsi < 40) return { action: "buy" };
  if (rsi > 65) return { action: "sell" };
}
return { action: "hold" };`,
    definition: {
      indicators: [
        { type: "SMA", params: { period: 200 }, outputKey: "sma200" },
        { type: "RSI", params: { period: 14 }, outputKey: "rsi" },
      ],
      entryConditions: [{ field: "rsi", operator: "<", value: 40 }],
      exitConditions: [{ field: "rsi", operator: ">", value: 65 }],
      riskManagement: { positionSizePct: 20, stopLossPct: 7, takeProfitPct: 21, maxOpenPositions: 1 },
    },
  },
  {
    name: "RSI Divergence Scalper",
    description: "Aggressive RSI scalping on 15m candles. Tight stop-loss, quick take-profit. High frequency, small gains.",
    symbol: "ETHUSDT",
    interval: "15m",
    tags: ["RSI", "Scalping", "High Frequency"],
    difficulty: "Advanced",
    code: `// RSI Scalper - aggressive short-term trading
// Quick entries on RSI extremes with tight risk management
const rsi = indicators.rsi;
if (rsi !== null) {
  if (rsi < 25 && portfolio.openPositions.length === 0) return { action: "buy" };
  if (rsi > 60 && portfolio.openPositions.length > 0) return { action: "sell" };
}
return { action: "hold" };`,
    definition: {
      indicators: [{ type: "RSI", params: { period: 7 }, outputKey: "rsi" }],
      entryConditions: [{ field: "rsi", operator: "<", value: 25 }],
      exitConditions: [{ field: "rsi", operator: ">", value: 60 }],
      riskManagement: { positionSizePct: 5, stopLossPct: 2, takeProfitPct: 4, maxOpenPositions: 3 },
    },
  },
  {
    name: "Triple EMA Momentum",
    description: "Uses 3 EMAs (8, 21, 55) for strong trend confirmation. Only enters when all three are aligned.",
    symbol: "BTCUSDT",
    interval: "4h",
    tags: ["EMA", "Momentum", "Trend Following"],
    difficulty: "Advanced",
    code: `// Triple EMA Momentum Strategy
// All three EMAs must be aligned: fast > medium > slow = strong uptrend
const fast = indicators.ema8;
const medium = indicators.ema21;
const slow = indicators.ema55;
if (fast !== null && medium !== null && slow !== null) {
  const strongUptrend = fast > medium && medium > slow;
  const strongDowntrend = fast < medium && medium < slow;
  if (strongUptrend && portfolio.openPositions.length === 0) return { action: "buy" };
  if (strongDowntrend && portfolio.openPositions.length > 0) return { action: "sell" };
}
return { action: "hold" };`,
    definition: {
      indicators: [
        { type: "EMA", params: { period: 8 }, outputKey: "ema8" },
        { type: "EMA", params: { period: 21 }, outputKey: "ema21" },
        { type: "EMA", params: { period: 55 }, outputKey: "ema55" },
      ],
      entryConditions: [{ field: "ema8", operator: ">", value: 0 }],
      exitConditions: [{ field: "ema8", operator: "<", value: 0 }],
      riskManagement: { positionSizePct: 15, stopLossPct: 5, takeProfitPct: 15, maxOpenPositions: 1 },
    },
  },
]

const difficultyColor: Record<string, string> = {
  Beginner: "bg-green-100 text-green-700",
  Intermediate: "bg-yellow-100 text-yellow-700",
  Advanced: "bg-red-100 text-red-700",
}

export function TemplatesPage() {
  const navigate = useNavigate()
  const { mutate: createStrategy, isPending } = useCreateStrategy()

  const handleUse = (template: Template) => {
    createStrategy(
      {
        name: template.name,
        description: template.description,
        symbol: template.symbol,
        interval: template.interval,
        type: "code",
        code: template.code,
        status: "draft",
        tags: template.tags,
        definition: template.definition,
      },
      {
        onSuccess: (strategy) => navigate(`/app/strategies/${strategy._id}/edit`),
      }
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Strategy Templates</h1>
        <p className="text-gray-500 mt-1">
          Start from a proven template. Clone it to your strategies and customize from there.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {TEMPLATES.map((template) => (
          <Card key={template.name} className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base leading-tight">{template.name}</CardTitle>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${difficultyColor[template.difficulty]}`}>
                  {template.difficulty}
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">{template.description}</p>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
                  <span className="font-medium text-gray-700">{template.symbol}</span>
                  <span>·</span>
                  <span>{template.interval}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {template.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => handleUse(template)}
                  disabled={isPending}
                >
                  <Copy className="w-3.5 h-3.5" />
                  Use Template
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/app/strategies/new`)}
                >
                  <Zap className="w-3.5 h-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
