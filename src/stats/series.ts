import type { FunnelSeriesPoint } from '@/api/stats'

export interface Bar {
  /** The first day of the bucket ("yyyy-MM-dd"). */
  start: string
  value: number
  /** Position and size in the SVG box. */
  x: number
  y: number
  w: number
  h: number
}

/** Applications per bucket in time order. */
export const applicationPoints = (series: FunnelSeriesPoint[]): { start: string; value: number }[] =>
  [...series].sort((a, b) => a.bucketStart.localeCompare(b.bucketStart)).map((p) => ({ start: p.bucketStart, value: p.numbers.applications }))

/** The biggest value, at least 1, so an all-zero chart has a scale. */
export const chartMax = (values: number[]): number => Math.max(1, ...values)

/** Thin bars in a width x height box; every bar has the same slot, the bar fills 60% of it. A zero bar gets no height. */
export function layoutBars(points: { start: string; value: number }[], width: number, height: number): Bar[] {
  if (points.length === 0) return []
  const max = chartMax(points.map((p) => p.value))
  const slot = width / points.length
  const w = Math.min(24, slot * 0.6)
  return points.map((p, i) => {
    const h = Math.round((p.value / max) * height * 100) / 100
    return { start: p.start, value: p.value, x: Math.round((i * slot + (slot - w) / 2) * 100) / 100, y: Math.round((height - h) * 100) / 100, w, h }
  })
}
