/**
 * The area of the map request (API doc 18 "Courses on a map"): a bounding box of the visible part of the map.
 * The map endpoint refuses a box above 1.5 degrees high or 2.0 wide (400 AREA_TOO_LARGE; the clusters endpoint takes any size), a box with min above max, and values outside
 * the world; the page checks the same before it asks. No Vue in this file.
 */
import type { MapCluster, MapCourse, MapPin } from '@/api/types'
import { mapFilterParams } from './filters'
import type { SearchFilters } from './filters'

export interface Bounds {
  minLat: number
  minLng: number
  maxLat: number
  maxLng: number
}

export const MAP_LIMITS = { maxHeight: 1.5, maxWidth: 2.0 } as const
/** The API shows at most this many courses in one pin. */
export const PIN_COURSES_SHOWN = 10
/** Courses listed under the map (the pins hold up to 1000). */
export const LIST_UNDER_MAP = 60
/** Rounded boxes may grow by up to 0.002; leave room so a rounded box never goes over the API's limit. */
const MARGIN = 0.01

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n))
const DIGITS = 1000

/** Rounded outwards to three decimals (about 100 m), so the same view gives the same request and the box never shrinks. */
export function roundBounds(b: Bounds): Bounds {
  return {
    minLat: clamp(Math.floor(b.minLat * DIGITS) / DIGITS, -90, 90),
    minLng: clamp(Math.floor(b.minLng * DIGITS) / DIGITS, -180, 180),
    maxLat: clamp(Math.ceil(b.maxLat * DIGITS) / DIGITS, -90, 90),
    maxLng: clamp(Math.ceil(b.maxLng * DIGITS) / DIGITS, -180, 180),
  }
}

export function boundsTooLarge(b: Bounds): boolean {
  return b.maxLat - b.minLat > MAP_LIMITS.maxHeight - MARGIN || b.maxLng - b.minLng > MAP_LIMITS.maxWidth - MARGIN
}

export function boundsValid(b: Bounds): boolean {
  return [b.minLat, b.minLng, b.maxLat, b.maxLng].every(Number.isFinite) && b.minLat < b.maxLat && b.minLng < b.maxLng
}

export function boundsKey(b: Bounds): string {
  return `${b.minLat},${b.minLng},${b.maxLat},${b.maxLng}`
}

/** The request of the map: the filters (without place and sort) and the four box values. */
export function mapParams(filters: SearchFilters, b: Bounds): URLSearchParams {
  const p = new URLSearchParams(mapFilterParams(filters))
  p.set('minLat', String(b.minLat))
  p.set('minLng', String(b.minLng))
  p.set('maxLat', String(b.maxLat))
  p.set('maxLng', String(b.maxLng))
  return p
}

/** The zoom sent with a request for the clusters of everywhere (the map opens at about this zoom on all of Turkey). */
export const ENTRY_ZOOM = 5
/** The zoom at which pins load: used to fly to a bubble that holds one place, and as the base of the zoom when fitting to a bubble. */
export const CLUSTER_POINT_ZOOM = 13

/** The request of the clusters: the same filters, the zoom, and the area if there is one (none means everywhere). */
export function clusterParams(filters: SearchFilters, b: Bounds | null, zoom: number): URLSearchParams {
  const p = new URLSearchParams(mapFilterParams(filters))
  if (b) {
    p.set('minLat', String(b.minLat))
    p.set('minLng', String(b.minLng))
    p.set('maxLat', String(b.maxLat))
    p.set('maxLng', String(b.maxLng))
  }
  p.set('zoom', String(Math.min(22, Math.max(0, Math.round(zoom)))))
  return p
}

/** A zoom level that shows a circle of this radius (km) about edge to edge on a phone-sized map. */
export function zoomForRadius(km: number): number {
  const z = 14.6 - Math.log2(Math.max(km, 0.1))
  return Math.round(clamp(z, 5, 15) * 2) / 2
}

export interface MapView {
  lat: number
  lng: number
  zoom: number
}

/** The middle of Turkey, zoomed out: the view when no place is chosen (too large to ask for; the page says so). */
export const TURKEY_VIEW: MapView = { lat: 39.0, lng: 35.2, zoom: 5 }

/** Where the map starts: near the chosen point or district, else all of Turkey. */
export function startView(filters: SearchFilters, centre: { lat: number; lng: number } | null): MapView {
  if (filters.lat !== undefined && filters.lng !== undefined) {
    return { lat: filters.lat, lng: filters.lng, zoom: zoomForRadius(filters.radiusKm ?? 10) }
  }
  if (centre) return { lat: centre.lat, lng: centre.lng, zoom: filters.districtId !== undefined ? 12 : 10 }
  return TURKEY_VIEW
}

/** The middle of a list of points (the districts of a city); null for an empty list. */
export function centreOf(points: { lat: number; lon: number }[]): { lat: number; lng: number } | null {
  if (points.length === 0) return null
  const lat = points.reduce((s, p) => s + p.lat, 0) / points.length
  const lon = points.reduce((s, p) => s + p.lon, 0) / points.length
  return { lat, lng: lon }
}

export interface PinnedCourse extends MapCourse {
  pinIndex: number
}

/** The courses of all pins as one list (for the keyboard and screen readers), the first `limit`; `more` says what was left out. */
export function pinnedCourses(pins: MapPin[], limit = LIST_UNDER_MAP): { items: PinnedCourse[]; more: number } {
  const all: PinnedCourse[] = pins.flatMap((pin, pinIndex) => pin.courses.map((c) => ({ ...c, pinIndex })))
  return { items: all.slice(0, limit), more: Math.max(0, all.length - limit) }
}

/** The area that holds every cluster (their own boxes included): used to open the map on the courses. */
export function clustersBounds(clusters: MapCluster[]): Bounds | null {
  if (clusters.length === 0) return null
  return {
    minLat: Math.min(...clusters.map((c) => c.minLat)),
    maxLat: Math.max(...clusters.map((c) => c.maxLat)),
    minLng: Math.min(...clusters.map((c) => c.minLng)),
    maxLng: Math.max(...clusters.map((c) => c.maxLng)),
  }
}

/** Every pin with its place: used to fit the map to the pins. */
export function pinsBounds(pins: MapPin[]): Bounds | null {
  if (pins.length === 0) return null
  return {
    minLat: Math.min(...pins.map((p) => p.lat)),
    maxLat: Math.max(...pins.map((p) => p.lat)),
    minLng: Math.min(...pins.map((p) => p.lng)),
    maxLng: Math.max(...pins.map((p) => p.lng)),
  }
}
