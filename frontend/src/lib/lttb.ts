import type { EquityPoint } from "../types"

/**
 * Largest-Triangle-Three-Buckets (LTTB) downsampling algorithm.
 * Reduces a series of EquityPoints to ~threshold points while preserving visual shape.
 *
 * @param points - Input data points
 * @param threshold - Target number of output points
 * @returns Downsampled array of EquityPoints
 */
export function lttb(points: EquityPoint[], threshold: number): EquityPoint[] {
  if (points.length <= threshold) return points
  if (threshold < 3) return [points[0], points[points.length - 1]]

  const sampled: EquityPoint[] = []
  const bucketSize = (points.length - 2) / (threshold - 2)

  // Always include first point
  sampled.push(points[0])

  let a = 0 // index of last selected point

  for (let i = 0; i < threshold - 2; i++) {
    // Calculate point average for next bucket (look-ahead)
    const avgRangeStart = Math.floor((i + 1) * bucketSize) + 1
    const avgRangeEnd = Math.min(
      Math.floor((i + 2) * bucketSize) + 1,
      points.length
    )

    let avgX = 0
    let avgY = 0
    const avgRangeLength = avgRangeEnd - avgRangeStart

    for (let j = avgRangeStart; j < avgRangeEnd; j++) {
      avgX += new Date(points[j].time).getTime()
      avgY += points[j].equity
    }
    avgX /= avgRangeLength
    avgY /= avgRangeLength

    // Current bucket range
    const rangeStart = Math.floor(i * bucketSize) + 1
    const rangeEnd = Math.min(Math.floor((i + 1) * bucketSize) + 1, points.length)

    const pointAX = new Date(points[a].time).getTime()
    const pointAY = points[a].equity

    let maxArea = -1
    let maxAreaPoint = points[rangeStart]

    for (let j = rangeStart; j < rangeEnd; j++) {
      const pointX = new Date(points[j].time).getTime()
      const pointY = points[j].equity

      // Triangle area (using cross product)
      const area = Math.abs(
        (pointAX - avgX) * (pointY - pointAY) -
        (pointAX - pointX) * (avgY - pointAY)
      ) * 0.5

      if (area > maxArea) {
        maxArea = area
        maxAreaPoint = points[j]
        a = j
      }
    }

    sampled.push(maxAreaPoint)
  }

  // Always include last point
  sampled.push(points[points.length - 1])

  return sampled
}
