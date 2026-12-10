import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseMapResult, MapCourse } from '@/api/types'
import { setLang, t } from '@/i18n'
import { en } from '@/i18n/en'
import { tr } from '@/i18n/tr'
import SearchMap from './SearchMap.vue'

vi.mock('@/api/search', () => ({ searchApi: { map: vi.fn() } }))
vi.mock('@/api/reference', () => ({ referenceApi: { districts: vi.fn(async () => []) } }))

setLang('tr')

/** Stands in for the MapLibre map, which needs a real browser. It only reports the visible area when told to. */
const PinMapStub = defineComponent({
  name: 'PinMap',
  props: ['view', 'pins'],
  emits: ['bounds', 'failed'],
  template: '<div data-test="pinmap" />',
})

const course = (id: string, over: Partial<MapCourse> = {}): MapCourse => ({
  id, name: `Kurs ${id}`, providerName: 'Demo Kulüp', type: 'ART', branch: null, customBranchName: null, free: false, monthlyPrice: 900, thumbnailUrl: null, ...over,
})

const result = (over: Partial<CourseMapResult> = {}): CourseMapResult => ({
  pins: [{ lat: 41, lng: 29, courseCount: 2, courses: [course('a'), course('b', { free: true, monthlyPrice: null })] }],
  pinCount: 1, courseCount: 2, truncated: false, ...over,
})

const small = { minLat: 40.9, minLng: 28.9, maxLat: 41.1, maxLng: 29.2 }

async function mountMap(props: Record<string, unknown>) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/courses', component: { template: '<div />' } }, { path: '/courses/:id', component: { template: '<div />' } }] })
  await router.push('/courses?view=map')
  await router.isReady()
  const w = mount(SearchMap, { props: props as never, global: { plugins: [router], stubs: { PinMap: PinMapStub } } })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  setLang('tr')
  vi.mocked(searchApi.map).mockResolvedValue(result())
})

describe('the map view when the map cannot start', () => {
  it('shows no map, a calm note, the link to the list, the attribution and the hidden-venue line; asks the API for nothing', async () => {
    const { w } = await mountMap({ filters: { types: ['ART'] } })
    w.getComponent({ name: 'PinMap' }).vm.$emit('failed')
    await flushPromises()
    expect(w.find('[data-test="pinmap"]').exists()).toBe(false)
    expect(w.get('[data-test="map-fallback"]').text()).toContain(t.search.mapFailed)
    const toList = w.get('[data-test="map-to-list"]')
    expect(toList.attributes('href')).toBe('/courses?types=ART')
    expect(w.get('[data-test="attribution"]').text()).toBe('© OpenStreetMap contributors')
    expect(searchApi.map).not.toHaveBeenCalled()
  })

  it('shows the map by default, with no address or key to set', async () => {
    const { w } = await mountMap({ filters: {} })
    expect(w.find('[data-test="pinmap"]').exists()).toBe(true)
    expect(w.find('[data-test="map-fallback"]').exists()).toBe(false)
  })
})

describe('the map view with a basemap', () => {
  const showArea = async (w: ReturnType<typeof mount>, bounds = small) => {
    w.getComponent({ name: 'PinMap' }).vm.$emit('bounds', bounds)
    await flushPromises()
  }

  it('asks the API for the visible area with the filters, never with the place or the sort', async () => {
    const { w } = await mountMap({ filters: { types: ['ART'], cityId: 34, districtId: 2, sort: 'PRICE' } })
    await showArea(w)
    expect(searchApi.map).toHaveBeenCalledTimes(1)
    const [filters, bounds] = vi.mocked(searchApi.map).mock.calls[0]!
    expect(filters).toMatchObject({ types: ['ART'] })
    expect(bounds).toEqual(small)
  })

  it('lists the pinned courses as links under the map, for the keyboard and screen readers', async () => {
    const { w } = await mountMap({ filters: {} })
    await showArea(w)
    const rows = w.findAll('[data-test="pinned-course"]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.get('a').attributes('href')).toBe('/courses/a')
    expect(rows[0]!.text()).toContain('900 TL / ay')
    expect(rows[1]!.text()).toContain(t.search.free)
    expect(w.get('[data-test="map-status"]').text()).toBe(t.search.mapCounts(2, 1))
  })

  it('says so when the answer was cut', async () => {
    vi.mocked(searchApi.map).mockResolvedValue(result({ truncated: true }))
    const { w } = await mountMap({ filters: {} })
    await showArea(w)
    expect(w.get('[data-test="map-truncated"]').text()).toBe(t.search.mapTruncated)
  })

  it('does not ask for an area the API would refuse (too large) and tells the person what to do', async () => {
    const { w } = await mountMap({ filters: {} })
    await showArea(w, { minLat: 35, minLng: 26, maxLat: 42, maxLng: 45 })
    expect(searchApi.map).not.toHaveBeenCalled()
    expect(w.get('[data-test="map-status"]').text()).toBe(t.search.mapChoosePlace)
  })

  it('with a place chosen, a too large area says to zoom in', async () => {
    const { w } = await mountMap({ filters: { lat: 41, lng: 29 } })
    await showArea(w, { minLat: 35, minLng: 26, maxLat: 42, maxLng: 45 })
    expect(w.get('[data-test="map-status"]').text()).toBe(t.search.mapZoomIn)
  })

  it('says how long to wait after too many requests', async () => {
    vi.mocked(searchApi.map).mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS', 'x', 20))
    const { w } = await mountMap({ filters: {} })
    await showArea(w)
    expect(w.text()).toContain(t.search.rateLimited('20 saniye'))
  })

  it('asks again when the filters change, not when only the sort or place does', async () => {
    const { w } = await mountMap({ filters: { types: ['ART'] } })
    await showArea(w)
    await w.setProps({ filters: { types: ['ART'], sort: 'PRICE' } })
    await flushPromises()
    expect(searchApi.map).toHaveBeenCalledTimes(1)
    await w.setProps({ filters: { types: ['ART', 'MUSIC'] } })
    await flushPromises()
    expect(searchApi.map).toHaveBeenCalledTimes(2)
  })

  it('centres the first view on the chosen district from the reference list', async () => {
    vi.mocked(referenceApi.districts).mockResolvedValue([{ id: 2, slug: 'k', name: 'Kadıköy', centroid: { lat: 40.99, lon: 29.03 } }])
    const { w } = await mountMap({ filters: { cityId: 34, districtId: 2 } })
    expect(w.getComponent({ name: 'PinMap' }).props('view')).toEqual({ lat: 40.99, lng: 29.03, zoom: 12 })
  })

  it('says online courses are not on the map and does not ask', async () => {
    const { w } = await mountMap({ filters: { deliveryModes: ['ONLINE'] } })
    await showArea(w)
    expect(searchApi.map).not.toHaveBeenCalled()
    expect(w.find('[data-test="map-online-note"]').exists()).toBe(true)
  })
})

describe('the words for the new error codes exist in both languages', () => {
  const CODES = [
    'SAVED_COURSES_LIMIT', 'LOCATION_INCOMPLETE', 'SORT_NEEDS_LOCATION', 'SORT_NEEDS_QUERY', 'INVALID_RANGE',
    'AREA_TOO_LARGE', 'AREA_REQUIRED', 'AREA_AMBIGUOUS', 'BOUNDS_INCOMPLETE', 'ONLINE_NOT_ON_MAP',
    'COURSE_NOT_FOUND', 'PROVIDER_NOT_FOUND', 'TOO_MANY_REQUESTS',
  ]
  it.each(CODES)('%s', (code) => {
    expect(tr.errors.byCode[code]).toBeTruthy()
    expect(en.errors.byCode[code]).toBeTruthy()
  })

  it('English never says "Kurum"', () => {
    const texts = JSON.stringify([en.search, en.course, en.providerPage, en.saved].map((o) => Object.values(o).filter((v) => typeof v === 'string')))
    expect(texts).not.toMatch(/Kurum/)
  })
})
