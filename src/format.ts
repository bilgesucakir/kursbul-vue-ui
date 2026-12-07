import { lang } from '@/i18n'

/** "6 Aralık 2026 14:30" in the active language. Returns an empty string for an unreadable value. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { dateStyle: 'long', timeStyle: 'short' }).format(d)
}

/** "6 Aralık 2026" in the active language. Returns an empty string for an unreadable value. */
export function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { dateStyle: 'long' }).format(d)
}

/** "1.200 TL", "1.080,50 TL": the amount in Turkish lira, no decimals when it is a whole number. */
export function formatLira(amount: number): string {
  const nf = new Intl.NumberFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
  return `${nf.format(amount)} TL`
}

/** "bugün", "2 gün önce", "geçen hafta", "3 ay önce" in the active language. Empty for an unreadable value. */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const rtf = new Intl.RelativeTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { numeric: 'auto' })
  const days = Math.floor((now.getTime() - d.getTime()) / 86_400_000)
  if (days < 1) return rtf.format(0, 'day')
  if (days < 7) return rtf.format(-days, 'day')
  if (days < 30) return rtf.format(-Math.floor(days / 7), 'week')
  if (days < 365) return rtf.format(-Math.floor(days / 30), 'month')
  return rtf.format(-Math.floor(days / 365), 'year')
}

/** Today as "yyyy-MM-dd" in the browser's own time zone (for comparing with a date field). */
export function todayIso(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}
