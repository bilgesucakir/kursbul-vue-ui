/**
 * Reference lists (doc 14): public, no token. They only change with a deploy, so each list is kept in memory
 * after the first read (a failed read is not kept).
 */
import { api } from './client'
import type { City, District, Neighborhood } from './types'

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
  cities: () => cached('cities', () => api<City[]>('/api/v1/reference/cities', { auth: false })),
  districts: (cityId: number) =>
    cached(`d${cityId}`, () => api<District[]>(`/api/v1/reference/cities/${cityId}/districts`, { auth: false })),
  neighborhoods: (districtId: number) =>
    cached(`n${districtId}`, () => api<Neighborhood[]>(`/api/v1/reference/districts/${districtId}/neighborhoods`, { auth: false })),
}

/** For tests. */
export function clearReferenceCache(): void {
  cache.clear()
}
