/**
 * Branch interests (doc 17): small pure helpers for the "İlgi alanları" page.
 * The page keeps the chosen ids; these functions decide the limit, whether anything changed and what a search matches.
 */

/** The most branches one account can follow (the API refuses more with 400 VALIDATION_FAILED). */
export const MAX_INTERESTS = 20

interface Named {
  nameTr: string
  nameEn: string
}

export type InterestLang = 'tr' | 'en'

/** The name in the active language. */
export function branchName(b: Named, lang: InterestLang): string {
  return lang === 'en' ? b.nameEn : b.nameTr
}

/**
 * Ticks or unticks one branch. Unticking always works; ticking past the limit changes nothing and says so (`blocked`).
 * Never changes the list it is given.
 */
export function toggleInterest(selected: readonly number[], id: number, on: boolean, max = MAX_INTERESTS): { ids: number[]; blocked: boolean } {
  const has = selected.includes(id)
  if (!on) return { ids: has ? selected.filter((x) => x !== id) : [...selected], blocked: false }
  if (has) return { ids: [...selected], blocked: false }
  if (selected.length >= max) return { ids: [...selected], blocked: true }
  return { ids: [...selected, id], blocked: false }
}

/** True when both lists hold the same ids, whatever the order (the API keeps a set). */
export function sameSelection(a: readonly number[], b: readonly number[]): boolean {
  const x = new Set(a)
  const y = new Set(b)
  if (x.size !== y.size) return false
  for (const id of x) if (!y.has(id)) return false
  return true
}

/** The branches in the alphabet of the language (Turkish letters in their own places). Does not change the list given. */
export function sortByName<T extends Named>(list: readonly T[], lang: InterestLang): T[] {
  return [...list].sort((p, q) => branchName(p, lang).localeCompare(branchName(q, lang), lang))
}

/**
 * The branches whose name contains the search. Lower-casing follows the language, so "I" finds "ı" in Turkish
 * and "İ" finds "i". An empty search keeps everything.
 */
export function filterByName<T extends Named>(list: readonly T[], query: string, lang: InterestLang): T[] {
  const q = query.trim().toLocaleLowerCase(lang)
  if (!q) return [...list]
  return list.filter((b) => branchName(b, lang).toLocaleLowerCase(lang).includes(q))
}
