import type { AdminPromotion, AdminPromotionRequest } from '@/api/adminTypes'

/** What the promotion form holds while the admin types: strings and day / time parts (our own pickers), converted on send. */
export interface PromotionForm {
  sponsorName: string
  titleTr: string
  titleEn: string
  bodyTr: string
  bodyEn: string
  code: string
  url: string
  startsDay: string
  startsTime: string
  endsDay: string
  endsTime: string
  sortOrder: string
}

export type PromotionField = keyof PromotionForm | 'period'

export const LIMITS = { sponsorName: 100, titleTr: 100, titleEn: 100, bodyTr: 1000, bodyEn: 1000, code: 40, url: 300 } as const

export function emptyForm(): PromotionForm {
  return { sponsorName: '', titleTr: '', titleEn: '', bodyTr: '', bodyEn: '', code: '', url: '', startsDay: '', startsTime: '00:00', endsDay: '', endsTime: '23:30', sortOrder: '0' }
}

const p2 = (n: number) => String(n).padStart(2, '0')

/** An instant as the local day ("yyyy-mm-dd") and time ("HH:mm") the pickers show. */
export function splitInstant(iso: string): { day: string; time: string } {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { day: '', time: '' }
  return { day: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, time: `${p2(d.getHours())}:${p2(d.getMinutes())}` }
}

/** A picked local day and time as an instant (ISO, UTC), or null when one is missing. */
export function joinInstant(day: string, time: string): string | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  const tm = /^(\d{2}):(\d{2})$/.exec(time)
  if (!dm || !tm) return null
  const d = new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2]), 0, 0)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export function formFromPromotion(p: AdminPromotion): PromotionForm {
  const s = splitInstant(p.startsAt)
  const e = splitInstant(p.endsAt)
  return {
    sponsorName: p.sponsorName,
    titleTr: p.titleTr,
    titleEn: p.titleEn,
    bodyTr: p.bodyTr ?? '',
    bodyEn: p.bodyEn ?? '',
    code: p.code ?? '',
    url: p.url ?? '',
    startsDay: s.day,
    startsTime: s.time,
    endsDay: e.day,
    endsTime: e.time,
    sortOrder: String(p.sortOrder),
  }
}

/** True for an absolute https address with a host, no spaces and no user:password@ (the API's rule, INVALID_URL). */
export function isHttpsUrl(value: string): boolean {
  if (/\s/.test(value)) return false
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && u.hostname !== '' && u.username === '' && u.password === '' && /^https:\/\//i.test(value)
  } catch {
    return false
  }
}

export type PromotionError = 'sponsorRequired' | 'titleTrRequired' | 'titleEnRequired' | 'tooLong' | 'codeFormat' | 'urlHttps' | 'startRequired' | 'endRequired' | 'periodOrder' | 'sortRange'

/** Field-by-field problems of the form; an empty object means it can be sent. */
export function validateForm(f: PromotionForm): Partial<Record<PromotionField, PromotionError>> {
  const errors: Partial<Record<PromotionField, PromotionError>> = {}
  const text = (k: 'sponsorName' | 'titleTr' | 'titleEn', required: PromotionError): void => {
    const v = f[k].trim()
    if (!v) errors[k] = required
    else if (Array.from(v).length > LIMITS[k]) errors[k] = 'tooLong'
  }
  text('sponsorName', 'sponsorRequired')
  text('titleTr', 'titleTrRequired')
  text('titleEn', 'titleEnRequired')
  for (const k of ['bodyTr', 'bodyEn'] as const) if (Array.from(f[k].trim()).length > LIMITS[k]) errors[k] = 'tooLong'
  const code = f.code.trim()
  if (code) {
    if (code.length > LIMITS.code) errors.code = 'tooLong'
    else if (!/^[A-Za-z0-9._-]+$/.test(code)) errors.code = 'codeFormat'
  }
  const url = f.url.trim()
  if (url) {
    if (url.length > LIMITS.url) errors.url = 'tooLong'
    else if (!isHttpsUrl(url)) errors.url = 'urlHttps'
  }
  const starts = joinInstant(f.startsDay, f.startsTime)
  const ends = joinInstant(f.endsDay, f.endsTime)
  if (!starts) errors.startsDay = 'startRequired'
  if (!ends) errors.endsDay = 'endRequired'
  if (starts && ends && new Date(ends).getTime() <= new Date(starts).getTime()) errors.endsDay = 'periodOrder'
  const order = f.sortOrder.trim()
  if (!/^\d{1,4}$/.test(order)) errors.sortOrder = 'sortRange'
  return errors
}

/** The request body from a valid form. `status` is left out to keep the current one. */
export function toRequest(f: PromotionForm, status?: 'DRAFT' | 'ACTIVE'): AdminPromotionRequest {
  return {
    sponsorName: f.sponsorName.trim(),
    titleTr: f.titleTr.trim(),
    titleEn: f.titleEn.trim(),
    bodyTr: f.bodyTr.trim() || null,
    bodyEn: f.bodyEn.trim() || null,
    code: f.code.trim() || null,
    url: f.url.trim() || null,
    startsAt: joinInstant(f.startsDay, f.startsTime)!,
    endsAt: joinInstant(f.endsDay, f.endsTime)!,
    sortOrder: Number(f.sortOrder.trim()),
    ...(status ? { status } : {}),
  }
}
