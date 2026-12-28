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

/** A date-only value ("2026-12-07") as a day in the active language. Read as a local day, so no time zone moves it. Empty for an unreadable value. */
export function formatDay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return ''
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return new Intl.DateTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { dateStyle: 'long' }).format(d)
}

/** A date-only value as "07.12.2026", the same in both languages. Empty for an unreadable value. */
export function formatDayShort(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${m[3]}.${m[2]}.${m[1]}` : ''
}

/** The month of a date-only value ("Ocak 2027"). Empty for an unreadable value. */
export function formatMonth(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return ''
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1)
  return new Intl.DateTimeFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { month: 'long', year: 'numeric' }).format(d)
}

/** Two whole months: "Mart – Mayıs 2026", "Eylül 2026 – Ocak 2027", one month "Mart 2026". Empty when a day is not a day. */
export function formatMonths(start: string, end: string): string {
  const [from, to] = [formatMonth(start), formatMonth(end)]
  if (!from || !to) return ''
  if (from === to) return from
  return `${start.slice(0, 4) === end.slice(0, 4) ? from.slice(0, from.lastIndexOf(' ')) : from} – ${to}`
}

/** "1.200 TL", "1.080,50 TL": the amount in Turkish lira, no decimals when it is a whole number, two when it is not. */
export function formatLira(amount: number): string {
  const decimals = Number.isInteger(amount) ? 0 : 2
  const nf = new Intl.NumberFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { minimumFractionDigits: decimals, maximumFractionDigits: 2 })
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

/** A Turkish phone as the API stores it ("+905321234567") in the usual groups: "+90 532 123 45 67". Anything else is shown as it is. */
export function formatPhone(phone: string): string {
  const m = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(phone.trim())
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone
}
