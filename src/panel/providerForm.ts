/**
 * The kurum form (Bilgiler and the create page): state <-> API request, and the checks that mirror the API (doc 15).
 * The API always checks again; these give a clear message next to the field before anything is sent.
 * The update is a FULL REPLACE, so the form keeps every field of the API, also the ones a type does not show,
 * and sends them back as they were.
 */
import type {
  DisabilityApproach,
  DisabilityType,
  Provider,
  ProviderRequest,
  ProviderRole,
  ProviderType,
} from '@/api/types'
import { t } from '@/i18n'
import { canChangeSummaryEmail } from './permissions'
import { emptyHoursForm, hoursToForm, hoursToRequest, validateHours } from './workingHours'
import type { HoursForm } from './workingHours'

export const SOCIAL_KEYS = ['instagram', 'facebook', 'x', 'youtube', 'tiktok', 'linkedin', 'other'] as const
export type SocialKey = (typeof SOCIAL_KEYS)[number]

export const PROVIDER_TYPES: ProviderType[] = ['CLUB', 'SCHOOL', 'MUNICIPALITY', 'INDIVIDUAL']
export const DISABILITY_APPROACHES: DisabilityApproach[] = ['INCLUSIVE', 'DISABILITY_SPECIFIC', 'BOTH']
export const DISABILITY_TYPES: DisabilityType[] = ['PHYSICAL', 'VISUAL', 'HEARING', 'INTELLECTUAL', 'AUTISM_SPECTRUM', 'OTHER']

export const LIMITS = {
  name: 150,
  description: 5000,
  phone: 30,
  email: 254,
  url: 300,
  workingHours: 300,
  activities: 2000,
  staffExperience: 2000,
  disabilityNotes: 2000,
  disabilityOther: 200,
  keyPeople: 20,
  keyPersonName: 150,
  keyPersonTitle: 100,
  maxAge: 120,
  maxAthletes: 1_000_000,
} as const

/** Key people only exist for clubs and schools (API: 400 KEY_PEOPLE_NOT_ALLOWED otherwise). */
export function allowsKeyPeople(type: ProviderType): boolean {
  return type === 'CLUB' || type === 'SCHOOL'
}

export interface KeyPersonForm {
  /** A stable key for the list in the template (not sent). */
  key: number
  name: string
  title: string
  phone: string
  email: string
}

export interface ProviderForm {
  providerType: ProviderType
  name: string
  description: string
  phone: string
  email: string
  website: string
  social: Record<SocialKey, string>
  /** The seven days and the holiday flag (see workingHours.ts). `hours.enabled` false = nothing to send. */
  hours: HoursForm
  /** The optional note next to the hours ("Ek not"). */
  workingHoursText: string
  ageMin: string
  ageMax: string
  activitiesText: string
  activeAthleteCount: string
  /** '' = not answered, 'yes' or 'no' (a select, so "not answered" is possible). */
  worksWithDisabilities: '' | 'yes' | 'no'
  disabilityApproach: '' | DisabilityApproach
  disabilityTypes: DisabilityType[]
  disabilityOtherText: string
  staffExperienceText: string
  disabilityNotes: string
  keyPeople: KeyPersonForm[]
  monthlySummaryEmail: boolean
}

let keySeed = 0
export const nextKey = (): number => ++keySeed

export function emptyKeyPerson(): KeyPersonForm {
  return { key: nextKey(), name: '', title: '', phone: '', email: '' }
}

export function emptyProviderForm(type: ProviderType = 'CLUB'): ProviderForm {
  return {
    providerType: type,
    name: '',
    description: '',
    phone: '',
    email: '',
    website: '',
    social: { instagram: '', facebook: '', x: '', youtube: '', tiktok: '', linkedin: '', other: '' },
    hours: emptyHoursForm(),
    workingHoursText: '',
    ageMin: '',
    ageMax: '',
    activitiesText: '',
    activeAthleteCount: '',
    worksWithDisabilities: '',
    disabilityApproach: '',
    disabilityTypes: [],
    disabilityOtherText: '',
    staffExperienceText: '',
    disabilityNotes: '',
    keyPeople: [],
    monthlySummaryEmail: true,
  }
}

const str = (v: string | null | undefined): string => v ?? ''
const num = (v: number | null | undefined): string => (v === null || v === undefined ? '' : String(v))

export function providerToForm(p: Provider): ProviderForm {
  const f = emptyProviderForm(p.providerType)
  f.name = p.name
  f.description = str(p.description)
  f.phone = str(p.phone)
  f.email = str(p.email)
  f.website = str(p.website)
  for (const k of SOCIAL_KEYS) f.social[k] = str(p.socialLinks?.[k])
  f.hours = hoursToForm(p.workingHours)
  f.workingHoursText = str(p.workingHoursText)
  f.ageMin = num(p.ageMin)
  f.ageMax = num(p.ageMax)
  f.activitiesText = str(p.activitiesText)
  f.activeAthleteCount = num(p.activeAthleteCount)
  f.worksWithDisabilities = p.worksWithDisabilities === true ? 'yes' : p.worksWithDisabilities === false ? 'no' : ''
  f.disabilityApproach = p.disabilityApproach ?? ''
  f.disabilityTypes = [...(p.disabilityTypes ?? [])]
  f.disabilityOtherText = str(p.disabilityOtherText)
  f.staffExperienceText = str(p.staffExperienceText)
  f.disabilityNotes = str(p.disabilityNotes)
  f.keyPeople = (p.keyPeople ?? []).map((k) => ({
    key: nextKey(),
    name: k.name,
    title: str(k.title),
    phone: str(k.phone),
    email: str(k.email),
  }))
  f.monthlySummaryEmail = p.monthlySummaryEmail
  return f
}

const orNull = (v: string): string | null => (v.trim() ? v.trim() : null)
const intOrNull = (v: string): number | null => (v.trim() ? Number(v.trim()) : null)

/**
 * The request. `version` is sent on update only. Staff never send `monthlySummaryEmail` (the API refuses a changed value
 * with 403 OWNER_ONLY, and leaving it out keeps it).
 */
export function formToRequest(f: ProviderForm, opts: { version?: number; role?: ProviderRole | null; includeAll?: boolean } = {}): ProviderRequest {
  const works = f.worksWithDisabilities === 'yes' ? true : f.worksWithDisabilities === 'no' ? false : null
  const social: Record<string, string> = {}
  for (const k of SOCIAL_KEYS) if (f.social[k].trim()) social[k] = f.social[k].trim()
  const req: ProviderRequest = {
    providerType: f.providerType,
    name: f.name.trim(),
    description: orNull(f.description),
    phone: orNull(f.phone),
    email: orNull(f.email)?.toLowerCase() ?? null,
    website: orNull(f.website),
    socialLinks: social,
    workingHoursText: orNull(f.workingHoursText),
    ageMin: intOrNull(f.ageMin),
    ageMax: intOrNull(f.ageMax),
    activitiesText: orNull(f.activitiesText),
    activeAthleteCount: intOrNull(f.activeAthleteCount),
    worksWithDisabilities: works,
    // Disability details without "yes" are refused (DISABILITY_INFO_INCONSISTENT): send them only for "yes".
    disabilityApproach: works ? f.disabilityApproach || null : null,
    disabilityTypes: works ? f.disabilityTypes : [],
    disabilityOtherText: works && f.disabilityTypes.includes('OTHER') ? orNull(f.disabilityOtherText) : null,
    staffExperienceText: orNull(f.staffExperienceText),
    disabilityNotes: orNull(f.disabilityNotes),
    keyPeople: allowsKeyPeople(f.providerType)
      ? f.keyPeople.map((k) => ({
          name: k.name.trim(),
          title: orNull(k.title),
          phone: orNull(k.phone),
          email: orNull(k.email)?.toLowerCase() ?? null,
        }))
      : [],
  }
  // Left out (not null) while the kurum has no hours and added none: the API then keeps what it has.
  const hours = hoursToRequest(f.hours)
  if (hours) req.workingHours = hours
  if (opts.version !== undefined) req.version = opts.version
  if (opts.includeAll || canChangeSummaryEmail(opts.role)) req.monthlySummaryEmail = f.monthlySummaryEmail
  return req
}

// ---- checks ----

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
/** http(s) with a host, no spaces, no user:pass@, ASCII only (API: 400 INVALID_URL). */
export function isValidUrl(value: string): boolean {
  const v = value.trim()
  if (!v || v.length > LIMITS.url || /\s/.test(v) || /[^\x21-\x7e]/.test(v)) return false
  try {
    const u = new URL(v)
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname && !u.username && !u.password
  } catch {
    return false
  }
}

function tooLong(v: string, max: number): string | null {
  return v.length > max ? t.validation.maxLength(max) : null
}

function checkWholeNumber(v: string, min: number, max: number): string | null {
  const s = v.trim()
  if (!s) return null
  if (!/^\d+$/.test(s)) return t.validation.wholeNumber(min, max)
  const n = Number(s)
  return n < min || n > max ? t.validation.wholeNumber(min, max) : null
}

export type ProviderErrors = Partial<Record<string, string>>

/** Where the wrong fields are: field name -> message. An empty object means the form can be sent. */
export function validateProvider(f: ProviderForm): ProviderErrors {
  const e: ProviderErrors = {}
  const set = (k: string, m: string | null) => {
    if (m) e[k] = m
  }
  set('name', f.name.trim() ? tooLong(f.name.trim(), LIMITS.name) : t.validation.required)

  const phone = f.phone.trim()
  const email = f.email.trim()
  if (!phone && !email) {
    e.phone = t.validation.contactRequired
    e.email = t.validation.contactRequired
  }
  set('phone', e.phone ?? (phone.length > LIMITS.phone ? t.validation.maxLength(LIMITS.phone) : null))
  if (email && (email.length > LIMITS.email || !EMAIL_RE.test(email))) e.email = t.validation.emailInvalid

  if (f.website.trim() && !isValidUrl(f.website)) e.website = t.validation.urlInvalid
  for (const k of SOCIAL_KEYS) if (f.social[k].trim() && !isValidUrl(f.social[k])) e[`social.${k}`] = t.validation.urlInvalid

  set('description', tooLong(f.description, LIMITS.description))
  set('workingHoursText', tooLong(f.workingHoursText, LIMITS.workingHours))
  for (const [k, m] of Object.entries(validateHours(f.hours))) set(`hours.${k}`, m ?? null)
  set('activitiesText', tooLong(f.activitiesText, LIMITS.activities))
  set('staffExperienceText', tooLong(f.staffExperienceText, LIMITS.staffExperience))
  set('disabilityNotes', tooLong(f.disabilityNotes, LIMITS.disabilityNotes))

  set('ageMin', checkWholeNumber(f.ageMin, 0, LIMITS.maxAge))
  set('ageMax', checkWholeNumber(f.ageMax, 0, LIMITS.maxAge))
  if (!e.ageMin && !e.ageMax && f.ageMin.trim() && f.ageMax.trim() && Number(f.ageMin) > Number(f.ageMax)) e.ageMax = t.validation.ageRange
  set('activeAthleteCount', checkWholeNumber(f.activeAthleteCount, 0, LIMITS.maxAthletes))

  if (f.worksWithDisabilities === 'yes') {
    if (!f.disabilityApproach) e.disabilityApproach = t.validation.disabilityApproachRequired
    if (f.disabilityTypes.length === 0) e.disabilityTypes = t.validation.disabilityTypesRequired
    if (f.disabilityTypes.includes('OTHER')) {
      const o = f.disabilityOtherText.trim()
      set('disabilityOtherText', o ? tooLong(o, LIMITS.disabilityOther) : t.validation.disabilityOtherRequired)
    }
  }

  if (allowsKeyPeople(f.providerType)) {
    if (f.keyPeople.length > LIMITS.keyPeople) e.keyPeople = t.validation.keyPeopleMax(LIMITS.keyPeople)
    f.keyPeople.forEach((k, i) => {
      const n = k.name.trim()
      set(`keyPeople.${i}.name`, n ? tooLong(n, LIMITS.keyPersonName) : t.validation.required)
      set(`keyPeople.${i}.title`, tooLong(k.title.trim(), LIMITS.keyPersonTitle))
      set(`keyPeople.${i}.phone`, tooLong(k.phone.trim(), LIMITS.phone))
      if (k.email.trim() && (k.email.trim().length > LIMITS.email || !EMAIL_RE.test(k.email.trim()))) e[`keyPeople.${i}.email`] = t.validation.emailInvalid
    })
  }
  return e
}

/** The create page asks for less: type, name and a way to reach the kurum (phone or email). */
export function validateNewProvider(f: ProviderForm): ProviderErrors {
  const all = validateProvider(f)
  const keep = ['name', 'phone', 'email']
  return Object.fromEntries(Object.entries(all).filter(([k]) => keep.includes(k)))
}

/** Which form field an API error code belongs to, so the message sits next to the field (and is linked to it). */
export function fieldForProviderErrorCode(code: string): string | null {
  switch (code) {
    case 'CONTACT_REQUIRED':
    case 'INVALID_PHONE':
      return 'phone'
    case 'INVALID_URL':
      return 'website'
    case 'INVALID_AGE_RANGE':
      return 'ageMax'
    case 'WORKING_HOURS_INVALID':
      return 'hours'
    case 'DISABILITY_APPROACH_REQUIRED':
      return 'disabilityApproach'
    case 'DISABILITY_TYPES_REQUIRED':
      return 'disabilityTypes'
    case 'DISABILITY_OTHER_TEXT_REQUIRED':
      return 'disabilityOtherText'
    case 'KEY_PEOPLE_NOT_ALLOWED':
      return 'keyPeople'
    default:
      return null
  }
}
