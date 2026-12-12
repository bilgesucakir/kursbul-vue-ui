import { lang } from '@/i18n'

/**
 * Whole-number ticks for a count axis: 0 up to the first "nice" step multiple that covers `max`, at most 5 ticks.
 * Counts are integers, so the step is never below 1 (a max of 1 gives just 0 and 1).
 */
export function niceTicks(max: number): number[] {
  const top = Math.max(1, Math.ceil(Number.isFinite(max) ? max : 1))
  let step = 1
  for (let pow = 1; ; pow *= 10) {
    const found = [1, 2, 5, 10].map((m) => m * pow).find((s) => Math.ceil(top / s) <= 4)
    if (found) {
      step = found
      break
    }
  }
  const ticks: number[] = []
  for (let v = 0; v < top + step; v += step) {
    ticks.push(v)
    if (v >= top) break
  }
  return ticks
}

/**
 * Show every nth label so neighbours do not touch: n is the smallest whole number with
 * n * slotWidth >= labelWidth + gap. Always at least 1.
 */
export function labelStep(slotWidth: number, labelWidth: number, gap = 8): number {
  if (!(slotWidth > 0)) return 1
  return Math.max(1, Math.ceil((labelWidth + gap) / slotWidth))
}

/** Indexes whose label is drawn. Counted from the first bucket. */
export function labelIndexes(count: number, step: number): number[] {
  const out: number[] = []
  for (let i = 0; i < count; i += Math.max(1, step)) out.push(i)
  return out
}

const parts = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? { y: Number(m[1]), mo: Number(m[2]) - 1, d: Number(m[3]) } : null
}

const monthShort = (mo: number): string =>
  new Intl.DateTimeFormat(lang.value === 'en' ? 'en-US' : 'tr-TR', { month: 'short' }).format(new Date(2026, mo, 1)).replace('.', '')

/** "30 Kas" / "30 Nov"; a monthly bucket is just the month ("Kas" / "Nov"). Empty for an unreadable date. */
export function shortDay(iso: string, monthly = false): string {
  const p = parts(iso)
  if (!p) return ''
  return monthly ? monthShort(p.mo) : `${p.d} ${monthShort(p.mo)}`
}

/** "7 Ara 2026" / "7 Dec 2026"; a monthly bucket is "Ara 2026" / "Dec 2026". */
export function shortDayYear(iso: string, monthly = false): string {
  const p = parts(iso)
  if (!p) return ''
  return `${shortDay(iso, monthly)} ${p.y}`
}
