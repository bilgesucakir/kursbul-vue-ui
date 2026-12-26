/**
 * The pure logic of "Davet kodu ile katıl" (API doc 31 section 1 "User side"): the code as the API reads it, the form checks
 * said at the field before sending (the application form's rules without health data and notes), the request, and the
 * words for the API errors. Nothing here stores or logs anything: a child's data stays in the open form only.
 */
import type { Account, Gender, GuardianRelationship, LegalVersions } from '@/api/types'
import type { JoinLookup, JoinRequest } from '@/api/courseJoins'
import { ApiError } from '@/api/client'
import { ageOn, checkAgeRange, gradeFits, gradeRuleText, isUnder18 } from '@/applications/applyForm'
import { applicationErrorMessage } from '@/applications/display'
import { t } from '@/i18n'
import { checkName, normalizeName } from '@/validation'

/** The characters a code is made of (no 0, O, 1, I, L). */
const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/

/** A typed code the way the API reads it: spaces and dashes removed, upper case. */
export const normalizeJoinCode = (input: string): string => input.replace(/[\s-]/g, '').toUpperCase()

/** Whether the normalised string can be a code at all (8 characters of the alphabet); else it is not worth a lookup. */
export const looksLikeJoinCode = (input: string): boolean => CODE_RE.test(normalizeJoinCode(input))

export interface JoinForm {
  firstName: string
  lastName: string
  birthDate: string
  gender: Gender | ''
  grade: string
  guardianFirstName: string
  guardianLastName: string
  guardianPhone: string
  guardianRelationship: GuardianRelationship | ''
  privacyConsent: boolean
  guardianConsent: boolean
}

export type JoinField = keyof JoinForm
export type JoinErrors = Partial<Record<JoinField, string>>

export const emptyJoinForm = (): JoinForm => ({
  firstName: '', lastName: '', birthDate: '', gender: '', grade: '', guardianFirstName: '', guardianLastName: '', guardianPhone: '',
  guardianRelationship: '', privacyConsent: false, guardianConsent: false,
})

/** The guardian block starts with the account holder (names and phone); the relationship is the person's choice. */
export function fillJoinGuardian(form: JoinForm, account: Pick<Account, 'firstName' | 'lastName' | 'phone'>): void {
  form.guardianFirstName = account.firstName
  form.guardianLastName = account.lastName
  form.guardianPhone = account.phone ?? ''
}

const gradeNumber = (v: string): number | null => (v !== '' && Number.isInteger(Number(v)) ? Number(v) : null)

/** Checks the form against the course the code belongs to, on `today` (Turkish day). An empty object means it can be sent. */
export function validateJoin(form: JoinForm, c: JoinLookup, today: string): JoinErrors {
  const e: JoinErrors = {}
  const first = checkName(form.firstName)
  if (first) e.firstName = first
  const last = checkName(form.lastName)
  if (last) e.lastName = last

  const age = ageOn(form.birthDate, today)
  if (!form.birthDate) e.birthDate = t.validation.birthDateRequiredOther
  else if (age === null || Number(form.birthDate.slice(0, 4)) < 1900) e.birthDate = t.validation.birthDateInvalid
  else if (!c.gradeRequired) {
    const m = checkAgeRange(age, c.ageMin, c.ageMax)
    if (m) e.birthDate = m
  }

  if (c.gradeRequired) {
    const g = gradeNumber(form.grade)
    if (g === null || g < 1 || g > 13) e.grade = t.apply.errors.gradeRequired
    else if (!gradeFits(g, c)) e.grade = t.apply.errors.gradeOutside(gradeRuleText(c))
  }

  // the gender is asked only when the course has a rule about it
  if (c.genderRequired) {
    if (!form.gender) e.gender = t.apply.errors.genderRequired
    else if ((c.gender === 'MALE' || c.gender === 'FEMALE') && form.gender !== c.gender) e.gender = t.apply.errors.genderMismatch(c.gender)
  }

  if (age !== null && age < 18) {
    const gf = checkName(form.guardianFirstName)
    if (gf) e.guardianFirstName = gf
    const gl = checkName(form.guardianLastName)
    if (gl) e.guardianLastName = gl
    if (!form.guardianPhone.trim()) e.guardianPhone = t.apply.errors.guardianPhoneRequired
    else if (form.guardianPhone.length > 30) e.guardianPhone = t.validation.maxLength(30)
    if (!form.guardianRelationship) e.guardianRelationship = t.apply.errors.guardianRelationshipRequired
    if (!form.guardianConsent) e.guardianConsent = t.apply.errors.guardianConsent
  }

  if (!form.privacyConsent) e.privacyConsent = t.apply.errors.privacyConsent
  return e
}

/**
 * The body of the join. Only what applies: a guardian block with its consent and version only under 18, a grade only for Eğitim,
 * a gender only when the course asks. The form must have passed `validateJoin`; `code` is the normalised code.
 */
export function buildJoinRequest(code: string, form: JoinForm, c: JoinLookup, versions: LegalVersions, today: string): JoinRequest {
  const student: JoinRequest['student'] = {
    firstName: normalizeName(form.firstName),
    lastName: normalizeName(form.lastName),
    birthDate: form.birthDate,
  }
  if (c.genderRequired && form.gender) student.gender = form.gender
  if (c.gradeRequired && form.grade !== '') student.grade = Number(form.grade)
  const body: JoinRequest = { code, student, consents: { privacyNoticeVersion: versions.privacy.version } }
  if (isUnder18(form.birthDate, today) && form.guardianRelationship) {
    body.guardian = {
      firstName: normalizeName(form.guardianFirstName),
      lastName: normalizeName(form.guardianLastName),
      phone: form.guardianPhone.trim(),
      relationship: form.guardianRelationship,
    }
    body.consents.guardianConsent = form.guardianConsent
    body.consents.guardianVersion = versions.guardian.version
  }
  return body
}

/** The field an API error code belongs to; null when it belongs to no single field (shown at the top). */
export function fieldForJoinErrorCode(code: string): JoinField | null {
  switch (code) {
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
      return 'guardianFirstName'
    case 'GUARDIAN_CONSENT_REQUIRED':
      return 'guardianConsent'
    case 'INVALID_PHONE':
      return 'guardianPhone' // the only phone field of this form
    default:
      return null
  }
}

/** An API error in words: the join's own codes first, then the application form's, then the general ones. */
export function joinErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const own = t.myCourses.join.codes[e.code]
    if (own) return own
    if (e.code === 'GENDER_REQUIRED') return t.apply.errors.genderRequired
  }
  return applicationErrorMessage(e)
}
