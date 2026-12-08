/**
 * Reference lists (doc 14): public, no token. They only change with a deploy, so each list is kept in memory
 * after the first read (a failed read is not kept).
 */
import { api } from './client'
import type { Branch, BranchCategory, City, CourseType, District, Neighborhood } from './types'

const cache = new Map<string, Promise<unknown>>()

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let hit = cache.get(key) as Promise<T> | undefined
  if (!hit) {
    hit = load().catch((e: unknown) => {
      cache.delete(key)
      throw e
    })
    cache.set(key, hit)
  }
  return hit
}

export const referenceApi = {
  /** The 81 cities in Turkish alphabetical order (the API sends them in plate-code order). */
  cities: () =>
    cached('cities', async () =>
      (await api<City[]>('/api/v1/reference/cities', { auth: false })).sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    ),
  districts: (cityId: number) =>
    cached(`d${cityId}`, () => api<District[]>(`/api/v1/reference/cities/${cityId}/districts`, { auth: false })),
  neighborhoods: (districtId: number) =>
    cached(`n${districtId}`, () => api<Neighborhood[]>(`/api/v1/reference/districts/${districtId}/neighborhoods`, { auth: false })),
  /** The categories of one course type (doc 14), in the API's order. */
  branchCategories: (type: CourseType) =>
    cached(`bc${type}`, () => api<BranchCategory[]>(`/api/v1/reference/branch-categories?type=${type}`, { auth: false })),
  /** The branches of one course type with their sub-branches (doc 14), in Turkish name order. */
  branches: (type: CourseType) =>
    cached(`b${type}`, () => api<Branch[]>(`/api/v1/reference/branches?type=${type}`, { auth: false })),
}

/** For tests. */
export function clearReferenceCache(): void {
  cache.clear()
}
