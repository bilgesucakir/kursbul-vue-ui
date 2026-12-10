import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { accountApi } from './auth'
import { searchApi } from './search'

// Never a real server: only the wrapper's own functions are replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))

const mockApi = vi.mocked(api)

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
})

describe('public search endpoints (doc 18)', () => {
  it('searches without a token, with the filters in the address of the request and a 0-based page', async () => {
    await searchApi.courses({ types: ['SPORTS'], age: 9, cityId: 34, districtId: 2 }, 2)
    const [path, opts] = mockApi.mock.calls[0]!
    const url = new URL(String(path), 'https://x.test')
    expect(url.pathname).toBe('/api/v1/courses/search')
    expect(Object.fromEntries(url.searchParams)).toEqual({ types: 'SPORTS', age: '9', cityId: '34', districtId: '2', includeOnline: 'true', page: '1', size: '20' })
    expect(opts).toEqual({ auth: false })
  })

  it('sends the sort values, and several in person / online modes and lesson formats as comma lists', async () => {
    await searchApi.courses({ sort: 'NAME_DESC', deliveryModes: ['IN_PERSON', 'ONLINE'], lessonFormat: ['GROUP', 'ONE_TO_ONE'] }, 1)
    const url = new URL(String(mockApi.mock.calls[0]![0]), 'https://x.test')
    expect(Object.fromEntries(url.searchParams)).toEqual({ lessonFormat: 'GROUP,ONE_TO_ONE', deliveryModes: 'IN_PERSON,ONLINE', sort: 'NAME_DESC', page: '0', size: '20' })
  })

  it('asks the map for the filters without place and sort, plus the four box values', async () => {
    await searchApi.map({ types: ['ART'], districtId: 2, cityId: 1, sort: 'PRICE' }, { minLat: 40.9, minLng: 28.9, maxLat: 41.1, maxLng: 29.2 })
    const [path, opts] = mockApi.mock.calls[0]!
    const url = new URL(String(path), 'https://x.test')
    expect(url.pathname).toBe('/api/v1/courses/map')
    expect(Object.fromEntries(url.searchParams)).toEqual({ types: 'ART', minLat: '40.9', minLng: '28.9', maxLat: '41.1', maxLng: '29.2' })
    expect(opts).toEqual({ auth: false })
  })

  it('asks the clusters for the same filters, the zoom, and the box only when there is one', async () => {
    await searchApi.clusters({ types: ['ART'], districtId: 2, sort: 'PRICE' }, { minLat: 35, minLng: 26, maxLat: 42, maxLng: 45 }, 5)
    const url = new URL(String(mockApi.mock.calls[0]![0]), 'https://x.test')
    expect(url.pathname).toBe('/api/v1/courses/map/clusters')
    expect(Object.fromEntries(url.searchParams)).toEqual({ types: 'ART', minLat: '35', minLng: '26', maxLat: '42', maxLng: '45', zoom: '5' })
    expect(mockApi.mock.calls[0]![1]).toEqual({ auth: false })
    await searchApi.clusters({}, null, 5)
    expect(Object.fromEntries(new URL(String(mockApi.mock.calls[1]![0]), 'https://x.test').searchParams)).toEqual({ zoom: '5' })
  })

  it('reads the course and provider pages by id, encoded, without a token', async () => {
    await searchApi.course('a/b')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/courses/a%2Fb/public', { auth: false })
    await searchApi.provider('p1')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/providers/p1/public', { auth: false })
  })

  it('counts a Başvur tap and a contact tap with anonymous POSTs (no body for apply, the kind for contact)', async () => {
    await searchApi.applyStart('c1')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/courses/c1/events/apply-start', { method: 'POST', auth: false })
    await searchApi.contactTap('c1', 'PHONE')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/courses/c1/events/contact-tap', { method: 'POST', body: { kind: 'PHONE' }, auth: false })
  })
})

describe('saved courses endpoints (doc 17), on the account address, never /me', () => {
  const A = 'acc-1'
  const BASE = `/api/v1/accounts/${A}/saved-courses`

  it('reads the ids and the list (1-based page in, 0-based page out)', async () => {
    await accountApi.savedCourseIds(A)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/ids`)
    await accountApi.savedCourses(A, 3)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}?page=2&size=20`)
    await accountApi.savedCourses(A)
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}?page=0&size=20`)
  })

  it('saves with PUT and removes with DELETE', async () => {
    await accountApi.saveCourse(A, 'c1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/c1`, { method: 'PUT' })
    await accountApi.unsaveCourse(A, 'c1')
    expect(mockApi).toHaveBeenLastCalledWith(`${BASE}/c1`, { method: 'DELETE' })
    for (const [path] of mockApi.mock.calls) expect(String(path)).not.toContain('/me')
  })
})
