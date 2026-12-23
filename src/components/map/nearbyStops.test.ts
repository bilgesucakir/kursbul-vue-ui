import { describe, expect, it } from 'vitest'
import { classifyPoi, distanceMetres, groupStops, normalizeName, sortStopsClosestFirst, stopKey, stopsFromFeatures } from './nearbyStops'
import type { PoiFeature } from './nearbyStops'

const pin = { lat: 41, lng: 29 }
const at = (dLat: number): PoiFeature['geometry'] => ({ type: 'Point', coordinates: [29, 41 + dLat] })
const poi = (name: string, cls: string, subclass: string, dLat: number, extra: Record<string, unknown> = {}): PoiFeature => ({
  properties: { name, class: cls, subclass, ...extra },
  geometry: at(dLat),
})

describe('classifyPoi', () => {
  it('maps the OpenMapTiles classes to modes', () => {
    expect(classifyPoi('bus', 'bus_stop')).toBe('BUS')
    expect(classifyPoi('bus', 'bus_station')).toBe('BUS')
    expect(classifyPoi('railway', 'tram_stop')).toBe('TRAM')
    expect(classifyPoi('railway', 'subway')).toBe('METRO')
    expect(classifyPoi('railway', 'station', 'Kozyatağı Metro')).toBe('METRO')
    expect(classifyPoi('railway', 'station', 'Haydarpaşa')).toBe('TRAIN')
    expect(classifyPoi('railway', 'halt', 'Bostancı')).toBe('TRAIN')
    expect(classifyPoi('ferry_terminal', 'ferry_terminal')).toBe('FERRY')
    expect(classifyPoi('railway', 'something_else')).toBe('OTHER')
  })
  it('ignores everything else', () => {
    expect(classifyPoi('restaurant', 'restaurant')).toBeNull()
    expect(classifyPoi(undefined, undefined)).toBeNull()
  })
})

describe('distance and names', () => {
  it('measures metres', () => {
    expect(distanceMetres(pin, pin)).toBe(0)
    expect(Math.round(distanceMetres(pin, { lat: 41.001, lng: 29 }))).toBeGreaterThan(105)
    expect(Math.round(distanceMetres(pin, { lat: 41.001, lng: 29 }))).toBeLessThan(118)
  })
  it('normalizes names', () => {
    expect(normalizeName('  ŞİŞLİ   Durağı ')).toBe(normalizeName('sisli duragi'))
    expect(stopKey('A  b', 'BUS')).toBe(stopKey('a b', 'BUS'))
    expect(stopKey('A', 'BUS')).not.toBe(stopKey('A', 'TRAM'))
  })
})

describe('groupStops', () => {
  it('keeps the nearest of the same name and mode, sorts, and cuts at 20', () => {
    const r = groupStops([
      { name: 'Moda', mode: 'BUS', distanceM: 300 },
      { name: 'moda ', mode: 'BUS', distanceM: 120 },
      { name: 'Moda', mode: 'TRAM', distanceM: 200 },
    ])
    expect(r).toEqual([
      { name: 'moda ', mode: 'BUS', distanceM: 120 },
      { name: 'Moda', mode: 'TRAM', distanceM: 200 },
    ])
    const many = Array.from({ length: 30 }, (_, i) => ({ name: `Durak ${i}`, mode: 'BUS' as const, distanceM: i }))
    expect(groupStops(many)).toHaveLength(20)
  })
})

describe('stopsFromFeatures', () => {
  it('reads named stops within the radius, skips the rest', () => {
    const r = stopsFromFeatures(
      [
        poi('Yakın durak', 'bus', 'bus_stop', 0.001),
        poi('Yakın durak', 'bus', 'bus_stop', 0.002), // tile duplicate, farther
        poi('Uzak durak', 'bus', 'bus_stop', 0.05), // outside 800 m
        poi('Kafe', 'cafe', 'cafe', 0.0005),
        { properties: { class: 'bus', subclass: 'bus_stop' }, geometry: at(0.0005) }, // no name
        { properties: { name: 'Çizgi', class: 'bus', subclass: 'bus_stop' }, geometry: { type: 'LineString', coordinates: [] } },
        poi('Marmaray', 'railway', 'station', 0.004, { 'name:tr': 'Marmaray İstasyonu' }),
      ],
      pin,
    )
    expect(r.map((s) => [s.name, s.mode])).toEqual([
      ['Yakın durak', 'BUS'],
      ['Marmaray İstasyonu', 'TRAIN'],
    ])
    expect(r[0].distanceM).toBeGreaterThan(100)
    expect(r[0].distanceM).toBeLessThan(120)
  })

  it('looks for metro, tram, train and ferry farther than for buses (1200 m against 800 m)', () => {
    // 0.009 degrees of latitude is about 1000 m
    const r = stopsFromFeatures(
      [
        poi('Uzak otobüs', 'bus', 'bus_stop', 0.009),
        poi('Küçük Sanayi Metro', 'railway', 'station', 0.009),
        poi('Çok uzak metro', 'railway', 'station', 0.014),
      ],
      pin,
    )
    expect(r.map((s) => [s.name, s.mode])).toEqual([['Küçük Sanayi Metro', 'METRO']])
  })
})

describe('sortStopsClosestFirst', () => {
  it('orders by distance, unknown distance last, ties by name, and does not change the input', () => {
    const input = [
      { stopName: 'Zeytin', distanceM: 90 },
      { stopName: 'Belirsiz', distanceM: null },
      { stopName: 'Uzak', distanceM: 700 },
      { stopName: 'Çınar', distanceM: 90 },
      { stopName: 'Bilinmeyen' },
      { stopName: 'Yakın', distanceM: 0 },
    ]
    const copy = [...input]
    expect(sortStopsClosestFirst(input).map((s) => s.stopName)).toEqual(['Yakın', 'Çınar', 'Zeytin', 'Uzak', 'Belirsiz', 'Bilinmeyen'])
    expect(input).toEqual(copy)
  })
})

describe('stopsFromFeatures order', () => {
  it('returns the stops closest first', () => {
    const r = stopsFromFeatures([poi('Uzak', 'bus', 'bus_stop', 0.005), poi('Yakın', 'bus', 'bus_stop', 0.001), poi('Orta', 'bus', 'bus_stop', 0.003)], pin)
    expect(r.map((s) => s.name)).toEqual(['Yakın', 'Orta', 'Uzak'])
  })
})
