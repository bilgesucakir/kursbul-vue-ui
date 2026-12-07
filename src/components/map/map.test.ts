import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setLang, t } from '@/i18n'
import { buildStyle, readMapColors } from './basemapStyle'
import MapPicker from './MapPicker.vue'
import { loadMapLibre } from './loadMap'

vi.mock('./loadMap', () => ({ loadMapLibre: vi.fn() }))
setLang('tr')

describe('MapPicker without a basemap address', () => {
  it('shows no map, the coordinates as text, a note and the attribution; loads no map code', () => {
    const w = mount(MapPicker, { props: { modelValue: { lat: 40.9912, lng: 29.0312 }, tilesUrl: '' } })
    expect(w.find('[data-test="map"]').exists()).toBe(false)
    expect(w.find('[data-test="map-fallback"]').text()).toBe(t.provider.locations.mapLater)
    expect(w.get('[data-test="coords"]').text()).toBe(t.provider.locations.coordinates('40.99120', '29.03120'))
    expect(w.get('[data-test="attribution"]').text()).toBe('© OpenStreetMap contributors')
    expect(loadMapLibre).not.toHaveBeenCalled()
  })

  it('says there is no pin yet, and the pin can be removed', async () => {
    const empty = mount(MapPicker, { props: { modelValue: null, tilesUrl: '  ' } })
    expect(empty.get('[data-test="coords"]').text()).toBe(t.provider.locations.noPinYet)
    const w = mount(MapPicker, { props: { modelValue: { lat: 41, lng: 29 }, tilesUrl: '' } })
    await w.find('button').trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual([null])
  })
})

describe('basemap style', () => {
  it('reads the PMTiles file through the pmtiles protocol and has no text layers (no glyph source needed)', () => {
    const s = buildStyle('https://maps.example.test/tr.pmtiles', readMapColors())
    expect(s.sources.basemap).toEqual({ type: 'vector', url: 'pmtiles://https://maps.example.test/tr.pmtiles' })
    expect(s.glyphs).toBeUndefined()
    expect(s.layers.some((l) => l.type === 'symbol')).toBe(false)
  })
})
