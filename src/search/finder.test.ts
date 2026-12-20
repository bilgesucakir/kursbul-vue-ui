import { describe, expect, it } from 'vitest'
import { serializeFilters } from '@/search/filters'
import {
  FINDER_STEPS,
  buildFilters,
  type FinderAnswers,
  hasAnswers,
  lowerFor,
  nextStep,
  parseAgeInput,
  previousStep,
  stepNumber,
  validAge,
  hasAllDays,
  widen,
  widenOptions,
  withBranchToggled,
  withDayToggled,
  withDaysToggled,
  withType,
  withWho,
  WEEKDAYS,
  WEEKEND,
} from '@/search/finder'

describe('finder steps', () => {
  it('goes through the seven steps in order and ends after the last', () => {
    expect(FINDER_STEPS).toEqual(['who', 'age', 'interest', 'place', 'days', 'format', 'budget'])
    expect(nextStep('who')).toBe('age')
    expect(nextStep('place')).toBe('days')
    expect(nextStep('days')).toBe('format')
    expect(nextStep('budget')).toBeUndefined()
    expect(previousStep('age')).toBe('who')
    expect(previousStep('who')).toBeUndefined()
    expect(stepNumber('interest')).toBe(3)
  })
})

describe('the branch question', () => {
  it('lower-cases the type with the rules of the language (İ / ı in Turkish)', () => {
    expect(lowerFor('Spor', 'tr')).toBe('spor')
    expect(lowerFor('Müzik', 'tr')).toBe('müzik')
    expect(lowerFor('İş ve Işık', 'tr')).toBe('iş ve ışık')
    expect(lowerFor('Sports', 'en')).toBe('sports')
  })

  it('reads "Hangi spor branşı?" and "Which sports branch?"', async () => {
    const { tr } = await import('@/i18n/tr')
    const { en } = await import('@/i18n/en')
    expect(tr.finder.interest.branchQuestion(lowerFor('Spor', 'tr'))).toBe('Hangi spor branşı?')
    expect(tr.finder.interest.branchQuestion(lowerFor('Müzik', 'tr'))).toBe('Hangi müzik branşı?')
    expect(en.finder.interest.branchQuestion('sports')).toBe('Which sports branch?')
  })
})

describe('finder age', () => {
  it('accepts 3 to 17 for a child and 18 to 99 for an adult', () => {
    expect(validAge(3, 'CHILD')).toBe(true)
    expect(validAge(17, 'CHILD')).toBe(true)
    expect(validAge(18, 'CHILD')).toBe(false)
    expect(validAge(2, 'CHILD')).toBe(false)
    expect(validAge(18, 'SELF')).toBe(true)
    expect(validAge(99, 'SELF')).toBe(true)
    expect(validAge(100, 'SELF')).toBe(false)
    expect(validAge(9.5, 'CHILD')).toBe(false)
  })

  it('accepts 3 to 99 when the first question was skipped', () => {
    expect(validAge(9, undefined)).toBe(true)
    expect(validAge(2, undefined)).toBe(false)
  })

  it('reads the age box strictly', () => {
    expect(parseAgeInput(' 34 ', 'SELF')).toBe(34)
    expect(parseAgeInput('abc', 'SELF')).toBeUndefined()
    expect(parseAgeInput('1e1', 'SELF')).toBeUndefined()
    expect(parseAgeInput('12', 'SELF')).toBeUndefined()
    expect(parseAgeInput('', 'SELF')).toBeUndefined()
  })

  it('drops an age that no longer fits when the person changes', () => {
    expect(withWho({ who: 'CHILD', age: 9 }, 'SELF').age).toBeUndefined()
    expect(withWho({ who: 'SELF', age: 30 }, 'SELF').age).toBe(30)
    expect(withWho({ who: 'CHILD', age: 9 }, undefined).age).toBe(9)
  })
})

describe('finder filters', () => {
  it('builds nothing from no answers', () => {
    expect(buildFilters({})).toEqual({})
    expect(hasAnswers({ who: 'CHILD' })).toBe(false)
  })

  it('maps the answers to the API filters', () => {
    const f = buildFilters({ who: 'CHILD', age: 9, type: 'SPORTS', branchIds: [12, 14], place: { kind: 'area', cityId: 34, districtId: 2 }, format: 'GROUP' })
    expect(serializeFilters(f)).toEqual({ types: 'SPORTS', branchIds: '12,14', lessonFormat: 'GROUP', age: '9', cityId: '34', districtId: '2' })
  })

  it('a type alone is the whole type; a city alone has no district', () => {
    const f = buildFilters({ type: 'MUSIC', place: { kind: 'area', cityId: 6 } })
    expect(serializeFilters(f)).toEqual({ types: 'MUSIC', cityId: '6' })
  })

  it('the position is kept to two decimals and replaces a place', () => {
    const f = buildFilters({ place: { kind: 'point', lat: 41.01234, lng: 28.97891 } })
    expect(serializeFilters(f)).toEqual({ lat: '41.01', lng: '28.98' })
  })

  it('another type forgets the branches', () => {
    expect(withType({ type: 'SPORTS', branchIds: [5, 6] }, 'ART')).toEqual({ type: 'ART' })
    expect(withType({ type: 'SPORTS', branchIds: [5] }, undefined)).toEqual({})
  })

  it('branches switch on and off, and the last one off leaves none', () => {
    const a = withBranchToggled(withBranchToggled({ type: 'SPORTS' }, 9, true), 3, true)
    expect(a.branchIds).toEqual([3, 9])
    expect(withBranchToggled(a, 3, false).branchIds).toEqual([9])
    expect(withBranchToggled({ branchIds: [9] }, 9, false)).toEqual({})
  })

  it('days: toggled in order, shortcuts, and sent as 1 = Monday ... 7 = Sunday', () => {
    const a = withDayToggled(withDayToggled({}, 6, true), 2, true)
    expect(a.days).toEqual([2, 6])
    expect(withDayToggled({ days: [2] }, 2, false)).toEqual({})
    const both = withDaysToggled(withDaysToggled({}, WEEKDAYS), WEEKEND)
    expect(both.days).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(hasAllDays(both, WEEKEND)).toBe(true)
    expect(withDaysToggled(both, WEEKDAYS).days).toEqual([6, 7])
    expect(hasAllDays({ days: [6] }, WEEKEND)).toBe(false)
    expect(withDaysToggled({ days: [6] }, WEEKEND).days).toEqual([6, 7])
    expect(serializeFilters(buildFilters({ days: [6, 7] }))).toEqual({ days: '6,7' })
  })

  it('budget: free, or the most the monthly price may be; the free trial is its own flag', () => {
    expect(serializeFilters(buildFilters({ budget: 'FREE' }))).toEqual({ free: 'true' })
    expect(serializeFilters(buildFilters({ budget: 1000 }))).toEqual({ maxPrice: '1000' })
    expect(serializeFilters(buildFilters({ budget: 500, freeTrial: true }))).toEqual({ maxPrice: '500', freeTrial: 'true' })
    expect(buildFilters({ freeTrial: false })).toEqual({})
    expect(hasAnswers({ budget: 500 })).toBe(true)
    expect(hasAnswers({ freeTrial: true })).toBe(true)
  })

  it('a branch without a type is not sent', () => {
    expect(buildFilters({ branchIds: [5] })).toEqual({})
  })
})

describe('finder widening', () => {
  const all: FinderAnswers = { age: 9, type: 'SPORTS', branchIds: [12], place: { kind: 'point', lat: 1, lng: 2 }, format: 'GROUP' }

  it('offers the narrowest answers first', () => {
    expect(widenOptions(all)).toEqual(['branch', 'format', 'place', 'age'])
    expect(widenOptions({ type: 'ART' })).toEqual([])
  })

  it('removes one answer and keeps the rest', () => {
    expect(widen(all, 'branch').branchIds).toBeUndefined()
    expect(widen(all, 'branch').type).toBe('SPORTS')
    expect(widen(all, 'place').place).toBeUndefined()
    expect(widen(all, 'format').format).toBeUndefined()
    expect(widen(all, 'age').age).toBeUndefined()
  })

  it('also offers the days, the budget and the free trial, and removes them', () => {
    const more = { ...all, days: [6], budget: 500, freeTrial: true }
    expect(widenOptions(more)).toEqual(['branch', 'days', 'budget', 'trial', 'format', 'place', 'age'])
    expect(widen(more, 'days').days).toBeUndefined()
    expect(widen(more, 'budget').budget).toBeUndefined()
    expect(widen(more, 'trial').freeTrial).toBeUndefined()
    expect(widen(more, 'trial').budget).toBe(500)
  })
})
