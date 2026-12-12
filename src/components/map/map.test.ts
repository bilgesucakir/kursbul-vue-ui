import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { setLang, t } from '@/i18n'
import MapPicker from './MapPicker.vue'
import VenueMap from './VenueMap.vue'
import { loadMapLibre } from './loadMap'
import { MAP_STYLE, mapStyleUrl } from './mapStyle'

vi.mock('./loadMap', () => ({ loadMapLibre: vi.fn() }))
setLang('tr')

beforeEach(() => {
  vi.mocked(loadMapLibre).mockReset()
})

describe('MapPicker when the map code cannot start', () => {
  it('shows no map, the coordinates as plain numbers, and no own attribution line', async () => {
    vi.mocked(loadMapLibre).mockRejectedValue(new Error('no WebGL'))
    const w = mount(MapPicker, { props: { modelValue: { lat: 40.9912, lng: 29.0312 } } })
    await flushPromises()
    expect(w.find('[data-test="map"]').exists()).toBe(false)
    expect(w.find('[data-test="map-fallback"]').text()).toBe(t.provider.locations.mapLoadFailed)
    expect(w.get('[data-test="coords"]').text()).toBe(t.provider.locations.coordinates('40.99120', '29.03120'))
    expect(w.get('[data-test="coords"]').text()).toBe('40.99120, 29.03120')
    expect(w.find('[data-test="attribution"]').exists()).toBe(false)
  })

  it('says there is no pin yet, and the pin can be removed', async () => {
    vi.mocked(loadMapLibre).mockRejectedValue(new Error('no WebGL'))
    const empty = mount(MapPicker, { props: { modelValue: null } })
    await flushPromises()
    expect(empty.get('[data-test="coords"]').text()).toBe(t.provider.locations.noPinYet)
    const w = mount(MapPicker, { props: { modelValue: { lat: 41, lng: 29 } } })
    await flushPromises()
    await w.find('button').trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual([null])
  })

  it('shows the map container first, without any address or key to set', () => {
    vi.mocked(loadMapLibre).mockReturnValue(new Promise(() => {}))
    const w = mount(MapPicker, { props: { modelValue: null } })
    expect(w.find('[data-test="map"]').exists()).toBe(true)
  })
})

describe('VenueMap', () => {
  it('shows the block when there are points, and nothing when the map code cannot start', async () => {
    vi.mocked(loadMapLibre).mockRejectedValue(new Error('no WebGL'))
    const w = mount(VenueMap, { props: { points: [{ lat: 41, lng: 29 }], title: 'Harita' } })
    expect(w.find('[data-test="venue-map"]').exists()).toBe(true)
    await flushPromises()
    expect(w.find('[data-test="venue-map"]').exists()).toBe(false)
    expect(mount(VenueMap, { props: { points: [], title: 'Harita' } }).find('[data-test="venue-map"]').exists()).toBe(false)
  })
})

describe('basemap style address', () => {
  it('uses the OpenFreeMap positron style for every map (dark mode darkens it with CSS)', () => {
    expect(mapStyleUrl()).toBe(MAP_STYLE)
    expect(MAP_STYLE).toBe('https://tiles.openfreemap.org/styles/positron')
  })
})

describe('MapPicker stopsAround', () => {
  it('answers "no-pin" without a pin and "map" when the map is not there', async () => {
    vi.mocked(loadMapLibre).mockRejectedValue(new Error('no WebGL'))
    const empty = mount(MapPicker, { props: { modelValue: null } })
    await flushPromises()
    expect(await (empty.vm as unknown as { stopsAround: () => Promise<unknown> }).stopsAround()).toEqual({ ok: false, reason: 'no-pin' })
    const pinned = mount(MapPicker, { props: { modelValue: { lat: 41, lng: 29 } } })
    await flushPromises()
    expect(await (pinned.vm as unknown as { stopsAround: () => Promise<unknown> }).stopsAround()).toEqual({ ok: false, reason: 'map' })
  })
})
