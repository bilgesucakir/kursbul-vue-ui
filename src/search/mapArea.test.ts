import { describe, expect, it } from 'vitest'
import type { MapPin } from '@/api/types'
import { LIST_UNDER_MAP, TURKEY_VIEW, boundsKey, boundsTooLarge, boundsValid, centreOf, mapParams, pinnedCourses, roundBounds, startView, zoomForRadius } from './mapArea'

const box = { minLat: 40.9, minLng: 28.9, maxLat: 41.1, maxLng: 29.2 }

describe('map area maths', () => {
  it('rounds a box outwards to three decimals, so it never shrinks', () => {
    const r = roundBounds({ minLat: 40.90041, minLng: 28.90049, maxLat: 41.10001, maxLng: 29.19999 })
    expect(r).toEqual({ minLat: 40.9, minLng: 28.9, maxLat: 41.101, maxLng: 29.2 })
  })

  it('keeps the box inside the world (a map zoomed far out reports more than the globe)', () => {
    expect(roundBounds({ minLat: -95, minLng: -200, maxLat: 95, maxLng: 200 })).toEqual({ minLat: -90, minLng: -180, maxLat: 90, maxLng: 180 })
  })

  it('knows the size limit of the API: 1.5 degrees high, 2.0 wide (with a little room)', () => {
    expect(boundsTooLarge(box)).toBe(false)
    expect(boundsTooLarge({ ...box, maxLat: 42.5 })).toBe(true)
    expect(boundsTooLarge({ ...box, maxLng: 31.0 })).toBe(true)
    expect(boundsTooLarge({ minLat: 40, minLng: 28, maxLat: 41.5, maxLng: 30 })).toBe(true) // exactly the API limit: too close to risk after rounding
  })

  it('refuses a box with min at or above max or a value that is not a number', () => {
    expect(boundsValid(box)).toBe(true)
    expect(boundsValid({ ...box, minLat: 41.1 })).toBe(false)
    expect(boundsValid({ ...box, maxLng: Number.NaN })).toBe(false)
  })

  it('makes the same key for the same view, so a repeated view is not asked twice', () => {
    expect(boundsKey(box)).toBe(boundsKey({ ...box }))
  })

  it('makes the request of the map: the filters without place and sort, and the four box values', () => {
    const p = mapParams({ types: ['SPORTS'], cityId: 34, sort: 'PRICE', discounted: true }, box)
    expect(Object.fromEntries(p)).toEqual({ types: 'SPORTS', discounted: 'true', minLat: '40.9', minLng: '28.9', maxLat: '41.1', maxLng: '29.2' })
  })

  it('zooms closer for a smaller distance', () => {
    expect(zoomForRadius(1)).toBeGreaterThan(zoomForRadius(10))
    expect(zoomForRadius(10)).toBeGreaterThan(zoomForRadius(50))
    expect(zoomForRadius(0.1)).toBeLessThanOrEqual(15)
  })

  it('starts at the point, else the chosen district, else all of Turkey', () => {
    expect(startView({ lat: 41.02, lng: 28.98, radiusKm: 5 }, null)).toMatchObject({ lat: 41.02, lng: 28.98 })
    expect(startView({ cityId: 34, districtId: 2 }, { lat: 40.99, lng: 29.03 })).toEqual({ lat: 40.99, lng: 29.03, zoom: 12 })
    expect(startView({ cityId: 34 }, { lat: 41, lng: 29 }).zoom).toBe(10)
    expect(startView({}, null)).toEqual(TURKEY_VIEW)
  })

  it('finds the middle of the districts of a city', () => {
    expect(centreOf([])).toBeNull()
    expect(centreOf([{ lat: 40, lon: 28 }, { lat: 42, lon: 30 }])).toEqual({ lat: 41, lng: 29 })
  })

  it('lists the courses of all pins for the keyboard, and says how many were left out', () => {
    const course = (id: string) => ({ id, name: id, providerName: 'K', type: 'ART' as const, branch: null, customBranchName: null, free: false, monthlyPrice: 100, thumbnailUrl: null })
    const pins: MapPin[] = [
      { lat: 1, lng: 1, courseCount: 2, courses: [course('a'), course('b')] },
      { lat: 2, lng: 2, courseCount: 1, courses: [course('c')] },
    ]
    expect(pinnedCourses(pins).items.map((c) => c.id)).toEqual(['a', 'b', 'c'])
    expect(pinnedCourses(pins).items[2]!.pinIndex).toBe(1)
    const many: MapPin[] = [{ lat: 1, lng: 1, courseCount: 10, courses: Array.from({ length: 10 }, (_, i) => course(`x${i}`)) }]
    const r = pinnedCourses([...many, ...many, ...many, ...many, ...many, ...many, ...many], LIST_UNDER_MAP)
    expect(r.items).toHaveLength(LIST_UNDER_MAP)
    expect(r.more).toBe(10)
  })
})
