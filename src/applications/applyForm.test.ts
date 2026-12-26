import { describe, expect, it } from 'vitest'
import type { LegalVersions } from '@/api/types'
import { setLang, t } from '@/i18n'
import {
  ageOn,
  ageRuleText,
  asksBody,
  asksGrade,
  buildApplicationRequest,
  clearApplicant,
  emptyApplyForm,
  fieldForApplyErrorCode,
  fillGuardian,
  fillSelf,
  genderRule,
  gradeFits,
  gradeRuleText,
  hasHealthData,
  isUnder18,
  istanbulToday,
  parseHeight,
  parseWeight,
  validateApply,
} from './applyForm'
import type { ApplyForm, CourseRules } from './applyForm'

setLang('tr')

const TODAY = '2026-12-08'
const versions = {
  privacy: { version: 'P1' }, healthConsent: { version: 'H1' }, guardian: { version: 'G1' }, terms: { version: 'T1' }, cookies: { version: 'C1' },
} as unknown as LegalVersions

const course = (over: Partial<CourseRules> = {}): CourseRules => ({
  id: 'c1', type: 'ART', ageMin: 8, ageMax: 12, gradeMin: null, gradeMax: null, allGradeLevels: false, gender: 'ALL',
  healthWarnings: null, healthReportRequired: false, ...over,
})

/** A child of 10 with everything ticked that applies. */
const form = (over: Partial<ApplyForm> = {}): ApplyForm => ({
  ...emptyApplyForm(), relationship: 'CHILD', firstName: 'Elif', lastName: 'Demir', birthDate: '2016-04-02', gender: 'FEMALE',
  guardianFirstName: 'Ayşe', guardianLastName: 'Demir', guardianPhone: '0532 123 45 67', guardianRelationship: 'MOTHER',
  privacyConsent: true, guardianConsent: true, ...over,
})

describe('the day of applying and the age', () => {
  it('uses the Turkish day, which is ahead of UTC in the evening', () => {
    expect(istanbulToday(new Date('2026-12-31T22:00:00Z'))).toBe('2027-01-01')
    expect(istanbulToday(new Date('2026-12-31T20:59:00Z'))).toBe('2026-12-31')
  })

  it('counts whole years on the given day', () => {
    expect(ageOn('2016-04-02', TODAY)).toBe(10)
    expect(ageOn('2016-12-08', TODAY)).toBe(10)
    expect(ageOn('2016-12-09', TODAY)).toBe(9)
    expect(ageOn('2030-01-01', TODAY)).toBeNull()
    expect(ageOn('2016-02-31', TODAY)).toBeNull()
    expect(ageOn('', TODAY)).toBeNull()
  })

  it('is under 18 until the 18th birthday, decided on the Turkish day', () => {
    expect(isUnder18('2008-12-09', TODAY)).toBe(true)
    expect(isUnder18('2008-12-08', TODAY)).toBe(false)
    // 21:30 UTC on 8 December is already 9 December in Istanbul, so this person turns 18 "today"
    expect(isUnder18('2008-12-09', istanbulToday(new Date('2026-12-08T21:30:00Z')))).toBe(false)
  })
})

describe('what each course type asks', () => {
  it('asks the grade for Eğitim only and height and weight for SPORTS only', () => {
    expect(asksGrade('EDUCATION')).toBe(true)
    expect(['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES'].some((x) => asksGrade(x as never))).toBe(false)
    expect(asksBody('SPORTS')).toBe(true)
    expect(['EDUCATION', 'ART', 'MUSIC', 'CRAFTS_HOBBIES'].some((x) => asksBody(x as never))).toBe(false)
  })

  it('a gender rule exists only for SPORTS courses for one gender', () => {
    expect(genderRule({ type: 'SPORTS', gender: 'FEMALE' })).toBe('FEMALE')
    expect(genderRule({ type: 'SPORTS', gender: 'ALL' })).toBeNull()
    expect(genderRule({ type: 'ART', gender: 'FEMALE' })).toBeNull()
  })

  it('says the age and grade rules in words', () => {
    expect(ageRuleText({ ageMin: 8, ageMax: 12 })).toBe('Bu kurs 8 ile 12 yaş arasındakilere açık.')
    expect(ageRuleText({ ageMin: 8, ageMax: null })).toBe('Bu kurs 8 yaş ve üzerine açık.')
    expect(ageRuleText({ ageMin: null, ageMax: null })).toBe('')
    expect(gradeRuleText({ allGradeLevels: true, gradeMin: null, gradeMax: null })).toBe(t.apply.gradeRuleAll)
    expect(gradeRuleText({ allGradeLevels: false, gradeMin: 4, gradeMax: 8 })).toBe('Bu kurs 4. sınıf ile 8. sınıf arasındaki sınıflara açık.')
  })

  it('a grade fits when the course takes all grades or the grade is in range', () => {
    expect(gradeFits(3, { allGradeLevels: true, gradeMin: null, gradeMax: null })).toBe(true)
    expect(gradeFits(3, { allGradeLevels: false, gradeMin: 4, gradeMax: 8 })).toBe(false)
    expect(gradeFits(8, { allGradeLevels: false, gradeMin: 4, gradeMax: 8 })).toBe(true)
    expect(gradeFits(9, { allGradeLevels: false, gradeMin: 4, gradeMax: 8 })).toBe(false)
  })
})

describe('Kendim: the account fills and the guardian block starts from the account', () => {
  const account = { firstName: 'Ayşe', lastName: 'Demir', birthDate: '1985-03-01', phone: '+905321234567' }
  it('copies names, birth date and phone from the account', () => {
    const f = emptyApplyForm()
    fillSelf(f, account)
    expect([f.firstName, f.lastName, f.birthDate, f.phone]).toEqual(['Ayşe', 'Demir', '1985-03-01', '+905321234567'])
    clearApplicant(f)
    expect([f.firstName, f.lastName, f.birthDate, f.phone, f.gender, f.grade]).toEqual(['', '', '', '', '', ''])
  })
  it('pre-fills the guardian with the account holder but leaves the relationship open', () => {
    const f = emptyApplyForm()
    fillGuardian(f, account)
    expect([f.guardianFirstName, f.guardianLastName, f.guardianPhone, f.guardianRelationship]).toEqual(['Ayşe', 'Demir', '+905321234567', ''])
  })
})

describe('checks said at the field', () => {
  it('a valid child application passes', () => {
    expect(validateApply(form(), course(), TODAY)).toEqual({})
  })

  it('says an age outside the course range at the birth date: "Girilen yaş bu kursa uygun değil."', () => {
    expect(validateApply(form({ birthDate: '2019-01-01' }), course(), TODAY).birthDate).toBe('Girilen yaş bu kursa uygun değil.')
    expect(validateApply(form({ birthDate: '2010-01-01' }), course(), TODAY).birthDate).toBe('Girilen yaş bu kursa uygun değil.')
    // an empty end is open
    expect(validateApply(form({ birthDate: '2000-01-01', guardianFirstName: '' }), course({ ageMax: null }), TODAY).birthDate).toBeUndefined()
  })

  it('an empty form reports every required field at once (names, birth date, gender, privacy consent)', () => {
    const errs = validateApply(emptyApplyForm(), course(), TODAY)
    expect(Object.keys(errs).sort()).toEqual(['birthDate', 'firstName', 'gender', 'lastName', 'privacyConsent'])
  })

  it('Eğitim: the grade is required and checked against the range; the age is not looked at', () => {
    const edu = course({ type: 'EDUCATION', ageMin: null, ageMax: null, gradeMin: 4, gradeMax: 8 })
    expect(validateApply(form({ birthDate: '2016-04-02' }), edu, TODAY).grade).toBe(t.apply.errors.gradeRequired)
    expect(validateApply(form({ grade: '3' }), edu, TODAY).grade).toContain('uymuyor')
    expect(validateApply(form({ grade: '5' }), edu, TODAY)).toEqual({})
    // the age is outside any range here and nobody complains
    expect(validateApply(form({ grade: '5', birthDate: '2000-01-01', guardianFirstName: '' }), { ...edu, ageMin: 8, ageMax: 9 }, TODAY).birthDate).toBeUndefined()
    // other types never ask the grade
    expect(validateApply(form(), course(), TODAY).grade).toBeUndefined()
  })

  it('gender is always required; a gendered SPORTS course also checks that it matches', () => {
    expect(validateApply(form({ gender: '' }), course(), TODAY).gender).toBe(t.apply.errors.genderRequired)
    const girls = course({ type: 'SPORTS', gender: 'FEMALE' })
    expect(validateApply(form({ gender: 'MALE' }), girls, TODAY).gender).toBe('Bu kurs yalnızca kadınlara açık.')
    expect(validateApply(form({ gender: 'FEMALE' }), girls, TODAY).gender).toBeUndefined()
    // an Art course "for girls" does not exist; the rule is ignored outside SPORTS
    expect(validateApply(form({ gender: 'MALE' }), course({ gender: 'FEMALE' }), TODAY).gender).toBeUndefined()
  })

  it('under 18: the guardian is required (all four fields) and so is the guardian consent', () => {
    const e = validateApply(form({ guardianFirstName: '', guardianLastName: '', guardianPhone: '', guardianRelationship: '', guardianConsent: false }), course(), TODAY)
    expect(Object.keys(e).sort()).toEqual(['guardianConsent', 'guardianFirstName', 'guardianLastName', 'guardianPhone', 'guardianRelationship'])
  })

  it('an adult has no guardian checks', () => {
    const adult = form({ relationship: 'OTHER', birthDate: '1990-01-01', guardianFirstName: '', guardianLastName: '', guardianPhone: '', guardianRelationship: '', guardianConsent: false })
    expect(validateApply(adult, course({ ageMax: null }), TODAY)).toEqual({})
  })

  it('the privacy notice is always required', () => {
    expect(validateApply(form({ privacyConsent: false }), course(), TODAY).privacyConsent).toBe(t.apply.errors.privacyConsent)
  })

  it('course health warnings must be acknowledged, any type', () => {
    const w = course({ healthWarnings: 'Kalp hastaları doktora danışsın' })
    expect(validateApply(form(), w, TODAY).warningsAck).toBe(t.apply.errors.warningsAck)
    expect(validateApply(form({ warningsAck: true }), w, TODAY)).toEqual({})
    expect(validateApply(form(), course({ healthWarnings: '  ' }), TODAY).warningsAck).toBeUndefined()
  })

  it('names and the long texts are checked', () => {
    expect(validateApply(form({ firstName: '' }), course(), TODAY).firstName).toBeTruthy()
    expect(validateApply(form({ lastName: '1234' }), course(), TODAY).lastName).toBeTruthy()
    expect(validateApply(form({ notes: 'x'.repeat(2001) }), course(), TODAY).notes).toBeTruthy()
    expect(validateApply(form({ notes: 'x'.repeat(2000) }), course(), TODAY).notes).toBeUndefined()
    expect(validateApply(form({ birthDate: '' }), course(), TODAY).birthDate).toBe(t.validation.birthDateRequiredOther)
  })
})

describe('health answers', () => {
  const sports = course({ type: 'SPORTS' })

  it('no health answers: no health consent needed', () => {
    expect(hasHealthData(form(), 'SPORTS')).toBe(false)
    expect(validateApply(form(), sports, TODAY).healthConsent).toBeUndefined()
  })

  it('any health answer needs its own consent: a measurement, or support needs', () => {
    expect(hasHealthData(form({ height: '140', weight: '35' }), 'SPORTS')).toBe(true)
    expect(hasHealthData(form({ hasSupportNeeds: true }), 'ART')).toBe(true)
    expect(validateApply(form({ height: '140', weight: '35' }), sports, TODAY).healthConsent).toBe(t.apply.errors.healthConsent)
    expect(validateApply(form({ hasSupportNeeds: true }), course(), TODAY).healthConsent).toBe(t.apply.errors.healthConsent)
    expect(validateApply(form({ hasSupportNeeds: true, healthConsent: true }), course(), TODAY)).toEqual({})
  })

  it('height and weight outside SPORTS are not asked and count as no health data', () => {
    expect(hasHealthData(form({ height: '140', weight: '35' }), 'ART')).toBe(false)
    expect(validateApply(form({ height: '9999' }), course(), TODAY).height).toBeUndefined()
  })

  it('height and weight come both or neither, inside the API ranges', () => {
    expect(validateApply(form({ height: '140' }), sports, TODAY).weight).toBe(t.apply.errors.bodyBoth)
    expect(validateApply(form({ weight: '35' }), sports, TODAY).height).toBe(t.apply.errors.bodyBoth)
    expect(validateApply(form({ height: '49', weight: '35', healthConsent: true }), sports, TODAY).height).toBeTruthy()
    expect(validateApply(form({ height: '251', weight: '35', healthConsent: true }), sports, TODAY).height).toBeTruthy()
    expect(validateApply(form({ height: '140', weight: '9', healthConsent: true }), sports, TODAY).weight).toBeTruthy()
    expect(validateApply(form({ height: '140', weight: '300.1', healthConsent: true }), sports, TODAY).weight).toBeTruthy()
    expect(validateApply(form({ height: '140', weight: '35,55', healthConsent: true }), sports, TODAY).weight).toBeTruthy()
    expect(validateApply(form({ height: '140', weight: '35,5', healthConsent: true }), sports, TODAY)).toEqual({})
  })

  it('parses weight with a comma or a dot and at most one decimal', () => {
    expect(parseWeight('35,5')).toBe(35.5)
    expect(parseWeight('35.5')).toBe(35.5)
    expect(parseWeight('35')).toBe(35)
    expect(parseWeight('35.55')).toBeNull()
    expect(parseHeight('140')).toBe(140)
    expect(parseHeight('140.5')).toBeNull()
  })

  it('the support text has a limit', () => {
    expect(validateApply(form({ hasSupportNeeds: true, healthConsent: true, supportNeedsText: 'x'.repeat(1001) }), course(), TODAY).supportNeedsText).toBeTruthy()
  })
})

describe('the request never holds a block that does not apply', () => {
  it('a child: guardian block and guardian consent with their own versions, no health block, no health consent', () => {
    const body = buildApplicationRequest(form(), course(), versions, TODAY)
    expect(body).toEqual({
      courseId: 'c1',
      applicant: { firstName: 'Elif', lastName: 'Demir', birthDate: '2016-04-02', gender: 'FEMALE', phone: null, grade: null },
      relationship: 'CHILD',
      guardian: { firstName: 'Ayşe', lastName: 'Demir', phone: '0532 123 45 67', relationship: 'MOTHER' },
      consents: { privacyNoticeVersion: 'P1', guardianConsent: true, guardianVersion: 'G1' },
    })
    expect('health' in body).toBe(false)
    expect('healthWarningsAcknowledged' in body).toBe(false)
    expect('notes' in body).toBe(false)
  })

  it('an adult never sends a guardian block, even if the form still holds one from an earlier choice', () => {
    const adult = form({ relationship: 'SELF', birthDate: '1985-03-01', guardianConsent: true })
    const body = buildApplicationRequest(adult, course({ ageMax: null }), versions, TODAY)
    expect('guardian' in body).toBe(false)
    expect(body.consents).toEqual({ privacyNoticeVersion: 'P1' })
  })

  it('health answers bring the health block and the health consent with its version', () => {
    const body = buildApplicationRequest(
      form({ height: '140', weight: '35,5', hasSupportNeeds: true, supportNeedsText: ' Işitme cihazı ', healthConsent: true }),
      course({ type: 'SPORTS' }),
      versions,
      TODAY,
    )
    expect(body.health).toEqual({ heightCm: 140, weightKg: 35.5, hasSupportNeeds: true, supportNeedsText: 'Işitme cihazı' })
    expect(body.consents.healthDataConsent).toBe(true)
    expect(body.consents.healthConsentVersion).toBe('H1')
  })

  it('support needs alone: no height or weight, and the text only when there are needs', () => {
    const only = buildApplicationRequest(form({ hasSupportNeeds: true, healthConsent: true }), course(), versions, TODAY)
    expect(only.health).toEqual({ heightCm: null, weightKg: null, hasSupportNeeds: true, supportNeedsText: null })
    const stale = buildApplicationRequest(form({ hasSupportNeeds: false, supportNeedsText: 'old', height: '140', weight: '35', healthConsent: true }), course({ type: 'SPORTS' }), versions, TODAY)
    expect(stale.health).toEqual({ heightCm: 140, weightKg: 35, hasSupportNeeds: false, supportNeedsText: null })
  })

  it('height and weight typed before switching to a non-sports course are not sent', () => {
    const body = buildApplicationRequest(form({ height: '140', weight: '35' }), course(), versions, TODAY)
    expect('health' in body).toBe(false)
    expect(body.consents.healthDataConsent).toBeUndefined()
  })

  it('the grade goes only with Eğitim and the warnings tick only with warnings', () => {
    const edu = course({ type: 'EDUCATION', ageMin: null, ageMax: null, gradeMin: 4, gradeMax: 8, healthWarnings: 'Dikkat' })
    const body = buildApplicationRequest(form({ grade: '5', warningsAck: true }), edu, versions, TODAY)
    expect(body.applicant.grade).toBe(5)
    expect(body.healthWarningsAcknowledged).toBe(true)
    expect(buildApplicationRequest(form({ grade: '5' }), course(), versions, TODAY).applicant.grade).toBeNull()
  })

  it('names are tidied, an empty phone and notes are left out, a given phone and note are trimmed', () => {
    const body = buildApplicationRequest(form({ firstName: '  Elif   Su ', phone: ' 0532 111 22 33 ', notes: ' Merhaba ' }), course(), versions, TODAY)
    expect(body.applicant.firstName).toBe('Elif Su')
    expect(body.applicant.phone).toBe('0532 111 22 33')
    expect(body.notes).toBe('Merhaba')
  })
})

describe('API error codes at the right field', () => {
  const f = form()
  it('puts each code at its own field', () => {
    expect(fieldForApplyErrorCode('SELF_APPLICANT_MISMATCH', f, false)).toBe('relationship')
    expect(fieldForApplyErrorCode('AGE_OUT_OF_RANGE', f, true)).toBe('birthDate')
    expect(fieldForApplyErrorCode('INVALID_BIRTH_DATE', f, true)).toBe('birthDate')
    for (const c of ['GENDER_REQUIRED', 'GENDER_MISMATCH']) expect(fieldForApplyErrorCode(c, f, true), c).toBe('gender')
    for (const c of ['GRADE_REQUIRED', 'GRADE_OUT_OF_RANGE', 'GRADE_EDUCATION_ONLY']) expect(fieldForApplyErrorCode(c, f, true), c).toBe('grade')
    expect(fieldForApplyErrorCode('GUARDIAN_CONSENT_REQUIRED', f, true)).toBe('guardianConsent')
    expect(fieldForApplyErrorCode('HEALTH_CONSENT_REQUIRED', f, true)).toBe('healthConsent')
    expect(fieldForApplyErrorCode('SUPPORT_NEEDS_TEXT_WITHOUT_NEEDS', f, true)).toBe('supportNeedsText')
    expect(fieldForApplyErrorCode('HEALTH_WARNINGS_NOT_ACKNOWLEDGED', f, true)).toBe('warningsAck')
    expect(fieldForApplyErrorCode('BODY_MEASURES_BOTH_OR_NONE', form({ height: '140' }), true)).toBe('weight')
    expect(fieldForApplyErrorCode('BODY_MEASURES_BOTH_OR_NONE', form({ weight: '40' }), true)).toBe('height')
  })

  it('codes without a single field go to the top', () => {
    for (const c of ['DUPLICATE_APPLICATION', 'COURSE_NOT_ACCEPTING_APPLICATIONS', 'LEGAL_VERSION_OUTDATED', 'APPLICATION_LIMIT_REACHED', 'GUARDIAN_NOT_ALLOWED', 'VALIDATION_FAILED']) {
      expect(fieldForApplyErrorCode(c, f, true), c).toBeNull()
    }
  })

  it('points INVALID_PHONE at the number that does not look right', () => {
    expect(fieldForApplyErrorCode('INVALID_PHONE', form({ phone: '123' }), true)).toBe('phone')
    expect(fieldForApplyErrorCode('INVALID_PHONE', form({ phone: '0532 111 22 33', guardianPhone: '12' }), true)).toBe('guardianPhone')
    expect(fieldForApplyErrorCode('INVALID_PHONE', form({ phone: '' }), false)).toBe('phone')
  })

  it('GUARDIAN_REQUIRED points at the first empty guardian field', () => {
    expect(fieldForApplyErrorCode('GUARDIAN_REQUIRED', form({ guardianFirstName: '' }), true)).toBe('guardianFirstName')
    expect(fieldForApplyErrorCode('GUARDIAN_REQUIRED', form({ guardianPhone: '' }), true)).toBe('guardianPhone')
    expect(fieldForApplyErrorCode('GUARDIAN_REQUIRED', f, true)).toBe('guardianRelationship')
  })
})
