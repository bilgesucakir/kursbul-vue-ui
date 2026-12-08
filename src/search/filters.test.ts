import { describe, expect, it } from 'vitest'
import {
  activeFilterCount,
  clearPanelFilters,
  effectiveSort,
  availableSorts,
  mapFilterParams,
  parseSearchQuery,
  searchParams,
  serializeFilters,
  serializeSearch,
  toggleIn,
  widerRadius,
  withCity,
  withPoint,
  withTypes,
  withValue,
  withoutPoint,
} from './filters'

const parse = (q: Record<string, string | string[]>) => parseSearchQuery(q)

describe('reading the address', () => {
  it('reads the filters, the view and the page', () => {
    const s = parse({ q: ' voleybol ', types: 'SPORTS,ART', age: '9', days: '2,4', free: 'false', view: 'map', page: '3' })
    expect(s.filters).toEqual({ q: 'voleybol', types: ['SPORTS', 'ART'], age: 9, days: [2, 4], free: false })
    expect(s.view).toBe('map')
    expect(s.page).toBe(3)
  })

  it('takes a list written as repeated keys or comma separated, in one fixed order', () => {
    expect(parse({ types: ['MUSIC', 'SPORTS'] }).filters.types).toEqual(['SPORTS', 'MUSIC'])
    expect(parse({ branchIds: ['7,3', '5'] }).filters.branchIds).toEqual([3, 5, 7])
  })

  it('drops unknown keys and bad values instead of failing', () => {
    const s = parse({ status: 'DRAFT', providerId: 'x', age: 'abc', types: 'NOPE,ART', days: '0,8,3', minPrice: '-5', lessonFormat: 'TRIPLE', page: '-2', view: 'grid' })
    expect(s.filters).toEqual({ types: ['ART'], days: [3] })
    expect(s.page).toBe(1)
    expect(s.view).toBe('list')
  })

  it('refuses numbers outside the limits of the API', () => {
    expect(parse({ age: '121' }).filters.age).toBeUndefined()
    expect(parse({ age: '0' }).filters.age).toBe(0)
    expect(parse({ types: 'EDUCATION', grade: '14' }).filters.grade).toBeUndefined()
    expect(parse({ types: 'EDUCATION', grade: '13' }).filters.grade).toBe(13)
    expect(parse({ lat: '91', lng: '29' }).filters.lat).toBeUndefined()
    expect(parse({ lat: '41', lng: '29', radiusKm: '51' }).filters.radiusKm).toBeUndefined()
  })

  it('cuts the text at 100 characters and ignores a blank one', () => {
    expect(parse({ q: 'a'.repeat(150) }).filters.q).toHaveLength(100)
    expect(parse({ q: '   ' }).filters.q).toBeUndefined()
  })

  it('checks times and dates', () => {
    expect(parse({ startAfter: '18:30', endBefore: '25:00', dateFrom: '2026-02-30', dateTo: '2026-12-31' }).filters).toEqual({ startAfter: '18:30', dateTo: '2026-12-31' })
  })

  it('keeps an address from reaching the API with a combination it would refuse', () => {
    // a point needs both coordinates; a radius needs a point
    expect(parse({ lat: '41', radiusKm: '5' }).filters).toEqual({})
    // a district needs its city
    expect(parse({ districtId: '12' }).filters).toEqual({})
    expect(parse({ cityId: '34', districtId: '12', neighborhoodId: '5' }).filters).toEqual({ cityId: 34, districtId: 12, neighborhoodId: 5 })
    // maximum below minimum
    expect(parse({ minPrice: '500', maxPrice: '100' }).filters).toEqual({ minPrice: 500 })
    expect(parse({ dateFrom: '2026-06-01', dateTo: '2026-01-01' }).filters).toEqual({ dateFrom: '2026-06-01' })
    // sorts that need a point or a text
    expect(parse({ sort: 'DISTANCE' }).filters.sort).toBeUndefined()
    expect(parse({ sort: 'RELEVANCE' }).filters.sort).toBeUndefined()
    expect(parse({ sort: 'RELEVANCE', q: 'piyano' }).filters.sort).toBe('RELEVANCE')
    // online replaces every place condition
    expect(parse({ online: 'true', cityId: '34', lat: '41', lng: '29' }).filters).toEqual({ online: true })
    // free has no price range or discount
    expect(parse({ free: 'true', minPrice: '10', discounted: 'true' }).filters).toEqual({ free: true })
  })

  it('keeps the filters of one course type only with that type (sports: gender, para, tryout; Eğitim: grade)', () => {
    expect(parse({ gender: 'MALE', para: 'true', tryoutRequired: 'false', grade: '5' }).filters).toEqual({})
    expect(parse({ types: 'SPORTS', gender: 'MALE', para: 'true', tryoutRequired: 'false', grade: '5' }).filters).toEqual({
      types: ['SPORTS'], gender: 'MALE', para: true, tryoutRequired: false,
    })
    expect(parse({ types: 'EDUCATION', grade: '5', gender: 'FEMALE' }).filters).toEqual({ types: ['EDUCATION'], grade: 5 })
  })

  it('treats gender ALL, flags set to false and a flag without a value as no filter', () => {
    expect(parse({ types: 'SPORTS', gender: 'ALL' }).filters.gender).toBeUndefined()
    expect(parse({ discounted: 'false', freeTrial: '1' }).filters).toEqual({})
  })

  it('rounds a position to about one kilometre so a shared link carries no exact place', () => {
    expect(parse({ lat: '41.015137', lng: '28.97953' }).filters).toEqual({ lat: 41.02, lng: 28.98 })
  })
})

describe('writing the address', () => {
  it('round trips: what is written is read back the same', () => {
    const state = {
      filters: { q: 'piyano', types: ['MUSIC' as const, 'ART' as const], branchIds: [4, 9], age: 7, days: [1, 3], startAfter: '17:00', free: false as const, discounted: true as const, minPrice: 100.5, cityId: 34, districtId: 12, sort: 'PRICE' as const },
      view: 'map' as const,
      page: 2,
    }
    const written = serializeSearch(state)
    expect(parse(written).filters).toEqual({ ...state.filters, types: ['ART', 'MUSIC'] })
    expect(parse(written).view).toBe('map')
    expect(parse(written).page).toBe(2)
    expect(serializeSearch(parse(written))).toEqual(written)
  })

  it('writes nothing for empty values and no page for the first page or view for the list', () => {
    expect(serializeSearch({ filters: { q: '', types: [], branchIds: [] } as never, view: 'list', page: 1 })).toEqual({})
  })

  it('uses the API parameter names, so the address and the request match', () => {
    expect(serializeFilters({ types: ['SPORTS'], districtId: 3, cityId: 1, lessonFormat: 'GROUP' })).toEqual({ types: 'SPORTS', lessonFormat: 'GROUP', cityId: '1', districtId: '3' })
  })

  it('builds the request of the search with a 0-based page and the size', () => {
    const p = searchParams({ types: ['ART'], age: 9 }, 3)
    expect(p.get('types')).toBe('ART')
    expect(p.get('age')).toBe('9')
    expect(p.get('page')).toBe('2')
    expect(p.get('size')).toBe('20')
  })

  it('leaves place and sort out of the request of the map (its own area replaces them)', () => {
    const q = mapFilterParams({ types: ['SPORTS'], cityId: 34, districtId: 2, lat: 41, lng: 29, radiusKm: 5, sort: 'PRICE', online: true, includeOnline: true, discounted: true })
    expect(q).toEqual({ types: 'SPORTS', discounted: 'true' })
  })
})

describe('changing the filters', () => {
  it('counts the filters of the side panel, not the text, place or sort', () => {
    expect(activeFilterCount({ q: 'x', cityId: 1, districtId: 2, sort: 'PRICE', types: ['ART'], age: 9, days: [1] })).toBe(3)
    expect(activeFilterCount({})).toBe(0)
  })

  it('clears the side panel but keeps the text, the place and the sort', () => {
    expect(clearPanelFilters({ q: 'x', cityId: 1, districtId: 2, sort: 'PRICE', types: ['ART'], age: 9 })).toEqual({ q: 'x', cityId: 1, districtId: 2, sort: 'PRICE' })
  })

  it('a changed course type starts the branch choice again, and drops the filters of a type that is gone', () => {
    const f = withTypes({ types: ['SPORTS'], branchIds: [1, 2], gender: 'MALE', para: true }, ['ART'])
    expect(f).toEqual({ types: ['ART'] })
  })

  it('sets and removes one value', () => {
    expect(withValue({ age: 5 }, 'age', 8)).toEqual({ age: 8 })
    expect(withValue({ age: 5 }, 'age', null)).toEqual({})
    expect(withValue({ days: [1] }, 'days', [])).toEqual({})
  })

  it('toggles a value in a sorted list', () => {
    expect(toggleIn([3, 1], 2, true)).toEqual([1, 2, 3])
    expect(toggleIn([1, 2], 1, false)).toEqual([2])
    expect(toggleIn(undefined, 4, true)).toEqual([4])
  })

  it('one place at a time: a city drops the point, a point drops the city, removing the point drops a distance sort', () => {
    expect(withCity({ lat: 41, lng: 29, radiusKm: 5 }, 34)).toEqual({ cityId: 34 })
    expect(withCity({ cityId: 34, districtId: 2 }, 6)).toEqual({ cityId: 6 })
    expect(withPoint({ cityId: 34, districtId: 2, neighborhoodId: 1 }, 41.0151, 28.9795)).toEqual({ lat: 41.02, lng: 28.98 })
    expect(withoutPoint({ lat: 41, lng: 29, radiusKm: 5, sort: 'DISTANCE', q: 'a' })).toEqual({ q: 'a' })
  })

  it('knows the sort in use and the sorts that can be chosen', () => {
    expect(effectiveSort({})).toBe('NEWEST')
    expect(effectiveSort({ lat: 41, lng: 29 })).toBe('DISTANCE')
    expect(effectiveSort({ lat: 41, lng: 29, sort: 'PRICE' })).toBe('PRICE')
    expect(availableSorts({})).toEqual(['PRICE', 'NEWEST'])
    expect(availableSorts({ lat: 41, lng: 29, q: 'a' })).toEqual(['DISTANCE', 'PRICE', 'NEWEST', 'RELEVANCE'])
  })

  it('offers the next distance step, none at the widest', () => {
    expect(widerRadius({})).toBeNull()
    expect(widerRadius({ lat: 41, lng: 29 })).toBe(20) // the default is 10 km
    expect(widerRadius({ lat: 41, lng: 29, radiusKm: 2 })).toBe(5)
    expect(widerRadius({ lat: 41, lng: 29, radiusKm: 50 })).toBeNull()
  })
})
