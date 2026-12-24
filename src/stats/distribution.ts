import type { Distribution, PrivateBucket, PrivateCount } from '@/api/stats'

export interface BarRow {
  key: string
  label: string
  /** Null when the API hid it (fewer than 5 people). */
  value: number | null
  hidden: boolean
}

/** "6–9", "12" or "18+" for an ordered range. */
export function bucketRange(b: Pick<PrivateBucket, 'from' | 'to'>): string {
  if (b.to === null) return `${b.from}+`
  return b.to === b.from ? String(b.from) : `${b.from}–${b.to}`
}

/** A count the API did not hide. */
export const shownCount = (c: PrivateCount): number | null => (c.suppressed || c.count === null ? null : c.count)

export const isHidden = (c: { count: number | null; suppressed: boolean }): boolean => c.suppressed || c.count === null

/** Rows for a bar list from a distribution; hidden buckets stay in their place with no number. */
export function distributionRows(d: Distribution | null | undefined, label: (range: string) => string): BarRow[] {
  if (!d) return [] // the API sends null when it does not apply (grades for a kurum without Eğitim)
  return d.buckets.map((b) => ({ key: `${b.from}-${b.to ?? ''}`, label: label(bucketRange(b)), value: isHidden(b) ? null : b.count, hidden: isHidden(b) }))
}

/** Rows from labelled counts (gender, branches, days). */
export function countRows(items: { key: string; label: string; count: PrivateCount }[]): BarRow[] {
  return items.map((i) => ({ key: i.key, label: i.label, value: shownCount(i.count), hidden: isHidden(i.count) }))
}

/** Bar widths 0 to 100 against the biggest shown value. */
export function barWidths(rows: BarRow[]): number[] {
  const max = Math.max(0, ...rows.map((r) => r.value ?? 0))
  return rows.map((r) => (r.value && max > 0 ? Math.max(2, Math.round((r.value / max) * 100)) : 0))
}

/** Nothing worth a chart: no bucket at all, or every one hidden. */
export const nothingToShow = (rows: BarRow[]): boolean => rows.every((r) => r.hidden || !r.value)
