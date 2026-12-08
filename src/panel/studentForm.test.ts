import { describe, expect, it } from 'vitest'
import type { CourseJoin } from '@/api/types'
import { setLang, t } from '@/i18n'
import {
  addDays,
  ageFromBirthDate,
  amountToInput,
  canDeleteStudent,
  canEndEnrolmentHere,
  checkCodeExpiry,
  checkStartDate,
  codeExpiryInstant,
  codeExpiryToInput,
  emptyAcceptForm,
  emptyStudentForm,
  fieldForStudentErrorCode,
  formToFields,
  hasStudentFilters,
  isMinor,
  joinAnswerBy,
  maxCodeDate,
  parsePersonalAmount,
  parseStudentFilters,
  planEnrolments,
  studentFilterQuery,
  toAcceptRequest,
  toCreateRequest,
  toListParams,
  validateAccept,
  validateEnrolmentEdit,
  validateStudent,
  whyNotMatchable,
} from './studentForm'

setLang('tr')
const today = new Date(2026, 11, 8) // 8 December 2026

const adult = () => ({ ...emptyStudentForm(), firstName: 'Ayşe', lastName: 'Yılmaz', birthDate: '1990-05-01' })
const child = () => ({ ...emptyStudentForm(), firstName: 'Ali', lastName: 'Kaya', birthDate: '2016-03-10' })

describe('age from the birth date', () => {
  it('counts whole years, not yet on the birthday', () => {
    expect(ageFromBirthDate('2016-12-08', today)).toBe(10)
    expect(ageFromBirthDate('2016-12-09', today)).toBe(9)
    expect(ageFromBirthDate('2008-12-08', today)).toBe(18)
    expect(ageFromBirthDate('2008-12-09', today)).toBe(17)
  })
  it('is null for a day that does not exist or lies in the future', () => {
    expect(ageFromBirthDate('2026-02-31', today)).toBeNull()
    expect(ageFromBirthDate('2027-01-01', today)).toBeNull()
    expect(ageFromBirthDate('', today)).toBeNull()
  })
  it('knows who is a minor', () => {
    expect(isMinor('2008-12-09', today)).toBe(true)
    expect(isMinor('2008-12-08', today)).toBe(false)
  })
})

describe('the student form', () => {
  it('needs a name and the full birth date', () => {
    const e = validateStudent(emptyStudentForm(), today)
    expect(e.firstName).toBeTruthy()
    expect(e.lastName).toBeTruthy()
    expect(e.birthDate).toBe(t.validation.birthDateRequiredOther)
  })
  it('an adult needs nothing else', () => {
    expect(validateStudent(adult(), today)).toEqual({})
  })
  it('a child needs the guardian with a phone or an email', () => {
    const e = validateStudent(child(), today)
    expect(e.guardianFirstName).toBeTruthy()
    expect(e.guardianLastName).toBeTruthy()
    expect(e.guardianPhone).toBe(t.students.errors.guardianContact)
    const ok = { ...child(), guardianFirstName: 'Fatma', guardianLastName: 'Kaya', guardianEmail: 'f@example.com' }
    expect(validateStudent(ok, today)).toEqual({})
  })
  it('the student own phone and email are for people over 18 only', () => {
    const f = { ...child(), guardianFirstName: 'F', guardianLastName: 'K', guardianPhone: '05321234567', studentPhone: '05320000000' }
    expect(validateStudent(f, today).studentPhone).toBe(t.students.errors.studentContactAdult)
    expect(validateStudent({ ...adult(), studentPhone: '05320000000', studentEmail: 'a@b.co' }, today)).toEqual({})
  })
  it('checks emails, the grade and the note length', () => {
    const e = validateStudent({ ...adult(), guardianEmail: 'nope', schoolGrade: '14', note: 'x'.repeat(1001) }, today)
    expect(e.guardianEmail).toBeTruthy()
    expect(e.schoolGrade).toBeTruthy()
    expect(e.note).toBeTruthy()
  })
  it('a birth date before 1900 or in the future is refused', () => {
    expect(validateStudent({ ...adult(), birthDate: '1899-01-01' }, today).birthDate).toBe(t.validation.birthDateInvalid)
    expect(validateStudent({ ...adult(), birthDate: '2027-01-01' }, today).birthDate).toBe(t.validation.birthDateInvalid)
  })
  it('sends empty values as null and trims names; the request holds no health field', () => {
    const f = { ...adult(), firstName: '  Ayşe  ', gender: 'FEMALE' as const, schoolGrade: '5', note: '   ' }
    const body = formToFields(f)
    expect(body.firstName).toBe('Ayşe')
    expect(body.gender).toBe('FEMALE')
    expect(body.schoolGrade).toBe(5)
    expect(body.note).toBeNull()
    expect(body.guardianPhone).toBeNull()
    expect(Object.keys(body).join()).not.toMatch(/health|sagl/i)
  })
  it('courseIds only travel when there are some', () => {
    expect('courseIds' in toCreateRequest(adult())).toBe(false)
    expect(toCreateRequest(adult(), ['c1']).courseIds).toEqual(['c1'])
  })
  it('puts an API code under the field it belongs to', () => {
    expect(fieldForStudentErrorCode('INVALID_BIRTH_DATE', adult())).toBe('birthDate')
    expect(fieldForStudentErrorCode('GUARDIAN_REQUIRED', child())).toBe('guardianFirstName')
    expect(fieldForStudentErrorCode('AGE_OUT_OF_RANGE', adult())).toBe('courses')
    expect(fieldForStudentErrorCode('COURSE_FULL', adult())).toBe('courses')
    expect(fieldForStudentErrorCode('STALE_VERSION', adult())).toBeNull()
  })
})

describe('the courses chosen with a new student', () => {
  it('start dates must be real, from 2000, at most a year ahead', () => {
    expect(checkStartDate('', today)).toBeNull()
    expect(checkStartDate('2026-12-10', today)).toBeNull()
    expect(checkStartDate('1999-12-31', today)).toBeTruthy()
    expect(checkStartDate('2028-01-01', today)).toBeTruthy()
    expect(checkStartDate('2026-02-30', today)).toBeTruthy()
  })
  it('courses that start today go in one request', () => {
    const plan = planEnrolments([{ courseId: 'a', startDate: '', keepDiscountedPrice: false }, { courseId: 'b', startDate: '2026-12-08', keepDiscountedPrice: false }], today)
    expect(plan).toEqual({ mode: 'atomic', courseIds: ['a', 'b'] })
  })
  it('another start date or the kept discounted price enrols one by one', () => {
    const later = planEnrolments([{ courseId: 'a', startDate: '2027-01-05', keepDiscountedPrice: false }], today)
    expect(later.mode).toBe('sequential')
    const keep = planEnrolments([{ courseId: 'a', startDate: '', keepDiscountedPrice: true }], today)
    expect(keep).toEqual({ mode: 'sequential', items: [{ courseId: 'a', startDate: undefined, keepDiscountedPrice: true }] })
  })
})

describe('the list in the address', () => {
  it('reads filters and falls back to defaults for anything unknown', () => {
    const f = parseStudentFilters({ q: ' Ayşe ', course: 'c1', status: 'PASSIVE', source: 'JOIN_CODE', sort: 'NEWEST', page: '3' })
    expect(f).toEqual({ q: 'Ayşe', course: 'c1', status: 'PASSIVE', source: 'JOIN_CODE', sort: 'NEWEST', page: 3 })
    const d = parseStudentFilters({ status: 'x', source: ['y'], sort: 'z', page: '-2' })
    expect(d).toEqual({ q: '', course: '', status: null, source: null, sort: 'NAME_ASC', page: 1 })
    expect(hasStudentFilters(d)).toBe(false)
    expect(hasStudentFilters(f)).toBe(true)
  })
  it('keeps the address short: defaults and empty values are left out', () => {
    expect(studentFilterQuery(parseStudentFilters({}))).toEqual({})
    expect(studentFilterQuery(parseStudentFilters({ q: 'a', sort: 'NAME_DESC', page: '2' }))).toEqual({ q: 'a', sort: 'NAME_DESC', page: '2' })
  })
  it('turns the filters into API parameters (page is 0-based)', () => {
    const p = toListParams(parseStudentFilters({ course: 'c1', status: 'ACTIVE', page: '2' }))
    expect(p).toMatchObject({ courseId: 'c1', status: 'ACTIVE', page: 1, sort: 'NAME_ASC', size: 20 })
    expect(p.q).toBeUndefined()
    expect(p.source).toBeUndefined()
  })
})

describe('Kişisel ücret (the personal price form)', () => {
  it('empty means the course price is used', () => {
    expect(parsePersonalAmount('')).toEqual({ value: null, error: null })
    expect(parsePersonalAmount('  ')).toEqual({ value: null, error: null })
  })
  it('reads Turkish and English notations', () => {
    const v = (s: string) => parsePersonalAmount(s).value
    expect(v('1200')).toBe(1200)
    expect(v('1.200')).toBe(1200)
    expect(v('1.200,50')).toBe(1200.5)
    expect(v('1,200.50')).toBe(1200.5)
    expect(v('1200,5')).toBe(1200.5)
    expect(v('1200.5')).toBe(1200.5)
    expect(v('1.250.000')).toBeNull() // above the limit
    expect(v('800 TL')).toBe(800)
    expect(v('0,5')).toBe(0.5)
    expect(v('10,555')).toBe(10555)
  })
  it('refuses words, zero, too many decimals and more than 1 000 000', () => {
    for (const s of ['abc', '12x', '10,5555', '0.500', '1..2']) expect(parsePersonalAmount(s).error, s).toBe(t.students.errors.amountInvalid)
    expect(parsePersonalAmount('0').error).toBe(t.students.errors.amountRange)
    expect(parsePersonalAmount('1000000,01').error).toBe(t.students.errors.amountRange)
    expect(parsePersonalAmount('1000000').value).toBe(1_000_000)
  })
  it('prefills the field the way the language writes numbers', () => {
    expect(amountToInput(1200.5, true)).toBe('1200,5')
    expect(amountToInput(1200.5, false)).toBe('1200.5')
    expect(amountToInput(null, true)).toBe('')
  })
  it('editing an enrolment needs a start date; a free course takes no personal price', () => {
    const base = { startDate: '2026-09-01', firstDuesPeriodStart: '', personalAmount: '' }
    expect(validateEnrolmentEdit(base, false, today)).toEqual({})
    expect(validateEnrolmentEdit({ ...base, startDate: '' }, false, today).startDate).toBeTruthy()
    expect(validateEnrolmentEdit({ ...base, personalAmount: '900' }, true, today).personalAmount).toBe(t.students.errors.amountFreeCourse)
    expect(validateEnrolmentEdit({ ...base, personalAmount: '' }, true, today)).toEqual({})
    expect(validateEnrolmentEdit({ ...base, personalAmount: 'abc' }, false, today).personalAmount).toBeTruthy()
  })
})

describe('delete and end rules', () => {
  it('only manual students can be deleted', () => {
    expect(canDeleteStudent('MANUAL')).toBe(true)
    expect(canDeleteStudent('APPLICATION')).toBe(false)
    expect(canDeleteStudent('JOIN_CODE')).toBe(false)
  })
  it('an enrolment an application opened is not ended here', () => {
    expect(canEndEnrolmentHere({ open: true, applicationId: null })).toBe(true)
    expect(canEndEnrolmentHere({ open: true, applicationId: 'app' })).toBe(false)
    expect(canEndEnrolmentHere({ open: false, applicationId: null })).toBe(false)
  })
})

describe('the join code end date', () => {
  it('is required, not in the past and within 180 days', () => {
    expect(checkCodeExpiry('', today)).toBe(t.students.errors.expiryRequired)
    expect(checkCodeExpiry('2026-12-07', today)).toBe(t.students.errors.expiryPast)
    expect(checkCodeExpiry('2026-12-08', today)).toBeNull()
    expect(checkCodeExpiry(maxCodeDate(today), today)).toBeNull()
    expect(checkCodeExpiry(addDays(maxCodeDate(today), 1), today)).toBe(t.students.errors.expiryTooFar)
  })
  it('ends at the end of the chosen day and reads back as the same day', () => {
    const iso = codeExpiryInstant('2027-01-15')
    expect(codeExpiryToInput(iso)).toBe('2027-01-15')
    expect(new Date(iso).getHours()).toBe(23)
  })
})

describe('accepting a pending join', () => {
  const join = (over: Partial<CourseJoin> = {}): CourseJoin => ({
    id: 'j1', courseId: 'c1', courseName: 'Voleybol', status: 'PENDING', requesterName: 'Veli Kaya', studentFirstName: 'Ali',
    studentLastName: 'Kaya', studentBirthDate: '2016-03-10', studentAge: 10, studentGender: null, studentGrade: null, guardian: null,
    studentId: null, rejectReason: null, createdAt: '2026-12-01T10:00:00Z', decidedAt: null,
    suggestedMatches: [
      { studentId: 's-linked', firstName: 'Ali', lastName: 'Kaya', birthDate: '2016-03-10', status: 'ACTIVE', matchedBy: ['NAME_AND_BIRTH_DATE'], linkedToAccount: true, matchable: false },
      { studentId: 's-ok', firstName: 'Ali', lastName: 'Kaya', birthDate: '2016-03-10', status: 'ACTIVE', matchedBy: ['GUARDIAN_PHONE'], linkedToAccount: false, matchable: true },
    ],
    ...over,
  })

  it('starts as a new student with the discount tick off', () => {
    const f = emptyAcceptForm(join())
    expect(f.mode).toBe('new')
    expect(f.keepDiscountedPrice).toBe(false)
    expect(f.studentId).toBe('s-ok')
  })
  it('a new student sends an empty body; the tick is sent only when ticked and the course has a discount', () => {
    const f = emptyAcceptForm(join())
    expect(toAcceptRequest(f, true)).toEqual({})
    expect(toAcceptRequest({ ...f, keepDiscountedPrice: true }, true)).toEqual({ keepDiscountedPrice: true })
    expect(toAcceptRequest({ ...f, keepDiscountedPrice: true }, false)).toEqual({})
  })
  it('matching sends the student id and needs a student that can be matched', () => {
    const j = join()
    const f = { ...emptyAcceptForm(j), mode: 'match' as const }
    expect(toAcceptRequest(f, false)).toEqual({ studentId: 's-ok' })
    expect(validateAccept(f, j)).toBeNull()
    expect(validateAccept({ ...f, studentId: 's-linked' }, j)).toBe(t.students.errors.pickStudent)
    expect(validateAccept({ ...f, studentId: '' }, j)).toBe(t.students.errors.pickStudent)
    expect(validateAccept({ ...f, mode: 'new' }, j)).toBeNull()
  })
  it('says why a suggestion cannot be chosen', () => {
    const [linked, ok] = join().suggestedMatches
    expect(whyNotMatchable(linked!)).toBe('linked')
    expect(whyNotMatchable(ok!)).toBeNull()
    expect(whyNotMatchable({ ...linked!, linkedToAccount: false, status: 'PASSIVE' })).toBe('passive')
  })
  it('an unanswered join can be answered for 30 days', () => {
    expect(joinAnswerBy('2026-12-01T10:00:00Z').slice(0, 10)).toBe('2026-12-31')
    expect(joinAnswerBy('nope')).toBe('')
  })
})
