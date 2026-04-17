import type { EquityPoint } from "../types"
import { lttb } from "./lttb"

const LTTB_THRESHOLD = 500
const LTTB_INPUT_LIMIT = 5000

export interface ChartEquityPoint {
  time: string
  equity: number
  returnPct: number
}

/**
 * Transforms raw equity curve data for chart display.
 * - Computes returnPct per point
 * - Rounds equity and returnPct to 2 decimal places
 * - Applies LTTB downsampling when input length > 5000
 */
export function transformEquityCurveForChart(
  points: EquityPoint[],
  initialCapital: number
): ChartEquityPoint[] {
  const downsampled =
    points.length > LTTB_INPUT_LIMIT ? lttb(points, LTTB_THRESHOLD) : points

  return downsampled.map((p) => ({
    time: p.time,
    equity: Math.round(p.equity * 100) / 100,
    returnPct:
      Math.round(
        ((p.equity - initialCapital) / initialCapital) * 100 * 100
      ) / 100,
  }))
}
