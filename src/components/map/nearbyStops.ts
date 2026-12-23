/**
 * Stops near the pin, read from the vector tiles the map already loaded (OpenFreeMap, OpenMapTiles schema, layer "poi").
 * Pure helpers: the map code only hands over the features it found.
 * OpenMapTiles poi fields used: class + subclass + name (name:tr, name:latin).
 *   bus stops:  class "bus"      (subclass bus_stop / bus_station)
 *   rail:       class "railway"  (subclass station, halt, tram_stop, subway)
 *   ferries:    class or subclass "ferry_terminal"
 */
import type { TransitMode } from '@/api/types'

export interface LatLngLike {
  lat: number
  lng: number
}

/** A stop found on the map. */
export interface NearbyStop {
  name: string
  mode: TransitMode
  distanceM: number
}

/** The part of a map feature we read (a GeoJSON feature from MapLibre). */
export interface PoiFeature {
  properties?: Record<string, unknown> | null
  geometry?: { type?: string; coordinates?: unknown } | null
}

/** The answer of the map's stopsAround: the stops, or why there are none to give (no pin yet / the map is not available). */
export type StopsAroundResult = { ok: true; stops: NearbyStop[] } | { ok: false; reason: 'no-pin' | 'map' }

export const MAX_STOPS = 20
/** Bus stops: within this many metres of the pin. */
export const DEFAULT_RADIUS_M = 800
/**
 * Metro, tram, train and ferry: people walk farther to rail (about 15 minutes), so these are looked for wider (owner 2026-12-23: in
 * Bursa 23 Nisan the metro stations are 750-960 m away and no bus stop is mapped). 1200 m stays inside the tiles the map loads around
 * the pin at zoom 14 (the 24rem map shows about +-1.4 km).
 */
export const RAIL_RADIUS_M = 1200

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** The transit mode of a poi, or null when it is not a stop. */
export function classifyPoi(cls: unknown, subclass: unknown, name: unknown = ''): TransitMode | null {
  const c = str(cls).toLowerCase()
  const s = str(subclass).toLowerCase()
  if (c === 'ferry_terminal' || s === 'ferry_terminal') return 'FERRY'
  if (c === 'bus' || s === 'bus_stop' || s === 'bus_station') return 'BUS'
  if (c === 'railway' || s === 'station' || s === 'halt' || s === 'tram_stop' || s === 'subway') {
    if (s === 'tram_stop') return 'TRAM'
    if (s === 'subway') return 'METRO'
    if (s === 'station' || s === 'halt') return /metro|subway/i.test(str(name)) ? 'METRO' : 'TRAIN'
    return c === 'railway' ? 'OTHER' : null
  }
  return null
}

/** Metres between two points on the earth (haversine). */
export function distanceMetres(a: LatLngLike, b: LatLngLike): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** For comparing names: lower case, no accents, one space. */
export function normalizeName(name: string): string {
  return name
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The key of a stop for "already saved" and for duplicates. */
export const stopKey = (name: string, mode: string): string => `${normalizeName(name)}|${mode}`

/** Same normalized name and mode: keep the nearest. Sorted by distance, at most `max`. */
export function groupStops(stops: NearbyStop[], max = MAX_STOPS): NearbyStop[] {
  const best = new Map<string, NearbyStop>()
  for (const s of stops) {
    const k = stopKey(s.name, s.mode)
    const have = best.get(k)
    if (!have || s.distanceM < have.distanceM) best.set(k, s)
  }
  return [...best.values()].sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name, 'tr')).slice(0, max)
}

/** Closest first; a stop without a distance goes last; ties by name (Turkish order). The same order as the public pages and the API. */
export function sortClosestFirst<T extends { distanceM?: number | null }>(items: readonly T[], nameOf: (item: T) => string): T[] {
  return [...items].sort((a, b) => {
    const da = a.distanceM ?? Number.POSITIVE_INFINITY
    const db = b.distanceM ?? Number.POSITIVE_INFINITY
    if (da !== db) return da < db ? -1 : 1
    return nameOf(a).localeCompare(nameOf(b), 'tr')
  })
}

/** Saved stops (TransitStop or TransitStopRequest) closest first. */
export const sortStopsClosestFirst = <T extends { stopName: string; distanceM?: number | null }>(stops: readonly T[]): T[] =>
  sortClosestFirst(stops, (s) => s.stopName)

function pointOf(f: PoiFeature): LatLngLike | null {
  const g = f.geometry
  if (!g || g.type !== 'Point' || !Array.isArray(g.coordinates)) return null
  const [lng, lat] = g.coordinates as unknown[]
  return typeof lng === 'number' && typeof lat === 'number' && Number.isFinite(lng) && Number.isFinite(lat) ? { lat, lng } : null
}

/** From the poi features of the tiles: the named bus stops within `radiusM` of the pin, the other stops within `railRadiusM`. */
export function stopsFromFeatures(features: PoiFeature[], pin: LatLngLike, radiusM = DEFAULT_RADIUS_M, railRadiusM = Math.max(radiusM, RAIL_RADIUS_M)): NearbyStop[] {
  const found: NearbyStop[] = []
  for (const f of features) {
    const p = f.properties
    if (!p) continue
    const name = str(p['name:tr']) || str(p.name) || str(p['name:latin'])
    if (!name) continue
    const mode = classifyPoi(p.class, p.subclass, name)
    if (!mode) continue
    const at = pointOf(f)
    if (!at) continue
    const d = Math.round(distanceMetres(pin, at))
    if (d <= (mode === 'BUS' ? radiusM : railRadiusM)) found.push({ name, mode, distanceM: d })
  }
  return groupStops(found)
}
