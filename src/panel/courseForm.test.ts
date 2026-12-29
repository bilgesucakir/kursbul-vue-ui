import { describe, expect, it } from 'vitest'
import type { Course } from '@/api/types'
import { setLang, t } from '@/i18n'
import {
  allowedLocationModes,
  changeBranch,
  changedFields,
  changeFree,
  changeType,
  courseToForm,
  discountedHundredths,
  discountEnded,
  emptyCourseForm,
  emptySlot,
  fieldForCourseErrorCode,
  firstTabWithErrors,
  formToRequest,
  parseDecimal2,
  pricePreview,
  restoreFields,
  snapshot,
  tabOfField,
  validateCourse,
  validateSlots,
} from './courseForm'
import type { CourseForm } from './courseForm'

setLang('tr')

function slot(day: string, start: string, end: string) {
  return { ...emptySlot(), day, start, end }
}

/** A complete sports course, paid monthly. */
function valid(): CourseForm {
  const f = emptyCourseForm()
  changeType(f, 'SPORTS')
  f.lessonFormat = 'GROUP'
  f.name = 'Kız Voleybol Okulu'
  changeBranch(f, '12')
  f.locationMode = 'ONLINE'
  f.ageMin = '8'
  f.ageMax = '12'
  f.disabilityApproach = 'STANDARD'
  f.periodType = 'ALL_YEAR'
  f.slots = [slot('1', '17:00', '18:30'), slot('3', '17:00', '18:30')]
  changeFree(f, 'no')
  f.priceAmount = '1200'
  f.billingPeriod = 'MONTHLY'
  f.equipmentNeeded = 'no'
  f.hasOtherFees = 'no'
  return f
}

describe('money and discount arithmetic', () => {
  it('reads prices with a comma or a dot, at most two decimals', () => {
    expect(parseDecimal2('1200')).toBe(120000)
    expect(parseDecimal2('1200,5')).toBe(120050)
    expect(parseDecimal2('12.34')).toBe(1234)
    expect(parseDecimal2('1.200')).toBe(120000)
    expect(parseDecimal2('1.200,50')).toBe(120050)
    for (const bad of ['', 'abc', '1,234', '1.2.3', '-5', '123456789']) expect(parseDecimal2(bad)).toBeNull()
  })

  it('every number says what is wrong with it: nothing above 0, too large, too many decimals', () => {
    const v = t.courses.v
    const errors = (o: object) => validateCourse(Object.assign(valid(), { free: 'no', billingPeriod: 'MONTHLY', priceAmount: '1200' }, o))
    for (const s of ['', '0', '0,00', '-5', 'abc', '1,2,3']) expect(errors({ priceAmount: s }).price, s).toBe(v.priceRequired)
    for (const s of ['1000000,01', '1000000000', '10000000000', '1.000.000.000', '1000001']) expect(errors({ priceAmount: s }).price, s).toBe('Tutar en çok 1.000.000 TL olabilir.')
    for (const s of ['12,345', '0,001']) expect(errors({ priceAmount: s }).price, s).toBe(v.amountDecimals)
    for (const s of ['1', '0,5', '1.200', '1.200,50', '1000000', '1.000.000', '1500 TL']) expect(errors({ priceAmount: s }).price, s).toBeUndefined()

    const discount = (discountChoice: string, discountValue: string) => errors({ discountChoice, discountValue }).discountValue
    expect(discount('AMOUNT', '')).toBe(v.amountRequired)
    expect(discount('AMOUNT', '0')).toBe(v.priceRequired)
    expect(discount('AMOUNT', '10000000000')).toBe(v.amountTooLarge(1_000_000))
    expect(discount('AMOUNT', '1200')).toBe(v.amountBelowPrice)
    expect(discount('PERCENT', '10,555')).toBe(v.amountDecimals)
    for (const s of ['0', '-1', '100', '10000000000']) expect(discount('PERCENT', s), s).toBe(v.percentRange)

    for (const s of ['0', '-1', '201', '1,5']) expect(errors({ instructorCount: s }).instructorCount, s).toBe(t.validation.wholeNumber(1, 200))
    for (const s of ['', '1', '200']) expect(errors({ instructorCount: s }).instructorCount, s).toBeUndefined()
    for (const s of ['0', '-1', '100001']) expect(errors({ capacity: s }).capacity, s).toBe(t.validation.wholeNumber(1, 100000))
  })

  it('the approximate cost is text, but its amount is checked', () => {
    const cost = (equipmentCostNote: string) =>
      validateCourse(Object.assign(valid(), { equipmentNeeded: 'yes', equipmentProvided: true, equipmentCostNote })).equipmentCostNote
    for (const s of ['', '3000', '3.000 TL', 'Satın almak için yaklaşık 3000 TL.', '1.500-2.000 TL', 'Fiyatı değişir']) expect(cost(s), s).toBeUndefined()
    for (const s of ['0', '0 TL', '-5']) expect(cost(s), s).toBe(t.courses.v.priceRequired)
    for (const s of ['1000000000', '1 000 000 000 TL', 'Yaklaşık 1.000.000.000 TL']) expect(cost(s), s).toBe(t.courses.v.amountTooLarge(1_000_000))
    expect(cost('10,555')).toBe(t.courses.v.amountDecimals)
  })

  it('percent: rounds half up like the API; amount: price minus amount', () => {
    expect(discountedHundredths(120000, 'PERCENT', 1000)).toBe(108000)
    expect(discountedHundredths(1005, 'PERCENT', 5000)).toBe(503) // 502.5 rounds up
    expect(discountedHundredths(120000, 'AMOUNT', 20000)).toBe(100000)
  })

  it('refuses a percent outside 1-99 and an amount that is not below the price', () => {
    expect(discountedHundredths(120000, 'PERCENT', 0)).toBeNull()
    expect(discountedHundredths(120000, 'PERCENT', 10000)).toBeNull()
    expect(discountedHundredths(120000, 'AMOUNT', 120000)).toBeNull()
    expect(discountedHundredths(120000, 'AMOUNT', 0)).toBeNull()
  })

  it('the preview shows old and new price, and nothing for a free course or no discount', () => {
    const f = valid()
    expect(pricePreview(f)).toBeNull()
    f.discountChoice = 'PERCENT'
    f.discountValue = '10'
    expect(pricePreview(f)).toEqual({ old: 1200, now: 1080 })
    changeFree(f, 'yes')
    expect(pricePreview(f)).toBeNull()
    expect(f.discountChoice).toBe('NONE')
  })

  it('an end date before today means the discount would not show', () => {
    expect(discountEnded('2026-12-06', '2026-12-07')).toBe(true)
    expect(discountEnded('2026-12-07', '2026-12-07')).toBe(false)
    expect(discountEnded('', '2026-12-07')).toBe(false)
  })

  it('validates the discount value under the right field', () => {
    const f = valid()
    f.discountChoice = 'PERCENT'
    f.discountValue = '100'
    expect(validateCourse(f).discountValue).toBe(t.courses.v.percentRange)
    f.discountChoice = 'AMOUNT'
    f.discountValue = '1200'
    expect(validateCourse(f).discountValue).toBe(t.courses.v.amountBelowPrice)
    f.discountValue = '200'
    expect(validateCourse(f).discountValue).toBeUndefined()
  })
})

describe('schedule slots', () => {
  it('needs 1 to 21 rows with times, the end after the start', () => {
    expect(validateSlots([]).slots).toBe(t.courses.v.slotsMin)
    expect(validateSlots([slot('1', '', '18:00')])['slot.0']).toBe(t.courses.v.slotTimes)
    expect(validateSlots([slot('1', '18:00', '17:00')])['slot.0']).toBe(t.courses.v.slotOrder)
    expect(validateSlots(Array.from({ length: 22 }, (_, i) => slot(String((i % 7) + 1), '08:00', '08:30'))).slots).toBeTruthy()
  })

  it('refuses overlap on one day; back to back and other days are fine', () => {
    expect(validateSlots([slot('1', '17:00', '18:00'), slot('1', '17:30', '19:00')])['slot.1']).toBe(t.courses.v.slotOverlap)
    expect(validateSlots([slot('1', '17:00', '18:00'), slot('1', '18:00', '19:00')])).toEqual({})
    expect(validateSlots([slot('1', '17:00', '18:00'), slot('2', '17:30', '19:00')])).toEqual({})
  })
})

describe('type rules', () => {
  it('Eğitim swaps ages for grades; leaving Eğitim swaps them back', () => {
    const f = valid()
    changeType(f, 'EDUCATION')
    expect(f.ageMin).toBe('')
    expect(f.branch).toBe('')
    f.allGradeLevels = false
    expect(validateCourse(f).grades).toBe(t.courses.v.gradesRequired)
    expect(validateCourse(f).age).toBeUndefined()
    f.gradeMin = '9'
    f.gradeMax = '5'
    expect(validateCourse(f).grades).toBe(t.courses.v.gradeOrder)
    f.gradeMax = '12'
    expect(validateCourse(f).grades).toBeUndefined()
    changeType(f, 'MUSIC')
    expect(f.gradeMin).toBe('')
    expect(validateCourse(f).age).toBe(t.courses.v.ageMinRequired)
  })

  it('sports-only answers are cleared for other types and never sent', () => {
    const f = valid()
    f.gender = 'FEMALE'
    f.para = true
    f.tryoutRequired = true
    f.healthReportRequired = true
    changeType(f, 'ART')
    expect([f.gender, f.para, f.tryoutRequired, f.healthReportRequired]).toEqual(['ALL', false, false, false])
  })

  it('an individual may use all five places, others only a venue or online', () => {
    expect(allowedLocationModes('INDIVIDUAL')).toHaveLength(5)
    expect(allowedLocationModes('CLUB')).toEqual(['VENUE', 'ONLINE'])
    expect(allowedLocationModes(null)).toEqual(['VENUE', 'ONLINE'])
  })

  it('a venue needs a location', () => {
    const f = valid()
    f.locationMode = 'VENUE'
    expect(validateCourse(f).location).toBe(t.courses.v.venueRequired)
    f.locationId = 'abc'
    expect(validateCourse(f).location).toBeUndefined()
  })

  it('a typed branch needs its name; no branch is an error', () => {
    const f = valid()
    changeBranch(f, '')
    expect(validateCourse(f).branch).toBe(t.courses.v.branchRequired)
    changeBranch(f, 'OTHER')
    expect(validateCourse(f).customBranchName).toBe(t.validation.required)
  })

  it('accessibility: types are needed unless Standard', () => {
    const f = valid()
    f.disabilityApproach = 'INCLUSIVE'
    expect(validateCourse(f).disabilityTypes).toBe(t.validation.disabilityTypesRequired)
    f.disabilityTypes = ['OTHER']
    expect(validateCourse(f).disabilityOtherText).toBe(t.validation.disabilityOtherRequired)
  })

  it('equipment and other fees follow their answers', () => {
    const f = valid()
    f.equipmentNeeded = 'yes'
    expect(validateCourse(f).equipment).toBe(t.courses.v.equipmentMethod)
    f.equipmentBuy = true
    expect(validateCourse(f).equipmentDescription).toBe(t.validation.required)
    f.hasOtherFees = 'yes'
    expect(validateCourse(f).otherFees).toBe(t.courses.v.feesNames)
  })

  it('a valid course has no errors', () => {
    expect(validateCourse(valid())).toEqual({})
  })
})

describe('payload', () => {
  it('builds the request for a sports course', () => {
    const body = formToRequest(valid())
    expect(body).toMatchObject({
      type: 'SPORTS',
      branchId: 12,
      customBranchName: null,
      ageMin: 8,
      ageMax: 12,
      gradeMin: null,
      allGradeLevels: false,
      free: false,
      priceAmount: 1200,
      billingPeriod: 'MONTHLY',
      currency: 'TRY',
      discountType: null,
      startDate: null,
      locationId: null,
      equipmentNeeded: false,
      hasOtherFees: false,
      otherFees: [],
      scheduleSlots: [
        { dayOfWeek: 1, startTime: '17:00', endTime: '18:30' },
        { dayOfWeek: 3, startTime: '17:00', endTime: '18:30' },
      ],
    })
    expect('version' in body).toBe(false)
  })

  it('does not send leftovers: grades for Eğitim only, no discount when free, no dates for all year', () => {
    const f = valid()
    f.startDate = '2027-01-01'
    f.discountChoice = 'PERCENT'
    f.discountValue = '10'
    changeFree(f, 'yes')
    f.priceAmount = '5'
    const body = formToRequest(f)
    expect(body).toMatchObject({ free: true, priceAmount: null, billingPeriod: null, discountType: null, discountValue: null, startDate: null })
    changeType(f, 'EDUCATION')
    f.allGradeLevels = true
    f.ageMin = '9'
    expect(formToRequest(f)).toMatchObject({ allGradeLevels: true, gradeMin: null, ageMin: null, gender: 'ALL', para: false })
  })

  it('sends the discount, a custom branch with no sub-branches, and drops blank fee names', () => {
    const f = valid()
    f.discountChoice = 'AMOUNT'
    f.discountValue = '200,50'
    f.discountEndsAt = '2027-01-31'
    f.branch = 'OTHER'
    f.customBranchName = '  Goalball '
    f.subBranchIds = [1, 2]
    f.hasOtherFees = 'yes'
    f.otherFees = [{ key: 1, name: ' Kayıt ' }, { key: 2, name: '  ' }]
    expect(formToRequest(f)).toMatchObject({
      discountType: 'AMOUNT',
      discountValue: 200.5,
      discountEndsAt: '2027-01-31',
      branchId: null,
      customBranchName: 'Goalball',
      subBranchIds: [],
      hasOtherFees: true,
      otherFees: ['Kayıt'],
    })
  })

  it('sends the version on an edit', () => {
    const f = valid()
    f.version = 4
    expect(formToRequest(f).version).toBe(4)
  })
})

describe('from the API and back', () => {
  const course = {
    id: 'c1', version: 3, status: 'DRAFT', type: 'EDUCATION', lessonFormat: 'ONE_TO_ONE', name: 'Matematik', description: null,
    branch: { id: 7, slug: 'x', nameTr: 'Matematik', nameEn: 'Maths' }, customBranchName: null, subBranches: [], para: false,
    locationMode: 'ONLINE', locationId: null, gender: 'ALL', ageMin: null, ageMax: null, gradeMin: 9, gradeMax: 12,
    allGradeLevels: false, level: null, tryoutRequired: false, freeTrial: false, disabilityApproach: 'STANDARD', disabilityTypes: [],
    disabilityOtherText: null, adaptationsText: null, companionAllowed: null, healthWarnings: null, healthReportRequired: false,
    periodType: 'ALL_YEAR', startDate: null, endDate: null, scheduleSlots: [{ dayOfWeek: 2, startTime: '18:00:00', endTime: '19:30:00' }],
    free: false, priceAmount: 450.5, billingPeriod: 'PER_SESSION', priceNotes: null, discountType: 'PERCENT', discountValue: 10,
    discountEndsAt: '2027-01-31', equipmentNeeded: false, equipmentProvided: false, equipmentBuy: false, equipmentRent: false,
    equipmentDescription: null, equipmentCostNote: null, hasOtherFees: false, otherFees: [], capacity: 12, instructorCount: null,
    instructorNames: null,
  } as unknown as Course

  it('loads into the form and builds the same request', () => {
    const f = courseToForm(course)
    expect(f.version).toBe(3)
    expect(f.slots[0]).toMatchObject({ day: '2', start: '18:00', end: '19:30' })
    expect(f.priceAmount).toBe('450,5')
    expect(validateCourse(f)).toEqual({})
    expect(formToRequest(f)).toMatchObject({ gradeMin: 9, gradeMax: 12, priceAmount: 450.5, discountType: 'PERCENT', discountValue: 10, version: 3, capacity: 12 })
  })

  it('the snapshot ignores ids and the version, so it detects real changes only', () => {
    const a = courseToForm(course)
    const b = courseToForm(course)
    b.version = 9
    expect(snapshot(a)).toBe(snapshot(b))
    b.name = 'Başka'
    expect(snapshot(a)).not.toBe(snapshot(b))
  })
})

describe('a colleague saved first', () => {
  it('lists what the person changed and can bring it back over the latest version', () => {
    const theirs = valid()
    const mine = valid()
    mine.name = 'Benim adım'
    mine.slots = [slot('5', '10:00', '11:00')]
    const keys = changedFields(theirs, mine)
    expect(keys.sort()).toEqual(['name', 'slots'])
    theirs.version = 8
    restoreFields(theirs, mine, keys)
    expect(theirs.name).toBe('Benim adım')
    expect(theirs.slots[0]).toMatchObject({ day: '5', start: '10:00' })
    expect(theirs.version).toBe(8)
  })
})

describe('errors by field and tab', () => {
  it('maps the API codes to fields and the fields to their tab', () => {
    expect(fieldForCourseErrorCode('AGE_REQUIRED')).toBe('age')
    expect(fieldForCourseErrorCode('SCHEDULE_OVERLAP')).toBe('slots')
    expect(fieldForCourseErrorCode('INVALID_DISCOUNT')).toBe('discountValue')
    expect(fieldForCourseErrorCode('STALE_VERSION')).toBeNull()
    expect(tabOfField('age')).toBe('info')
    expect(tabOfField('slot.2')).toBe('schedule')
    expect(tabOfField('discountValue')).toBe('schedule')
    expect(firstTabWithErrors({ price: 'x', name: 'y' })).toBe('info')
    expect(firstTabWithErrors({ price: 'x' })).toBe('schedule')
    expect(firstTabWithErrors({})).toBeNull()
  })
})
