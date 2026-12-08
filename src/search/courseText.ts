/**
 * The short texts of a course row: price and discount, distance, schedule, ages, place. Pure functions over the card;
 * they read the active language through `t`, so they follow the language switch. User-written texts are never changed here
 * (they are shown as text by the templates).
 */
import type { BillingPeriod, CourseCard, DiscountType, ScheduleSlot } from '@/api/types'
import { formatLira } from '@/format'
import { lang, t } from '@/i18n'

export interface PriceFields {
  free: boolean
  priceAmount: number | null
  billingPeriod: BillingPeriod | null
  hasActiveDiscount: boolean
  discountType: DiscountType | null
  discountValue: number | null
  discountedPriceAmount: number | null
  discountEndsAt: string | null
}

export interface PriceView {
  free: boolean
  /** The real price, struck through when a discount is on; null when the course has no price to show. */
  old: string | null
  /** The price to pay now (the discounted one, or the real one without a discount). */
  now: string | null
  /** "/ ay", "/ ders"... */
  unit: string
  /** "%10 indirim" or "150 TL indirim". */
  discount: string | null
  /** "31 Ocak'a kadar". */
  until: string | null
}

const locale = (): string => (lang.value === 'en' ? 'en-GB' : 'tr-TR')

/** "10", "12,5": a percentage without trailing zeros. */
function plain(n: number): string {
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(n)
}

/** "31 Ocak'a kadar" from a date-only value; null for anything that is not a date. */
export function untilText(iso: string | null): string | null {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null
  if (!m) return null
  const month = Number(m[2]) - 1
  const name = t.search.untilMonths[month]
  return name ? t.search.until(Number(m[3]), name) : null
}

export function priceView(c: PriceFields): PriceView {
  const unit = c.billingPeriod ? (t.courses.perUnit[c.billingPeriod] ?? '') : ''
  if (c.free) return { free: true, old: null, now: null, unit: '', discount: null, until: null }
  if (c.priceAmount === null) return { free: false, old: null, now: null, unit: '', discount: null, until: null }
  const real = formatLira(c.priceAmount)
  if (c.hasActiveDiscount && c.discountedPriceAmount !== null) {
    let discount: string | null = null
    if (c.discountType === 'PERCENT' && c.discountValue !== null) discount = t.search.percentOff(plain(c.discountValue))
    else if (c.discountType === 'AMOUNT' && c.discountValue !== null) discount = t.search.amountOff(formatLira(c.discountValue))
    return { free: false, old: real, now: formatLira(c.discountedPriceAmount), unit, discount, until: untilText(c.discountEndsAt) }
  }
  return { free: false, old: null, now: real, unit, discount: null, until: null }
}

/** "1,2 km", "800 m"; empty when the distance is not known. */
export function distanceText(km: number | null): string {
  if (km === null || !Number.isFinite(km) || km < 0) return ''
  if (km < 1) return t.search.meters(Math.round(km * 1000))
  return t.search.kmAway(new Intl.NumberFormat(locale(), { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(km))
}

const hhmm = (v: string): string => v.slice(0, 5)

/**
 * "Salı, Perşembe 17:00–18:00": the days that share the same time are one entry. A group of one or two days uses the full
 * day names, more days the short ones. At most `maxGroups` entries are given; `more` is how many were left out.
 */
export function scheduleSummary(slots: ScheduleSlot[], maxGroups = 2): { groups: string[]; more: number } {
  const byTime = new Map<string, number[]>()
  for (const s of [...slots].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))) {
    if (s.dayOfWeek < 1 || s.dayOfWeek > 7) continue
    const key = `${hhmm(s.startTime)}–${hhmm(s.endTime)}`
    const days = byTime.get(key) ?? []
    if (!days.includes(s.dayOfWeek)) days.push(s.dayOfWeek)
    byTime.set(key, days)
  }
  const all = [...byTime.entries()].map(([time, days]) => {
    const names = days.map((d) => (days.length <= 2 ? t.courses.days[d - 1] : t.search.daysShort[d - 1]))
    return `${names.join(', ')} ${time}`
  })
  return { groups: all.slice(0, maxGroups), more: Math.max(0, all.length - maxGroups) }
}

/** "8–12 yaş" for most courses, the grades for Eğitim; empty when the course gives neither. */
export function agesText(c: Pick<CourseCard, 'type' | 'ageMin' | 'ageMax' | 'gradeMin' | 'gradeMax' | 'allGradeLevels'>): string {
  if (c.type === 'EDUCATION') return t.search.gradeRange(c.gradeMin, c.gradeMax, c.allGradeLevels)
  return t.search.ageRange(c.ageMin, c.ageMax)
}

/** The branch name in the active language, or the one the kurum typed. */
export function branchText(c: Pick<CourseCard, 'branch' | 'customBranchName'>): string {
  if (c.branch) return lang.value === 'en' ? c.branch.nameEn : c.branch.nameTr
  return c.customBranchName ?? ''
}

/** "Kadıköy" for a venue course; "Çevrimiçi", "Açık havada"... for the others, with the district when the card has one. */
export function placeText(c: Pick<CourseCard, 'locationMode' | 'districtName'>): string[] {
  const mode = t.search.modes[c.locationMode] ?? ''
  return [mode, c.districtName ?? ''].filter((x) => x !== '')
}

/** Seconds to wait as words: "30 saniye", "2 dakika"; "biraz" when the server gave no time. */
export function waitInWords(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return t.search.waitSome
  if (seconds < 60) return t.search.waitSeconds(Math.ceil(seconds))
  return t.search.waitMinutes(Math.ceil(seconds / 60))
}
