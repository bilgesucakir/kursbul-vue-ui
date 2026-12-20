/**
 * "Kurs bulmama yardım et" (docs/tabs/course-finder.md): the step logic of the guided course finder and the search filters
 * its answers make. No Vue here, so it can be tested alone. Only filters the search API has are used (doc 18):
 * `age`, `types`, `branchIds`, `cityId`, `districtId`, `lat` / `lng`, `days`, `lessonFormat`, `free`, `maxPrice` (the monthly price), `freeTrial`. Every answer is optional ("Fark etmez").
 */
import type { CourseType, LessonFormat } from '@/api/types'
import { toggleIn, withCity, withDistrict, withLessonFormat, withPoint, withTypesAndBranches, withValue } from '@/search/filters'
import type { SearchFilters } from '@/search/filters'

export type FinderStep = 'who' | 'age' | 'interest' | 'place' | 'days' | 'format' | 'budget'
export const FINDER_STEPS: readonly FinderStep[] = ['who', 'age', 'interest', 'place', 'days', 'format', 'budget']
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
  /** Several branches of the type can be picked. */
  branchIds?: number[]
  place?: FinderPlace
  /** Weekdays, 1 = Monday ... 7 = Sunday (the `days` filter). */
  days?: number[]
  format?: LessonFormat
  /** 'FREE' = free courses only; a number = the most the monthly price may be (TL). */
  budget?: 'FREE' | number
  freeTrial?: boolean
}

/** The monthly budgets offered, in TL. */
export const BUDGET_STEPS: readonly number[] = [500, 1000, 2000]
export const WEEKDAYS: readonly number[] = [1, 2, 3, 4, 5]
export const WEEKEND: readonly number[] = [6, 7]
export const ALL_DAYS: readonly number[] = [1, 2, 3, 4, 5, 6, 7]

/** One weekday on or off, kept in order. */
export function withDayToggled(a: FinderAnswers, day: number, on: boolean): FinderAnswers {
  const days = toggleIn(a.days, day, on)
  const next: FinderAnswers = { ...a }
  if (days.length === 0) delete next.days
  else next.days = days
  return next
}

/** Are all of these days chosen? (a shortcut like "Hafta içi" shows as chosen then) */
export function hasAllDays(a: FinderAnswers, days: readonly number[]): boolean {
  return days.every((d) => (a.days ?? []).includes(d))
}

/** "Hafta içi" / "Hafta sonu": switches its days on, or off when all of them are already on. Both shortcuts can be on (every day). */
export function withDaysToggled(a: FinderAnswers, days: readonly number[]): FinderAnswers {
  const on = !hasAllDays(a, days)
  return days.reduce<FinderAnswers>((acc, d) => withDayToggled(acc, d, on), a)
}

/** One branch on or off. */
export function withBranchToggled(a: FinderAnswers, id: number, on: boolean): FinderAnswers {
  const ids = toggleIn(a.branchIds, id, on)
  const next: FinderAnswers = { ...a }
  if (ids.length === 0) delete next.branchIds
  else next.branchIds = ids
  return next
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
  delete next.branchIds
  if (type === undefined) delete next.type
  else next.type = type
  return next
}

/** The search filters of the answers. The place helpers of the search page do the dropping rules (a district needs its city, one place at a time). */
export function buildFilters(a: FinderAnswers): SearchFilters {
  let f: SearchFilters = {}
  if (a.age !== undefined) f = withValue(f, 'age', a.age)
  if (a.type !== undefined) f = withTypesAndBranches(f, [a.type], a.branchIds ?? [])
  if (a.place?.kind === 'area') {
    f = withCity(f, a.place.cityId)
    if (a.place.districtId !== undefined) f = withDistrict(f, a.place.districtId)
  } else if (a.place?.kind === 'point') {
    f = withPoint(f, a.place.lat, a.place.lng)
  }
  if (a.days !== undefined && a.days.length > 0) f = withValue(f, 'days', a.days)
  if (a.format !== undefined) f = withLessonFormat(f, a.format, true)
  if (a.budget === 'FREE') f = withValue(f, 'free', true)
  else if (a.budget !== undefined) f = withValue(f, 'maxPrice', a.budget)
  if (a.freeTrial) f = withValue(f, 'freeTrial', true)
  return f
}

/** What can be left out to widen the search, narrowest answer first: the branches, the days, the budget, the free trial, the format, the place, the age. */
export type Widen = 'branch' | 'days' | 'budget' | 'trial' | 'format' | 'place' | 'age'
export function widenOptions(a: FinderAnswers): Widen[] {
  const out: Widen[] = []
  if (a.branchIds !== undefined && a.branchIds.length > 0) out.push('branch')
  if (a.days !== undefined && a.days.length > 0) out.push('days')
  if (a.budget !== undefined) out.push('budget')
  if (a.freeTrial) out.push('trial')
  if (a.format !== undefined) out.push('format')
  if (a.place !== undefined) out.push('place')
  if (a.age !== undefined) out.push('age')
  return out
}

export function widen(a: FinderAnswers, what: Widen): FinderAnswers {
  const next: FinderAnswers = { ...a }
  if (what === 'branch') delete next.branchIds
  else if (what === 'days') delete next.days
  else if (what === 'budget') delete next.budget
  else if (what === 'trial') delete next.freeTrial
  else if (what === 'format') delete next.format
  else if (what === 'place') delete next.place
  else delete next.age
  return next
}

/** Has the person answered anything at all? (Everything skipped: the results are simply the newest courses.) */
export function hasAnswers(a: FinderAnswers): boolean {
  return a.age !== undefined || a.type !== undefined || a.place !== undefined || a.format !== undefined || (a.days?.length ?? 0) > 0 || a.budget !== undefined || a.freeTrial === true
}
