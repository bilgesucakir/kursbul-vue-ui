import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseClusterResult, CourseMapResult, MapCluster, MapCourse } from '@/api/types'
import { setLang, t } from '@/i18n'
import { en } from '@/i18n/en'
import { tr } from '@/i18n/tr'
import SearchMap from './SearchMap.vue'

vi.mock('@/api/search', () => ({ searchApi: { map: vi.fn(), clusters: vi.fn() } }))
vi.mock('@/api/reference', () => ({ referenceApi: { districts: vi.fn(async () => []) } }))

setLang('tr')

/** Stands in for the MapLibre map, which needs a real browser. It only reports the visible area when told to. */
const PinMapStub = defineComponent({
  name: 'PinMap',
  props: ['view', 'pins', 'clusters', 'fit'],
  emits: ['bounds', 'pick', 'failed'],
  template: '<div data-test="pinmap" />',
})

const course = (id: string, over: Partial<MapCourse> = {}): MapCourse => ({
  id, name: `Kurs ${id}`, providerName: 'Demo Kulüp', type: 'ART', branch: null, customBranchName: null, free: false, monthlyPrice: 900, thumbnailUrl: null, ...over,
})

const result = (over: Partial<CourseMapResult> = {}): CourseMapResult => ({
  pins: [{ lat: 41, lng: 29, courseCount: 2, courses: [course('a'), course('b', { free: true, monthlyPrice: null })] }],
  pinCount: 1, courseCount: 2, truncated: false, ...over,
})

const cluster = (over: Partial<MapCluster> = {}): MapCluster => ({
  lat: 41, lng: 29, courseCount: 12, venueCount: 4, minLat: 40.5, minLng: 28.5, maxLat: 41.5, maxLng: 29.5, ...over,
})

const clusterResult = (over: Partial<CourseClusterResult> = {}): CourseClusterResult => ({
  clusters: [cluster(), cluster({ lat: 39, lng: 32, courseCount: 3, venueCount: 2, minLat: 38.9, minLng: 31.9, maxLat: 39.2, maxLng: 32.3 })],
  clusterCount: 2, courseCount: 15, venueCount: 6, truncated: false, ...over,
})

const wide = { minLat: 35, minLng: 26, maxLat: 42, maxLng: 45 }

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
  vi.mocked(searchApi.clusters).mockResolvedValue(clusterResult())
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
    const { w } = await mountMap({ filters: { cityId: 34 } })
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
    const { w } = await mountMap({ filters: { cityId: 34 } })
    await showArea(w)
    expect(w.get('[data-test="map-truncated"]').text()).toBe(t.search.mapTruncated)
  })

  it('a view wider than the map endpoint takes asks for the clusters with the box and the rounded zoom, and draws no pins', async () => {
    const { w } = await mountMap({ filters: { cityId: 34, types: ['ART'] } })
    w.getComponent({ name: 'PinMap' }).vm.$emit('bounds', wide, 5.4)
    await flushPromises()
    expect(searchApi.map).not.toHaveBeenCalled()
    expect(searchApi.clusters).toHaveBeenCalledTimes(1)
    const [filters, bounds, zoom] = vi.mocked(searchApi.clusters).mock.calls[0]!
    expect(filters).toMatchObject({ types: ['ART'] })
    expect(bounds).toEqual(wide)
    expect(zoom).toBe(5)
    const map = w.getComponent({ name: 'PinMap' })
    expect(map.props('clusters')).toHaveLength(2)
    expect(map.props('pins')).toEqual([])
    expect(w.get('[data-test="map-status"]').text()).toBe(t.search.mapCounts(15, 6))
    expect(w.find('[data-test="pinned-course"]').exists()).toBe(false)
  })

  it('a small view after a wide one asks for pins again and drops the bubbles', async () => {
    const { w } = await mountMap({ filters: { cityId: 34 } })
    await showArea(w, wide)
    await showArea(w, small)
    expect(searchApi.map).toHaveBeenCalledTimes(1)
    expect(w.getComponent({ name: 'PinMap' }).props('clusters')).toEqual([])
    expect(w.getComponent({ name: 'PinMap' }).props('pins')).toHaveLength(1)
  })

  it('a pressed bubble fits the map to its box, or flies to its point when the box is a point', async () => {
    const { w } = await mountMap({ filters: { cityId: 34 } })
    await showArea(w, wide)
    const map = w.getComponent({ name: 'PinMap' })
    map.vm.$emit('pick', cluster())
    await flushPromises()
    expect(map.props('fit')).toMatchObject({ bounds: { minLat: 40.5, minLng: 28.5, maxLat: 41.5, maxLng: 29.5 } })
    map.vm.$emit('pick', cluster({ lat: 38, lng: 30, minLat: 38, maxLat: 38, minLng: 30, maxLng: 30 }))
    await flushPromises()
    expect(map.props('fit')).toMatchObject({ point: { lat: 38, lng: 30 }, zoom: 13 })
  })

  it('opening with no place asks for everywhere at zoom 5, fits to the union of the clusters and does not also ask for pins', async () => {
    const { w } = await mountMap({ filters: { types: ['ART'] } })
    await showArea(w, wide)
    expect(searchApi.clusters).toHaveBeenCalledTimes(1)
    const [, bounds, zoom] = vi.mocked(searchApi.clusters).mock.calls[0]!
    expect(bounds).toBeNull()
    expect(zoom).toBe(5)
    expect(searchApi.map).not.toHaveBeenCalled()
    expect(w.getComponent({ name: 'PinMap' }).props('fit')).toMatchObject({ bounds: { minLat: 38.9, minLng: 28.5, maxLat: 41.5, maxLng: 32.3 } })
  })

  it('opening with no courses anywhere keeps the Turkey view and says so', async () => {
    vi.mocked(searchApi.clusters).mockResolvedValue(clusterResult({ clusters: [], clusterCount: 0, courseCount: 0, venueCount: 0 }))
    const { w } = await mountMap({ filters: {} })
    await showArea(w, wide)
    expect(w.getComponent({ name: 'PinMap' }).props('fit')).toBeNull()
    expect(w.get('[data-test="map-status"]').text()).toBe(t.search.mapNone)
  })

  it('opening with a place chosen asks for pins, not for everywhere', async () => {
    const { w } = await mountMap({ filters: { cityId: 34 } })
    await showArea(w)
    expect(searchApi.clusters).not.toHaveBeenCalled()
    expect(searchApi.map).toHaveBeenCalledTimes(1)
  })

  it('with a place chosen, fits the map to the pins when they sit in a small part of the view', async () => {
    vi.mocked(searchApi.map).mockResolvedValue(result({
      pins: [{ lat: 40.95, lng: 29.0, courseCount: 1, courses: [course('a')] }, { lat: 40.96, lng: 29.02, courseCount: 1, courses: [course('b')] }],
      pinCount: 2, courseCount: 2,
    }))
    const { w } = await mountMap({ filters: { cityId: 34 } })
    await showArea(w)
    expect(w.getComponent({ name: 'PinMap' }).props('fit')).toMatchObject({ bounds: { minLat: 40.95, maxLat: 40.96, minLng: 29.0, maxLng: 29.02 } })
  })

  it('says how long to wait after too many requests', async () => {
    vi.mocked(searchApi.map).mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS', 'x', 20))
    const { w } = await mountMap({ filters: { cityId: 34 } })
    await showArea(w)
    expect(w.text()).toContain(t.search.rateLimited('20 saniye'))
  })

  it('asks again when the filters change, not when only the sort or place does', async () => {
    const { w } = await mountMap({ filters: { types: ['ART'], cityId: 34 } })
    await showArea(w)
    await w.setProps({ filters: { types: ['ART'], cityId: 34, sort: 'PRICE' } })
    await flushPromises()
    expect(searchApi.map).toHaveBeenCalledTimes(1)
    await w.setProps({ filters: { types: ['ART', 'MUSIC'], cityId: 34 } })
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
