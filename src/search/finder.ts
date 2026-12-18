/**
 * "Kurs bulmama yardım et" (docs/tabs/course-finder.md): the step logic of the guided course finder and the search filters
 * its answers make. No Vue here, so it can be tested alone. Only filters the search API has are used (doc 18):
 * `age`, `types`, `branchIds`, `cityId`, `districtId`, `lat` / `lng`, `lessonFormat`. Every answer is optional ("Fark etmez").
 */
import type { CourseType, LessonFormat } from '@/api/types'
import { withCity, withDistrict, withLessonFormat, withPoint, withTypesAndBranches, withValue } from '@/search/filters'
import type { SearchFilters } from '@/search/filters'

export type FinderStep = 'who' | 'age' | 'interest' | 'place' | 'format'
export const FINDER_STEPS: readonly FinderStep[] = ['who', 'age', 'interest', 'place', 'format']
/** A word in lower case inside a sentence. Turkish has its own rules (İ → i, I → ı), so the language decides the locale: "Spor" → "spor", "İş" → "iş". */
export function lowerFor(text: string, language: 'tr' | 'en'): string {
  return text.toLocaleLowerCase(language === 'tr' ? 'tr-TR' : 'en-US')
}

/** How many matches the dialog lists; "Tüm sonuçları gör" has the rest. */
export const FINDER_RESULTS = 5

export type FinderWho = 'SELF' | 'CHILD'
/** A place: a city (with an optional district) or the browser's position. */
export type FinderPlace = { kind: 'area'; cityId: number; districtId?: number } | { kind: 'point'; lat: number; lng: number }

export interface FinderAnswers {
  who?: FinderWho
  age?: number
  type?: CourseType
  branchId?: number
  place?: FinderPlace
  format?: LessonFormat
}

/** The ages offered as taps for a child (the API takes 0 to 120). */
export const CHILD_AGES: readonly number[] = Array.from({ length: 15 }, (_, i) => i + 3)
export const ADULT_MIN_AGE = 18
export const ADULT_MAX_AGE = 99

/** Is this a usable age for this person? A child is 3 to 17, an adult 18 to 99. */
export function validAge(value: number, who: FinderWho | undefined): boolean {
  if (!Number.isInteger(value)) return false
  if (who === 'CHILD') return value >= CHILD_AGES[0]! && value <= CHILD_AGES[CHILD_AGES.length - 1]!
  // Skipped "who": any age from the child range up to the adult range is fine
  if (who === undefined) return value >= CHILD_AGES[0]! && value <= ADULT_MAX_AGE
  return value >= ADULT_MIN_AGE && value <= ADULT_MAX_AGE
}

/** Reads the age box: whole numbers only; anything else is no answer. */
export function parseAgeInput(text: string, who: FinderWho | undefined): number | undefined {
  const v = text.trim()
  if (!/^\d{1,3}$/.test(v)) return undefined
  const n = Number(v)
  return validAge(n, who) ? n : undefined
}

/** The step after this one (undefined after the last: the results). */
export function nextStep(step: FinderStep): FinderStep | undefined {
  return FINDER_STEPS[FINDER_STEPS.indexOf(step) + 1]
}

/** The step before this one (undefined on the first). */
export function previousStep(step: FinderStep): FinderStep | undefined {
  return FINDER_STEPS[FINDER_STEPS.indexOf(step) - 1]
}

/** "2 / 5": the 1-based position of a step. */
export function stepNumber(step: FinderStep): number {
  return FINDER_STEPS.indexOf(step) + 1
}

/** Picking another kind of person drops an age that no longer fits. */
export function withWho(a: FinderAnswers, who: FinderWho | undefined): FinderAnswers {
  const next: FinderAnswers = { ...a }
  if (who === undefined) delete next.who
  else next.who = who
  if (next.age !== undefined && !validAge(next.age, next.who)) delete next.age
  return next
}

/** Another course type makes the branch of the old one meaningless. */
export function withType(a: FinderAnswers, type: CourseType | undefined): FinderAnswers {
  const next: FinderAnswers = { ...a }
  delete next.branchId
  if (type === undefined) delete next.type
  else next.type = type
  return next
}

/** The search filters of the answers. The place helpers of the search page do the dropping rules (a district needs its city, one place at a time). */
export function buildFilters(a: FinderAnswers): SearchFilters {
  let f: SearchFilters = {}
  if (a.age !== undefined) f = withValue(f, 'age', a.age)
  if (a.type !== undefined) f = withTypesAndBranches(f, [a.type], a.branchId !== undefined ? [a.branchId] : [])
  if (a.place?.kind === 'area') {
    f = withCity(f, a.place.cityId)
    if (a.place.districtId !== undefined) f = withDistrict(f, a.place.districtId)
  } else if (a.place?.kind === 'point') {
    f = withPoint(f, a.place.lat, a.place.lng)
  }
  if (a.format !== undefined) f = withLessonFormat(f, a.format, true)
  return f
}

/** What can be left out to widen the search, narrowest answer first: the branch, the format, the place, the age. */
export type Widen = 'branch' | 'format' | 'place' | 'age'
export function widenOptions(a: FinderAnswers): Widen[] {
  const out: Widen[] = []
  if (a.branchId !== undefined) out.push('branch')
  if (a.format !== undefined) out.push('format')
  if (a.place !== undefined) out.push('place')
  if (a.age !== undefined) out.push('age')
  return out
}

export function widen(a: FinderAnswers, what: Widen): FinderAnswers {
  const next: FinderAnswers = { ...a }
  if (what === 'branch') delete next.branchId
  else if (what === 'format') delete next.format
  else if (what === 'place') delete next.place
  else delete next.age
  return next
}

/** Has the person answered anything at all? (Everything skipped: the results are simply the newest courses.) */
export function hasAnswers(a: FinderAnswers): boolean {
  return a.age !== undefined || a.type !== undefined || a.place !== undefined || a.format !== undefined
}
