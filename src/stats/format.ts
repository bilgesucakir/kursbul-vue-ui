import { lang } from '@/i18n'

/** A share between 0 and 1 (or more) as a percentage in the active language: "%12,5" or "12.5%". One decimal at most. */
export function formatPercent(share: number): string {
  const nf = new Intl.NumberFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { style: 'percent', maximumFractionDigits: 1 })
  return nf.format(share)
}

/** A whole number with the thousands separator of the active language ("1.240"). */
export function formatCount(n: number): string {
  return new Intl.NumberFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { maximumFractionDigits: 0 }).format(n)
}
