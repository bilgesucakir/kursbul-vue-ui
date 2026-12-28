/**
 * Search, filters and order of Kurslarım and Başvurularım. The API has none for these two lists and an account has few rows, so the pages read every
 * row and do it here (the same rules as the apps: Android `OwnLists.kt`, iOS `OwnListRules`). Pure functions.
 */
import type { CourseType } from '@/api/types'

export const OWN_SORTS = ['NEWEST', 'OLDEST', 'NAME_ASC', 'NAME_DESC'] as const
export type OwnSort = (typeof OWN_SORTS)[number]

/** What the tools look at in a row. */
export interface OwnRow {
  type: CourseType | null
  course: string
  provider: string
  student: string
}

export interface OwnQuery {
  text: string
  type: string
  student: string
  provider: string
  sort: OwnSort
}

export const emptyOwnQuery = (sort: OwnSort = 'NEWEST'): OwnQuery => ({ text: '', type: '', student: '', provider: '', sort })
export const ownNarrowed = (q: OwnQuery): boolean => !!(q.text || q.type || q.student || q.provider)

/** "yuzme" finds "Yüzme" and "isik" finds "Işık". */
export const fold = (s: string): string => s.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{Mn}+/gu, '').replace(/ı/g, 'i')

const byName = new Intl.Collator('tr-TR').compare

/** The rows that fit, in the chosen order; `items` comes newest first. */
export function applyOwn<T>(items: T[], q: OwnQuery, row: (item: T) => OwnRow): T[] {
  const words = fold(q.text).split(/\s+/).filter(Boolean)
  const found = items.filter((item) => {
    const r = row(item)
    const line = fold(`${r.course} ${r.provider} ${r.student}`)
    return words.every((w) => line.includes(w)) && (!q.type || r.type === q.type) && (!q.student || r.student === q.student) && (!q.provider || r.provider === q.provider)
  })
  if (q.sort === 'OLDEST') return found.reverse()
  if (q.sort === 'NAME_ASC') return found.sort((a, b) => byName(row(a).course, row(b).course))
  if (q.sort === 'NAME_DESC') return found.sort((a, b) => byName(row(b).course, row(a).course))
  return found
}

export interface OwnChoices {
  types: CourseType[]
  students: string[]
  providers: string[]
}

const TYPES: CourseType[] = ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION']

/** What the filters offer: only what is in the list, and a filter only when there are two or more to choose from. */
export function ownChoices(rows: OwnRow[]): OwnChoices {
  const choice = <T>(all: T[]): T[] => (all.length > 1 ? all : [])
  const names = (of: (r: OwnRow) => string): string[] => [...new Set(rows.map(of).filter((n) => n.trim() !== ''))].sort(byName)
  return { types: choice(TYPES.filter((x) => rows.some((r) => r.type === x))), students: choice(names((r) => r.student)), providers: choice(names((r) => r.provider)) }
}
