import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import type { JoinLookup } from '@/api/courseJoins'
import type { LegalVersions } from '@/api/types'
import { setLang } from '@/i18n'
import { buildJoinRequest, emptyJoinForm, fieldForJoinErrorCode, joinErrorMessage, looksLikeJoinCode, normalizeJoinCode, validateJoin } from './joinForm'

setLang('tr')

const TODAY = '2026-12-09'
const lookup = (over: Partial<JoinLookup> = {}): JoinLookup => ({
  courseId: 'c1', courseName: 'Voleybol', providerName: 'Demo', courseType: 'SPORTS', lessonFormat: 'GROUP', ageMin: 8, ageMax: 14,
  gender: 'ALL', genderRequired: false, gradeRequired: false, gradeMin: null, gradeMax: null, allGradeLevels: false, ...over,
})
const versions = { privacy: { version: 'p1' }, guardian: { version: 'g1' } } as unknown as LegalVersions
const filled = () => ({
  ...emptyJoinForm(), firstName: 'Elif', lastName: 'Kaya', birthDate: '2015-03-04', guardianFirstName: 'Ayşe', guardianLastName: 'Kaya',
  guardianPhone: '05321234567', guardianRelationship: 'MOTHER' as const, privacyConsent: true, guardianConsent: true,
})

describe('the join code', () => {
  it('is trimmed, upper-cased and loses spaces and dashes', () => {
    expect(normalizeJoinCode('  abcd-efgh ')).toBe('ABCDEFGH')
    expect(normalizeJoinCode('ab cd - ef gh')).toBe('ABCDEFGH')
  })

  it('looks like a code only with 8 characters of the alphabet (no 0, O, 1, I, L)', () => {
    expect(looksLikeJoinCode('k7m2-pq9x')).toBe(true)
    expect(looksLikeJoinCode('K7M2PQ9')).toBe(false)
    expect(looksLikeJoinCode('K7M2PQ9XX')).toBe(false)
    expect(looksLikeJoinCode('K7M2PQ0X')).toBe(false)
    expect(looksLikeJoinCode('K7M2PQ1L')).toBe(false)
  })
})

describe('the join form rules', () => {
  it('passes a complete form for a child', () => {
    expect(validateJoin(filled(), lookup(), TODAY)).toEqual({})
  })

  it('asks the guardian block and its consent only under 18', () => {
    const adult = { ...emptyJoinForm(), firstName: 'Ali', lastName: 'Demir', birthDate: '1990-01-01', privacyConsent: true }
    expect(validateJoin(adult, lookup({ ageMin: null, ageMax: null }), TODAY)).toEqual({})
    const child = { ...filled(), guardianFirstName: '', guardianPhone: '', guardianRelationship: '' as const, guardianConsent: false }
    const e = validateJoin(child, lookup(), TODAY)
    expect(Object.keys(e).sort()).toEqual(['guardianConsent', 'guardianFirstName', 'guardianPhone', 'guardianRelationship'])
  })

  it('always asks the privacy consent', () => {
    expect(validateJoin({ ...filled(), privacyConsent: false }, lookup(), TODAY).privacyConsent).toBeTruthy()
  })

  it('checks the age band for a normal course and the date itself', () => {
    expect(validateJoin({ ...filled(), birthDate: '2024-01-01' }, lookup(), TODAY).birthDate).toBeTruthy()
    expect(validateJoin({ ...filled(), birthDate: '' }, lookup(), TODAY).birthDate).toBeTruthy()
    expect(validateJoin({ ...filled(), birthDate: '2027-01-01' }, lookup(), TODAY).birthDate).toBeTruthy()
  })

  it('asks the gender only when the lookup says so, and it must match', () => {
    expect(validateJoin(filled(), lookup(), TODAY).gender).toBeUndefined()
    const rule = lookup({ genderRequired: true, gender: 'FEMALE' })
    expect(validateJoin(filled(), rule, TODAY).gender).toBeTruthy()
    expect(validateJoin({ ...filled(), gender: 'MALE' }, rule, TODAY).gender).toBeTruthy()
    expect(validateJoin({ ...filled(), gender: 'FEMALE' }, rule, TODAY).gender).toBeUndefined()
  })

  it('asks the grade only for Eğitim, inside its range, and then ignores the age', () => {
    const edu = lookup({ courseType: 'EDUCATION', gradeRequired: true, gradeMin: 5, gradeMax: 8, ageMin: null, ageMax: null })
    expect(validateJoin(filled(), edu, TODAY).grade).toBeTruthy()
    expect(validateJoin({ ...filled(), grade: '3' }, edu, TODAY).grade).toBeTruthy()
    expect(validateJoin({ ...filled(), grade: '6' }, edu, TODAY)).toEqual({})
    expect(validateJoin(filled(), lookup(), TODAY).grade).toBeUndefined()
  })
})

describe('the join request', () => {
  it('sends the guardian block with its consent and version only for a minor, and no health or notes', () => {
    const body = buildJoinRequest('ABCDEFGH', { ...filled(), firstName: '  Elif ' }, lookup(), versions, TODAY)
    expect(body).toEqual({
      code: 'ABCDEFGH',
      student: { firstName: 'Elif', lastName: 'Kaya', birthDate: '2015-03-04' },
      guardian: { firstName: 'Ayşe', lastName: 'Kaya', phone: '05321234567', relationship: 'MOTHER' },
      consents: { privacyNoticeVersion: 'p1', guardianConsent: true, guardianVersion: 'g1' },
    })
  })

  it('leaves out the guardian for an adult, and adds gender and grade only when asked', () => {
    const adult = { ...filled(), birthDate: '1990-01-01', gender: 'FEMALE' as const, grade: '7' }
    const plain = buildJoinRequest('ABCDEFGH', adult, lookup(), versions, TODAY)
    expect(plain.guardian).toBeUndefined()
    expect(plain.student).toEqual({ firstName: 'Elif', lastName: 'Kaya', birthDate: '1990-01-01' })
    expect(plain.consents).toEqual({ privacyNoticeVersion: 'p1' })
    const asked = buildJoinRequest('ABCDEFGH', adult, lookup({ genderRequired: true, gradeRequired: true }), versions, TODAY)
    expect(asked.student.gender).toBe('FEMALE')
    expect(asked.student.grade).toBe(7)
  })
})

describe('the API errors in words', () => {
  it('says the join codes in the join words, and the form codes at their field', () => {
    for (const c of ['JOIN_CODE_NOT_FOUND', 'DUPLICATE_JOIN', 'ALREADY_ENROLLED', 'ALREADY_APPLIED', 'JOIN_LIMIT_REACHED']) {
      expect(joinErrorMessage(new ApiError(409, c, ''))).toBeTruthy()
    }
    expect(joinErrorMessage(new ApiError(404, 'JOIN_CODE_NOT_FOUND', ''))).toContain('geçerli değil')
    expect(joinErrorMessage(new ApiError(429, 'TOO_MANY_REQUESTS', ''))).toContain('Çok fazla')
    expect(fieldForJoinErrorCode('GENDER_MISMATCH')).toBe('gender')
    expect(fieldForJoinErrorCode('GRADE_OUT_OF_RANGE')).toBe('grade')
    expect(fieldForJoinErrorCode('INVALID_PHONE')).toBe('guardianPhone')
    expect(fieldForJoinErrorCode('DUPLICATE_JOIN')).toBeNull()
  })
})
