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
