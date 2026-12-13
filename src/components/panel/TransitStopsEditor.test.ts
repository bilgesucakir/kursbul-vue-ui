import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { setLang, t } from '@/i18n'
import { providerApi } from '@/api/providers'
import type { ProviderLocation, TransitStop } from '@/api/types'
import type { StopsAroundResult } from '@/components/map/nearbyStops'
import TransitStopsEditor from './TransitStopsEditor.vue'

vi.mock('@/api/providers', () => ({ providerApi: { addTransitStop: vi.fn(), deleteTransitStop: vi.fn() } }))
setLang('tr')

const saved: TransitStop = { id: 's1', stopName: 'Moda', mode: 'BUS', lineRefs: [], distanceM: 100, wheelchair: 'UNKNOWN', source: 'OSM', confirmedByProvider: true }
const location = (stops: TransitStop[] = []): ProviderLocation => ({ id: 'loc-1', hasCoordinates: true, transitStops: stops }) as unknown as ProviderLocation

function mountEditor(findStops: ((r?: number) => Promise<StopsAroundResult>) | null, stops: TransitStop[] = []) {
  return mount(TransitStopsEditor, { props: { providerId: 'p1', location: location(stops), findStops } })
}

beforeEach(() => {
  vi.mocked(providerApi.addTransitStop).mockReset()
})

describe('TransitStopsEditor suggestions from the map', () => {
  it('lists the stops the map found, marks the saved one, and saves only ticked ones (OSM, no lines, wheelchair unknown)', async () => {
    const find = vi.fn().mockResolvedValue({
      ok: true,
      stops: [
        { name: 'moda', mode: 'BUS', distanceM: 100 },
        { name: 'Kozyatağı', mode: 'METRO', distanceM: 350 },
      ],
    })
    vi.mocked(providerApi.addTransitStop).mockResolvedValue({ ...saved, id: 's2', stopName: 'Kozyatağı', mode: 'METRO', distanceM: 350 })
    const w = mountEditor(find, [saved])
    await w.find('button.secondary').trigger('click')
    await flushPromises()
    expect(find).toHaveBeenCalledWith(800)
    const boxes = w.findAll('input[type="checkbox"]')
    expect(boxes).toHaveLength(2)
    expect((boxes[0].element as HTMLInputElement).disabled).toBe(true) // same name and mode as a saved stop
    expect(w.text()).toContain(t.provider.locations.transitAlready)
    expect(w.get('[data-test="osm-credit"]').text()).toBe('© OpenStreetMap contributors')
    await boxes[1].setValue(true)
    await w.findAll('button').find((b) => b.text() === t.provider.locations.transitKeep)!.trigger('click')
    await flushPromises()
    expect(providerApi.addTransitStop).toHaveBeenCalledTimes(1)
    expect(providerApi.addTransitStop).toHaveBeenCalledWith('p1', 'loc-1', {
      stopName: 'Kozyatağı',
      mode: 'METRO',
      lineRefs: [],
      distanceM: 350,
      wheelchair: 'UNKNOWN',
      source: 'OSM',
    })
    expect(w.emitted('changed')).toBeTruthy()
  })

  it('says to place the pin first, and that the map failed, without a credit line', async () => {
    const noPin = mountEditor(vi.fn().mockResolvedValue({ ok: false, reason: 'no-pin' }))
    await noPin.find('button.secondary').trigger('click')
    await flushPromises()
    expect(noPin.get('[data-test="suggest-note"]').text()).toBe('Durak önermek için önce haritada pini yerleştirin.')
    expect(noPin.find('[data-test="osm-credit"]').exists()).toBe(false)

    const failed = mountEditor(vi.fn().mockResolvedValue({ ok: false, reason: 'map' }))
    await failed.find('button.secondary').trigger('click')
    await flushPromises()
    expect(failed.get('[data-test="suggest-note"]').text()).toBe('Harita yüklenemediği için durak önerilemiyor.')

    const none = mountEditor(null)
    await none.find('button.secondary').trigger('click')
    expect(none.get('[data-test="suggest-note"]').text()).toBe(t.provider.locations.transitMapFailed)
  })

  it('shows the empty message when no stop is near', async () => {
    const w = mountEditor(vi.fn().mockResolvedValue({ ok: true, stops: [] }))
    await w.find('button.secondary').trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.provider.locations.transitNoSuggestions)
  })
})

describe('TransitStopsEditor paging of the suggestions', () => {
  it('shows 5 at a time with page buttons and keeps the ticks when the page changes', async () => {
    const stops = Array.from({ length: 7 }, (_, i) => ({ name: 'Durak ' + (i + 1), mode: 'BUS', distanceM: 100 + i }))
    const w = mountEditor(vi.fn().mockResolvedValue({ ok: true, stops }))
    await w.find('button.secondary').trigger('click')
    await flushPromises()
    expect(w.findAll('input[type="checkbox"]')).toHaveLength(5)
    await w.findAll('input[type="checkbox"]')[0].setValue(true)
    await w.get('[data-test="pager-next"]').trigger('click')
    expect(w.findAll('input[type="checkbox"]')).toHaveLength(2)
    expect(w.text()).toContain('Durak 6')
    await w.get('[data-test="pager-prev"]').trigger('click')
    expect((w.findAll('input[type="checkbox"]')[0].element as HTMLInputElement).checked).toBe(true)
  })

  it('shows no pager for five stops or fewer', async () => {
    const w = mountEditor(vi.fn().mockResolvedValue({ ok: true, stops: [{ name: 'A', mode: 'BUS', distanceM: 1 }] }))
    await w.find('button.secondary').trigger('click')
    await flushPromises()
    expect(w.find('nav.pager').exists()).toBe(false)
  })
})
