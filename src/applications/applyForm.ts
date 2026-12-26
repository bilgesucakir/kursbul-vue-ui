/**
 * The pure logic of the application form (docs/tabs/my-applications.md section 3, API doc 19 "Submitting"): the day of
 * applying in Turkish time, age, which blocks apply to which course, the checks said at the field before sending,
 * the request (blocks that do not apply are never sent) and which field an API error code belongs to.
 * Nothing here stores, logs or keeps a draft: health and children's data stay in the open form only.
 */
import type {
  Account,
  ApplicationRelationship,
  ApplicationRequest,
  CourseGender,
  CourseType,
  Gender,
  GuardianRelationship,
  LegalVersions,
  PublicCourse,
} from '@/api/types'
import { t } from '@/i18n'
import { checkName, normalizeName } from '@/validation'
import { turkishNow } from '@/panel/attendanceTime'

export const APPLY_LIMITS = { notes: 2000, supportText: 1000, phone: 30, heightMin: 50, heightMax: 250, weightMin: 10, weightMax: 300 } as const
export const RELATIONSHIPS: ApplicationRelationship[] = ['SELF', 'CHILD', 'OTHER']
export const GUARDIAN_RELATIONSHIPS: GuardianRelationship[] = ['MOTHER', 'FATHER', 'LEGAL_GUARDIAN']
export const GENDERS: Gender[] = ['FEMALE', 'MALE']
export const GRADES = Array.from({ length: 13 }, (_, i) => i + 1)

// ---- the day of applying and the age on it ----

/** Today as "yyyy-MM-dd" on the Turkish clock (Europe/Istanbul, UTC+3 all year), which is the day the API counts the age on. */
export const istanbulToday = (now: Date = new Date()): string => turkishNow(now).date

function parseDay(value: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const check = new Date(Date.UTC(y, mo - 1, d))
  return check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1 && check.getUTCDate() === d ? [y, mo, d] : null
}

/** Whole years on `today` (both "yyyy-MM-dd"). Null when either is not a real day or the birth date lies after today. */
export function ageOn(birthDate: string, today: string): number | null {
  const b = parseDay(birthDate)
  const n = parseDay(today)
  if (!b || !n) return null
  let age = n[0] - b[0]
  if (n[1] < b[1] || (n[1] === b[1] && n[2] < b[2])) age -= 1
  return age < 0 ? null : age
}

export const isUnder18 = (birthDate: string, today: string): boolean => {
  const age = ageOn(birthDate, today)
  return age !== null && age < 18
}

// ---- what the course asks ----

/** The fields of a public course that decide what the form asks. */
export type CourseRules = Pick<
  PublicCourse,
  'id' | 'type' | 'ageMin' | 'ageMax' | 'gradeMin' | 'gradeMax' | 'allGradeLevels' | 'gender' | 'healthWarnings' | 'healthReportRequired'
>

/** Eğitim asks the grade (required) and never looks at the age; every other type checks the age. */
export const asksGrade = (type: CourseType): boolean => type === 'EDUCATION'
/** Height and weight are SPORTS only. */
export const asksBody = (type: CourseType): boolean => type === 'SPORTS'
export const genderRule = (c: Pick<CourseRules, 'type' | 'gender'>): Exclude<CourseGender, 'ALL'> | null =>
  c.type === 'SPORTS' && (c.gender === 'MALE' || c.gender === 'FEMALE') ? c.gender : null
export const hasWarnings = (c: Pick<CourseRules, 'healthWarnings'>): boolean => !!c.healthWarnings && c.healthWarnings.trim() !== ''

// ---- the form ----

export interface ApplyForm {
  relationship: ApplicationRelationship
  firstName: string
  lastName: string
  birthDate: string
  gender: Gender | ''
  phone: string
  grade: string
  guardianFirstName: string
  guardianLastName: string
  guardianPhone: string
  guardianRelationship: GuardianRelationship | ''
  notes: string
  height: string
  weight: string
  hasSupportNeeds: boolean
  supportNeedsText: string
  privacyConsent: boolean
  guardianConsent: boolean
  healthConsent: boolean
  warningsAck: boolean
}

export type ApplyField =
  | 'relationship'
  | 'firstName'
  | 'lastName'
  | 'birthDate'
  | 'gender'
  | 'phone'
  | 'grade'
  | 'guardianFirstName'
  | 'guardianLastName'
  | 'guardianPhone'
  | 'guardianRelationship'
  | 'notes'
  | 'height'
  | 'weight'
  | 'supportNeedsText'
  | 'privacyConsent'
  | 'guardianConsent'
  | 'healthConsent'
  | 'warningsAck'
export type ApplyErrors = Partial<Record<ApplyField, string>>

export function emptyApplyForm(): ApplyForm {
  return {
    relationship: 'CHILD', firstName: '', lastName: '', birthDate: '', gender: '', phone: '', grade: '', guardianFirstName: '',
    guardianLastName: '', guardianPhone: '', guardianRelationship: '', notes: '', height: '', weight: '', hasSupportNeeds: false,
    supportNeedsText: '', privacyConsent: false, guardianConsent: false, healthConsent: false, warningsAck: false,
  }
}

/** Kendim: the applicant is the account holder. Names and birth date come from the account (the API checks they match). */
export function fillSelf(form: ApplyForm, account: Pick<Account, 'firstName' | 'lastName' | 'birthDate' | 'phone'>): void {
  form.firstName = account.firstName
  form.lastName = account.lastName
  form.birthDate = account.birthDate
  form.phone = account.phone ?? ''
}

/** Çocuğum or Başka biri: the applicant's own fields start empty (no saved applicant profiles exist, API doc 03). */
export function clearApplicant(form: ApplyForm): void {
  form.firstName = ''
  form.lastName = ''
  form.birthDate = ''
  form.phone = ''
  form.gender = ''
  form.grade = ''
}

/** The guardian block starts with the account holder (names and phone); the relationship is the person's choice. */
export function fillGuardian(form: ApplyForm, account: Pick<Account, 'firstName' | 'lastName' | 'phone'>): void {
  form.guardianFirstName = account.firstName
  form.guardianLastName = account.lastName
  form.guardianPhone = account.phone ?? ''
}

// ---- health ----

/** "35", "35,5" and "35.5" (one decimal) as a number; null when it is not such a number. */
export function parseWeight(value: string): number | null {
  const v = value.trim().replace(',', '.')
  return /^\d{1,3}(\.\d)?$/.test(v) ? Number(v) : null
}

export function parseHeight(value: string): number | null {
  const v = value.trim()
  return /^\d{1,3}$/.test(v) ? Number(v) : null
}

/** Any health answer at all: a measurement (SPORTS) or support needs. Only then the health block and its consent exist. */
export function hasHealthData(form: ApplyForm, type: CourseType): boolean {
  const body = asksBody(type) && (form.height.trim() !== '' || form.weight.trim() !== '')
  return body || form.hasSupportNeeds
}

// ---- checks said at the field before sending ----

const gradeNumber = (v: string): number | null => (v !== '' && Number.isInteger(Number(v)) ? Number(v) : null)

/** Whether the grade fits the course; true for "all grade levels" and for a course without a range. */
export function gradeFits(grade: number, c: Pick<CourseRules, 'allGradeLevels' | 'gradeMin' | 'gradeMax'>): boolean {
  if (c.allGradeLevels) return true
  if (c.gradeMin !== null && grade < c.gradeMin) return false
  if (c.gradeMax !== null && grade > c.gradeMax) return false
  return true
}

/** The age range of the course in words, said at the birth date field; empty when the course has no age rule. */
export function ageRuleText(c: Pick<CourseRules, 'ageMin' | 'ageMax'>): string {
  if (c.ageMin !== null && c.ageMax !== null) return t.apply.ageRuleBetween(c.ageMin, c.ageMax)
  if (c.ageMin !== null) return t.apply.ageRuleFrom(c.ageMin)
  if (c.ageMax !== null) return t.apply.ageRuleUpTo(c.ageMax)
  return ''
}

/** The grade range of the course in words, said at the grade field. */
export function gradeRuleText(c: Pick<CourseRules, 'allGradeLevels' | 'gradeMin' | 'gradeMax'>): string {
  if (c.allGradeLevels) return t.apply.gradeRuleAll
  const g = (n: number): string => t.apply.gradeOption(n)
  if (c.gradeMin !== null && c.gradeMax !== null) return t.apply.gradeRuleBetween(g(c.gradeMin), g(c.gradeMax))
  if (c.gradeMin !== null) return t.apply.gradeRuleFrom(g(c.gradeMin))
  if (c.gradeMax !== null) return t.apply.gradeRuleUpTo(g(c.gradeMax))
  return t.apply.gradeRuleAll
}

/** The problem with the age against the course range; null when it fits (an empty end is open). */
export function checkAgeRange(age: number, min: number | null, max: number | null): string | null {
  if (min !== null && age < min) return t.apply.errors.ageOutOfRange
  if (max !== null && age > max) return t.apply.errors.ageOutOfRange
  return null
}

/** Checks the form against the course on `today` (Turkish day). An empty object means it can be sent. */
export function validateApply(form: ApplyForm, course: CourseRules, today: string): ApplyErrors {
  const e: ApplyErrors = {}
  const first = checkName(form.firstName)
  if (first) e.firstName = first
  const last = checkName(form.lastName)
  if (last) e.lastName = last

  const age = ageOn(form.birthDate, today)
  if (!form.birthDate) e.birthDate = t.validation.birthDateRequiredOther
  else if (age === null || Number(form.birthDate.slice(0, 4)) < 1900) e.birthDate = t.validation.birthDateInvalid
  else if (!asksGrade(course.type)) {
    const m = checkAgeRange(age, course.ageMin, course.ageMax)
    if (m) e.birthDate = m
  }

  if (asksGrade(course.type)) {
    const g = gradeNumber(form.grade)
    if (g === null || g < 1 || g > 13) e.grade = t.apply.errors.gradeRequired
    else if (!gradeFits(g, course)) e.grade = t.apply.errors.gradeOutside(gradeRuleText(course))
  }

  // gender is required for every course type (API: applicant.gender is not null); only a SPORTS course with a rule looks at it
  const rule = genderRule(course)
  if (!form.gender) e.gender = t.apply.errors.genderRequired
  else if (rule) {
    if ((rule === 'MALE' && form.gender !== 'MALE') || (rule === 'FEMALE' && form.gender !== 'FEMALE')) e.gender = t.apply.errors.genderMismatch(rule)
  }

  if (form.phone.length > APPLY_LIMITS.phone) e.phone = t.validation.maxLength(APPLY_LIMITS.phone)

  if (age !== null && age < 18) {
    const gf = checkName(form.guardianFirstName)
    if (gf) e.guardianFirstName = gf
    const gl = checkName(form.guardianLastName)
    if (gl) e.guardianLastName = gl
    if (!form.guardianPhone.trim()) e.guardianPhone = t.apply.errors.guardianPhoneRequired
    else if (form.guardianPhone.length > APPLY_LIMITS.phone) e.guardianPhone = t.validation.maxLength(APPLY_LIMITS.phone)
    if (!form.guardianRelationship) e.guardianRelationship = t.apply.errors.guardianRelationshipRequired
    if (!form.guardianConsent) e.guardianConsent = t.apply.errors.guardianConsent
  }

  if (form.notes.length > APPLY_LIMITS.notes) e.notes = t.validation.maxLength(APPLY_LIMITS.notes)

  if (asksBody(course.type)) {
    const hasH = form.height.trim() !== ''
    const hasW = form.weight.trim() !== ''
    if (hasH && parseHeight(form.height) === null) e.height = t.apply.errors.heightRange(APPLY_LIMITS.heightMin, APPLY_LIMITS.heightMax)
    else if (hasH) {
      const h = parseHeight(form.height)!
      if (h < APPLY_LIMITS.heightMin || h > APPLY_LIMITS.heightMax) e.height = t.apply.errors.heightRange(APPLY_LIMITS.heightMin, APPLY_LIMITS.heightMax)
    }
    if (hasW) {
      const w = parseWeight(form.weight)
      if (w === null || w < APPLY_LIMITS.weightMin || w > APPLY_LIMITS.weightMax) e.weight = t.apply.errors.weightRange(APPLY_LIMITS.weightMin, APPLY_LIMITS.weightMax)
    }
    if (hasH !== hasW) {
      if (hasH && !e.weight) e.weight = t.apply.errors.bodyBoth
      if (hasW && !e.height) e.height = t.apply.errors.bodyBoth
    }
  }
  if (form.hasSupportNeeds && form.supportNeedsText.length > APPLY_LIMITS.supportText) e.supportNeedsText = t.validation.maxLength(APPLY_LIMITS.supportText)

  if (!form.privacyConsent) e.privacyConsent = t.apply.errors.privacyConsent
  if (hasHealthData(form, course.type) && !form.healthConsent) e.healthConsent = t.apply.errors.healthConsent
  if (hasWarnings(course) && !form.warningsAck) e.warningsAck = t.apply.errors.warningsAck
  return e
}

/** The order the fields appear in the form, to focus the first wrong one. */
export const FIELD_ORDER: ApplyField[] = [
  'relationship', 'firstName', 'lastName', 'birthDate', 'gender', 'grade', 'phone', 'guardianFirstName', 'guardianLastName',
  'guardianPhone', 'guardianRelationship', 'notes', 'height', 'weight', 'supportNeedsText', 'warningsAck', 'privacyConsent',
  'guardianConsent', 'healthConsent',
]

// ---- the request ----

const orUndefined = (v: string): string | undefined => (v.trim() ? v.trim() : undefined)

/**
 * The body of the application. It only holds what applies: no guardian block for an adult, no health block without health
 * answers, no height and weight outside SPORTS, no grade outside Eğitim, and a consent (with its
 * version) only for a block that is sent. The form must have passed `validateApply`.
 */
export function buildApplicationRequest(form: ApplyForm, course: CourseRules, versions: LegalVersions, today: string): ApplicationRequest {
  const minor = isUnder18(form.birthDate, today)
  const health = hasHealthData(form, course.type)
  const body: ApplicationRequest = {
    courseId: course.id,
    applicant: {
      firstName: normalizeName(form.firstName),
      lastName: normalizeName(form.lastName),
      birthDate: form.birthDate,
      gender: form.gender || null,
      phone: orUndefined(form.phone) ?? null,
      grade: asksGrade(course.type) && form.grade !== '' ? Number(form.grade) : null,
    },
    relationship: form.relationship,
    consents: { privacyNoticeVersion: versions.privacy.version },
  }
  if (minor && form.guardianRelationship) {
    body.guardian = {
      firstName: normalizeName(form.guardianFirstName),
      lastName: normalizeName(form.guardianLastName),
      phone: form.guardianPhone.trim(),
      relationship: form.guardianRelationship,
    }
    body.consents.guardianConsent = form.guardianConsent
    body.consents.guardianVersion = versions.guardian.version
  }
  const notes = orUndefined(form.notes)
  if (notes) body.notes = notes
  if (health) {
    const measured = asksBody(course.type) && form.height.trim() !== '' && form.weight.trim() !== ''
    body.health = {
      heightCm: measured ? parseHeight(form.height) : null,
      weightKg: measured ? parseWeight(form.weight) : null,
      hasSupportNeeds: form.hasSupportNeeds,
      supportNeedsText: form.hasSupportNeeds ? (orUndefined(form.supportNeedsText) ?? null) : null,
    }
    body.consents.healthDataConsent = form.healthConsent
    body.consents.healthConsentVersion = versions.healthConsent.version
  }
  if (hasWarnings(course)) body.healthWarningsAcknowledged = form.warningsAck
  return body
}

// ---- API errors at the right field ----

/** The field an API error code belongs to, so the words sit under it; null when it belongs to no single field (shown at the top). */
export function fieldForApplyErrorCode(code: string, form: ApplyForm, minor: boolean): ApplyField | null {
  switch (code) {
    case 'SELF_APPLICANT_MISMATCH':
      return 'relationship'
    case 'INVALID_BIRTH_DATE':
    case 'AGE_OUT_OF_RANGE':
      return 'birthDate'
    case 'GENDER_REQUIRED':
    case 'GENDER_MISMATCH':
      return 'gender'
    case 'GRADE_REQUIRED':
    case 'GRADE_OUT_OF_RANGE':
    case 'GRADE_EDUCATION_ONLY':
      return 'grade'
    case 'GUARDIAN_REQUIRED':
      return !form.guardianFirstName.trim() ? 'guardianFirstName' : !form.guardianLastName.trim() ? 'guardianLastName' : !form.guardianPhone.trim() ? 'guardianPhone' : 'guardianRelationship'
    case 'GUARDIAN_CONSENT_REQUIRED':
      return 'guardianConsent'
    case 'HEALTH_CONSENT_REQUIRED':
      return 'healthConsent'
    case 'BODY_MEASURES_SPORTS_ONLY':
    case 'BODY_MEASURES_BOTH_OR_NONE':
      return form.height.trim() === '' ? 'height' : 'weight'
    case 'SUPPORT_NEEDS_TEXT_WITHOUT_NEEDS':
      return 'supportNeedsText'
    case 'HEALTH_WARNINGS_NOT_ACKNOWLEDGED':
      return 'warningsAck'
    case 'INVALID_PHONE': {
      // two phone fields: point at the one that does not look like a Turkish number; if both look fine, at the guardian's when it is open
      const bad = (v: string): boolean => v.trim() !== '' && !/^(\+?90|0)?\d{10}$/.test(v.replace(/[\s().-]/g, ''))
      if (bad(form.phone)) return 'phone'
      if (minor && bad(form.guardianPhone)) return 'guardianPhone'
      return minor && form.guardianPhone.trim() !== '' ? 'guardianPhone' : 'phone'
    }
    default:
      return null
  }
}
