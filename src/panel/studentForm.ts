/**
 * The pure logic of the student screens (docs/tabs/panel-students.md): age, the add / edit form and its checks, the
 * courses chosen when adding a student, the list filters in the address, the personal price, the join code end date and
 * the accept form of a pending join. Messages come from `t`. The API checks everything again.
 */
import type {
  AcceptJoinRequest,
  CourseJoin,
  CourseSummary,
  Gender,
  GuardianRelationship,
  JoinSuggestedMatch,
  Student,
  StudentCreateRequest,
  StudentFields,
  StudentSort,
  StudentSource,
  StudentStatus,
  StudentUpdateRequest,
} from '@/api/types'
import type { StudentListParams } from '@/api/students'
import { t } from '@/i18n'
import { checkEmail, checkName, normalizeName } from '@/validation'

export const GENDERS: Gender[] = ['FEMALE', 'MALE']
export const RELATIONSHIPS: GuardianRelationship[] = ['MOTHER', 'FATHER', 'LEGAL_GUARDIAN']
export const GRADES = Array.from({ length: 13 }, (_, i) => i + 1)
export const STUDENT_SORTS: StudentSort[] = ['NAME_ASC', 'NAME_DESC', 'NEWEST']
export const STUDENT_STATUSES: StudentStatus[] = ['ACTIVE', 'PASSIVE']
export const STUDENT_SOURCES: StudentSource[] = ['APPLICATION', 'MANUAL', 'JOIN_CODE']

export const STUDENT_LIMITS = { note: 1000, phone: 30, email: 254, courses: 20, joinCodeDays: 180, joinTtlDays: 30, listPage: 20 } as const

// ---- dates ----

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** "yyyy-MM-dd" that is a real calendar day, as a Date at local midnight; otherwise null. */
export function parseIsoDate(value: string): Date | null {
  const m = ISO_RE.exec(value)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null
}

const pad = (n: number) => String(n).padStart(2, '0')
export const toIsoDate = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** The day `days` after (or before, when negative) an ISO day. */
export function addDays(iso: string, days: number): string {
  const d = parseIsoDate(iso)
  if (!d) return iso
  d.setDate(d.getDate() + days)
  return toIsoDate(d)
}

/** Whole years on `today` for a birth date "yyyy-MM-dd". Null when the date is not a real day or lies in the future. */
export function ageFromBirthDate(birthDate: string, today: Date = new Date()): number | null {
  const b = parseIsoDate(birthDate)
  if (!b) return null
  let age = today.getFullYear() - b.getFullYear()
  const before = today.getMonth() < b.getMonth() || (today.getMonth() === b.getMonth() && today.getDate() < b.getDate())
  if (before) age -= 1
  return age < 0 ? null : age
}

export const isMinor = (birthDate: string, today: Date = new Date()): boolean => {
  const age = ageFromBirthDate(birthDate, today)
  return age !== null && age < 18
}

// ---- the add / edit form ----

export interface StudentForm {
  firstName: string
  lastName: string
  birthDate: string
  gender: Gender | ''
  schoolGrade: string
  guardianFirstName: string
  guardianLastName: string
  guardianPhone: string
  guardianEmail: string
  guardianRelationship: GuardianRelationship | ''
  studentPhone: string
  studentEmail: string
  note: string
  version: number
}

export type StudentField = Exclude<keyof StudentForm, 'version'>
export type StudentErrors = Partial<Record<StudentField | 'courses', string>>

export function emptyStudentForm(): StudentForm {
  return {
    firstName: '', lastName: '', birthDate: '', gender: '', schoolGrade: '', guardianFirstName: '', guardianLastName: '',
    guardianPhone: '', guardianEmail: '', guardianRelationship: '', studentPhone: '', studentEmail: '', note: '', version: 0,
  }
}

export function studentToForm(s: Student): StudentForm {
  return {
    firstName: s.firstName, lastName: s.lastName, birthDate: s.birthDate, gender: s.gender ?? '',
    schoolGrade: s.schoolGrade === null ? '' : String(s.schoolGrade),
    guardianFirstName: s.guardianFirstName ?? '', guardianLastName: s.guardianLastName ?? '', guardianPhone: s.guardianPhone ?? '',
    guardianEmail: s.guardianEmail ?? '', guardianRelationship: s.guardianRelationship ?? '', studentPhone: s.studentPhone ?? '',
    studentEmail: s.studentEmail ?? '', note: s.note ?? '', version: s.version,
  }
}

/** Checks the form; an empty object means it can be sent. */
export function validateStudent(form: StudentForm, today: Date = new Date()): StudentErrors {
  const e: StudentErrors = {}
  const first = checkName(form.firstName)
  if (first) e.firstName = first
  const last = checkName(form.lastName)
  if (last) e.lastName = last

  const age = ageFromBirthDate(form.birthDate, today)
  if (!form.birthDate) e.birthDate = t.validation.birthDateRequiredOther
  else if (age === null || Number(form.birthDate.slice(0, 4)) < 1900) e.birthDate = t.validation.birthDateInvalid

  const minor = age !== null && age < 18
  if (form.guardianFirstName.trim() || minor) {
    const m = checkName(form.guardianFirstName)
    if (m) e.guardianFirstName = m
  }
  if (form.guardianLastName.trim() || minor) {
    const m = checkName(form.guardianLastName)
    if (m) e.guardianLastName = m
  }
  if (minor && !form.guardianPhone.trim() && !form.guardianEmail.trim()) e.guardianPhone = t.students.errors.guardianContact

  if (form.guardianPhone.length > STUDENT_LIMITS.phone) e.guardianPhone = t.validation.maxLength(STUDENT_LIMITS.phone)
  if (form.studentPhone.length > STUDENT_LIMITS.phone) e.studentPhone = t.validation.maxLength(STUDENT_LIMITS.phone)
  if (form.guardianEmail.trim()) {
    const m = checkEmail(form.guardianEmail)
    if (m) e.guardianEmail = m
  }
  if (form.studentEmail.trim()) {
    const m = checkEmail(form.studentEmail)
    if (m) e.studentEmail = m
  }
  if (minor && form.studentPhone.trim()) e.studentPhone = t.students.errors.studentContactAdult
  if (minor && form.studentEmail.trim()) e.studentEmail = t.students.errors.studentContactAdult

  if (form.schoolGrade !== '') {
    const g = Number(form.schoolGrade)
    if (!Number.isInteger(g) || g < 1 || g > 13) e.schoolGrade = t.validation.wholeNumber(1, 13)
  }
  if (form.note.length > STUDENT_LIMITS.note) e.note = t.validation.maxLength(STUDENT_LIMITS.note)
  return e
}

const orNull = (v: string): string | null => (v.trim() ? v.trim() : null)

export function formToFields(form: StudentForm): StudentFields {
  return {
    firstName: normalizeName(form.firstName),
    lastName: normalizeName(form.lastName),
    birthDate: form.birthDate,
    gender: form.gender || null,
    schoolGrade: form.schoolGrade === '' ? null : Number(form.schoolGrade),
    guardianFirstName: orNull(normalizeName(form.guardianFirstName)),
    guardianLastName: orNull(normalizeName(form.guardianLastName)),
    guardianPhone: orNull(form.guardianPhone),
    guardianEmail: orNull(form.guardianEmail),
    guardianRelationship: form.guardianRelationship || null,
    studentPhone: orNull(form.studentPhone),
    studentEmail: orNull(form.studentEmail),
    note: orNull(form.note),
  }
}

export const toCreateRequest = (form: StudentForm, courseIds?: string[]): StudentCreateRequest =>
  courseIds && courseIds.length ? { ...formToFields(form), courseIds } : formToFields(form)

export const toUpdateRequest = (form: StudentForm): StudentUpdateRequest => ({ ...formToFields(form), version: form.version })

/** The form field an API error code belongs to, so the message sits under it; null when it belongs to no single field. */
export function fieldForStudentErrorCode(code: string, form: StudentForm): StudentField | 'courses' | null {
  switch (code) {
    case 'INVALID_BIRTH_DATE':
      return 'birthDate'
    case 'GUARDIAN_REQUIRED':
      return form.guardianFirstName.trim() ? (form.guardianLastName.trim() ? 'guardianPhone' : 'guardianLastName') : 'guardianFirstName'
    case 'STUDENT_CONTACT_ADULT_ONLY':
      return form.studentPhone.trim() ? 'studentPhone' : 'studentEmail'
    case 'INVALID_PHONE':
      return form.studentPhone.trim() && !form.guardianPhone.trim() ? 'studentPhone' : 'guardianPhone'
    case 'GRADE_REQUIRED':
    case 'GRADE_OUT_OF_RANGE':
      return 'schoolGrade'
    case 'GENDER_REQUIRED':
    case 'GENDER_MISMATCH':
      return 'gender'
    case 'AGE_OUT_OF_RANGE':
    case 'COURSE_FULL':
    case 'COURSE_ARCHIVED':
    case 'NO_ACTIVE_DISCOUNT':
    case 'INVALID_START_DATE':
      return 'courses'
    default:
      return null
  }
}

// ---- courses chosen when adding a student ----

export interface CourseChoice {
  courseId: string
  /** "yyyy-MM-dd"; empty means today. */
  startDate: string
  keepDiscountedPrice: boolean
}

/** A start date is fine when empty, a real day, not before 2000 and at most a year ahead (API: INVALID_START_DATE). */
export function checkStartDate(value: string, today: Date = new Date()): string | null {
  if (!value) return null
  const d = parseIsoDate(value)
  if (!d || d.getFullYear() < 2000) return t.students.errors.startDate
  if (value > addDays(toIsoDate(today), 366)) return t.students.errors.startDate
  return null
}

export function validateChoices(choices: CourseChoice[], today: Date = new Date()): Record<string, string> {
  const e: Record<string, string> = {}
  for (const c of choices) {
    const m = checkStartDate(c.startDate, today)
    if (m) e[c.courseId] = m
  }
  return e
}

export type EnrolPlan =
  | { mode: 'atomic'; courseIds: string[] }
  | { mode: 'sequential'; items: { courseId: string; startDate: string | undefined; keepDiscountedPrice: boolean }[] }

/**
 * One request when every course starts today and no discounted price is kept: the student and the enrolments are saved
 * together or not at all. Otherwise the student is saved first and each course is enrolled in turn.
 */
export function planEnrolments(choices: CourseChoice[], today: Date = new Date()): EnrolPlan {
  const now = toIsoDate(today)
  const plain = choices.every((c) => (!c.startDate || c.startDate === now) && !c.keepDiscountedPrice)
  if (plain) return { mode: 'atomic', courseIds: choices.map((c) => c.courseId) }
  return {
    mode: 'sequential',
    items: choices.map((c) => ({ courseId: c.courseId, startDate: c.startDate || undefined, keepDiscountedPrice: c.keepDiscountedPrice })),
  }
}

/** A course a student can be enrolled in: not archived (drafts are fine, API doc 30). */
export const enrollable = (c: CourseSummary): boolean => c.status !== 'ARCHIVED'

// ---- the list in the address (?q=&course=&status=&source=&sort=&page=) ----

export interface StudentFilters {
  q: string
  course: string
  status: StudentStatus | null
  source: StudentSource | null
  sort: StudentSort
  page: number
}

const first = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : '')

export function parseStudentFilters(query: Record<string, unknown>): StudentFilters {
  const n = Number(first(query.page))
  return {
    q: first(query.q).trim().slice(0, 100),
    course: first(query.course),
    status: STUDENT_STATUSES.find((s) => s === first(query.status)) ?? null,
    source: STUDENT_SOURCES.find((s) => s === first(query.source)) ?? null,
    sort: STUDENT_SORTS.find((s) => s === first(query.sort)) ?? 'NAME_ASC',
    page: Number.isInteger(n) && n >= 1 ? n : 1,
  }
}

/** The address query for filters; defaults and empty values are left out so the address stays short. */
export function studentFilterQuery(f: StudentFilters, withPage = true): Record<string, string> {
  const q: Record<string, string> = {}
  if (f.q) q.q = f.q
  if (f.course) q.course = f.course
  if (f.status) q.status = f.status
  if (f.source) q.source = f.source
  if (f.sort !== 'NAME_ASC') q.sort = f.sort
  if (withPage && f.page > 1) q.page = String(f.page)
  return q
}

export const hasStudentFilters = (f: StudentFilters): boolean => !!(f.q || f.course || f.status || f.source)

export function toListParams(f: StudentFilters): StudentListParams {
  return {
    courseId: f.course || undefined,
    status: f.status ?? undefined,
    source: f.source ?? undefined,
    q: f.q || undefined,
    sort: f.sort,
    page: f.page - 1,
    size: STUDENT_LIMITS.listPage,
  }
}

// ---- personal price (Kişisel ücret) ----

export interface AmountResult {
  /** null = empty, so the course's own price applies (removes a personal amount). */
  value: number | null
  error: string | null
}

/**
 * Reads what a person types in a price field: "1200", "1.200", "1.200,50", "1,200.50", "1200,5", "1200 TL".
 * Above 0, at most 1 000 000, two decimals at most (as the API). Empty is fine and means "use the course price".
 */
export function parsePersonalAmount(input: string): AmountResult {
  const raw = input.replace(/\s|TL|₺/gi, '')
  if (!raw) return { value: null, error: null }
  const bad: AmountResult = { value: null, error: t.students.errors.amountInvalid }
  if (!/^[\d.,]+$/.test(raw)) return bad

  const lastComma = raw.lastIndexOf(',')
  const lastDot = raw.lastIndexOf('.')
  let normalized: string
  if (lastComma >= 0 && lastDot >= 0) {
    const decimal = lastComma > lastDot ? ',' : '.'
    const thousand = decimal === ',' ? '.' : ','
    normalized = raw.split(thousand).join('').replace(decimal, '.')
  } else {
    const sep = lastComma >= 0 ? ',' : lastDot >= 0 ? '.' : ''
    if (!sep) normalized = raw
    else {
      const parts = raw.split(sep)
      const tail = parts[parts.length - 1]!
      const head = parts[0]!
      const grouped = head.length >= 1 && head.length <= 3 && head !== '0' && parts.slice(1).every((p) => p.length === 3)
      if (parts.length > 2) normalized = grouped ? parts.join('') : 'x' // 1.200.000 is fine, 1..2 is not
      else normalized = grouped ? parts.join('') : `${head}.${tail}`
    }
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return bad
  const value = Number(normalized)
  if (!(value > 0) || value > 1_000_000) return { value: null, error: t.students.errors.amountRange }
  return { value, error: null }
}

/** The value for the price field when a saved amount is shown again ("1200,5" in Turkish, "1200.5" in English). */
export function amountToInput(amount: number | null, decimalComma: boolean): string {
  if (amount === null) return ''
  const s = String(amount)
  return decimalComma ? s.replace('.', ',') : s
}

export interface EnrolmentEditForm {
  startDate: string
  firstDuesPeriodStart: string
  personalAmount: string
}

export interface EnrolmentEditErrors {
  startDate?: string
  firstDuesPeriodStart?: string
  personalAmount?: string
}

/** The start date is required when editing an enrolment (the API replaces the whole record). */
export function validateEnrolmentEdit(form: EnrolmentEditForm, free: boolean, today: Date = new Date()): EnrolmentEditErrors {
  const e: EnrolmentEditErrors = {}
  if (!form.startDate) e.startDate = t.students.errors.startDateRequired
  else {
    const d = parseIsoDate(form.startDate)
    if (!d || d.getFullYear() < 2000) e.startDate = t.students.errors.startDate
    else if (form.startDate > addDays(toIsoDate(today), 366)) e.startDate = t.students.errors.startDate
  }
  if (form.firstDuesPeriodStart) {
    const d = parseIsoDate(form.firstDuesPeriodStart)
    if (!d || d.getFullYear() < 2000) e.firstDuesPeriodStart = t.students.errors.firstDues
  }
  const amount = parsePersonalAmount(form.personalAmount)
  if (amount.error) e.personalAmount = amount.error
  else if (amount.value !== null && free) e.personalAmount = t.students.errors.amountFreeCourse
  return e
}

// ---- who may delete a student (API doc 30, section 2) ----

/** Only students the kurum added by hand can be deleted; the others are made passive instead. */
export const canDeleteStudent = (source: StudentSource): boolean => source === 'MANUAL'

/** An enrolment an application opened is ended through the application, not here (API 409 ENROLMENT_FROM_APPLICATION). */
export const canEndEnrolmentHere = (e: { open: boolean; applicationId: string | null }): boolean => e.open && !e.applicationId

// ---- join code end date ----

/** The last day a code may be set to. One day under 180 so the end of that day is still within the API's 180 days. */
export function maxCodeDate(today: Date = new Date()): string {
  return addDays(toIsoDate(today), STUDENT_LIMITS.joinCodeDays - 1)
}

export function checkCodeExpiry(value: string, today: Date = new Date()): string | null {
  if (!value) return t.students.errors.expiryRequired
  const d = parseIsoDate(value)
  if (!d) return t.students.errors.expiryInvalid
  if (value < toIsoDate(today)) return t.students.errors.expiryPast
  if (value > maxCodeDate(today)) return t.students.errors.expiryTooFar
  return null
}

/** The instant a code ends: the end of the chosen day in the browser's time zone. */
export function codeExpiryInstant(value: string): string {
  const d = parseIsoDate(value)
  if (!d) return ''
  d.setHours(23, 59, 0, 0)
  return d.toISOString()
}

/** The day a stored end instant falls on in the browser's time zone, for the date field. */
export function codeExpiryToInput(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : toIsoDate(d)
}

// ---- pending joins ----

/** A pending join that nobody answers is closed after 30 days; this is the last moment it can still be answered. */
export function joinAnswerBy(createdAt: string): string {
  const d = new Date(createdAt)
  if (Number.isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + STUDENT_LIMITS.joinTtlDays)
  return d.toISOString()
}

export interface AcceptForm {
  mode: 'new' | 'match'
  studentId: string
  keepDiscountedPrice: boolean
}

export const emptyAcceptForm = (join: CourseJoin): AcceptForm => ({
  mode: 'new',
  studentId: join.suggestedMatches.find((m) => m.matchable)?.studentId ?? '',
  keepDiscountedPrice: false,
})

export const matchableSuggestions = (join: CourseJoin): JoinSuggestedMatch[] => join.suggestedMatches.filter((m) => m.matchable)

/** Why a suggested student cannot be chosen: a student linked to another account, or a passive one. Null when it can. */
export function whyNotMatchable(m: JoinSuggestedMatch): 'linked' | 'passive' | null {
  if (m.matchable) return null
  return m.linkedToAccount ? 'linked' : 'passive'
}

export function validateAccept(form: AcceptForm, join: CourseJoin): string | null {
  if (form.mode === 'match' && !matchableSuggestions(join).some((m) => m.studentId === form.studentId)) return t.students.errors.pickStudent
  return null
}

/** The body of the accept call. The kept-discount tick is only sent when the course has an active İndirim. */
export function toAcceptRequest(form: AcceptForm, courseHasDiscount: boolean): AcceptJoinRequest {
  const body: AcceptJoinRequest = {}
  if (form.mode === 'match') body.studentId = form.studentId
  if (courseHasDiscount && form.keepDiscountedPrice) body.keepDiscountedPrice = true
  return body
}
