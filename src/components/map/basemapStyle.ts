/**
 * The map style, written by hand for the Protomaps basemap schema (OpenStreetMap data in a single PMTiles file on our own storage).
 * Colours are read from the design tokens (`src/styles/tokens.css`) when the map is created, so the map follows light and dark.
 * There are no text layers on purpose: that needs a font (glyph) source, which is a separate decision.
 */
import type { StyleSpecification } from 'maplibre-gl'

export interface MapColors {
  background: string
  land: string
  landuse: string
  water: string
  building: string
  roadMinor: string
  roadMajor: string
}

/** Values of the CSS tokens now in force. Falls back to the light values where a token cannot be read (tests). */
export function readMapColors(el: Element = document.documentElement): MapColors {
  const css = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null
  const token = (name: string, fallback: string): string => css?.getPropertyValue(name).trim() || fallback
  return {
    background: token('--sunk', '#f4f5f7'),
    land: token('--surface', '#ffffff'),
    landuse: token('--line', '#dde1e6'),
    water: token('--primary-soft', '#eaf0fa'),
    building: token('--line', '#dde1e6'),
    roadMinor: token('--line', '#dde1e6'),
    roadMajor: token('--control', '#7d8691'),
  }
}

const MAJOR = ['major_road', 'medium_road', 'highway']
const MINOR = ['minor_road', 'other']

export function buildStyle(pmtilesUrl: string, c: MapColors): StyleSpecification {
  const src = 'basemap'
  const width = (minor: number, major: number) => ['interpolate', ['linear'], ['zoom'], 10, minor / 4, 14, minor, 19, major] as never
  return {
    version: 8,
    sources: { [src]: { type: 'vector', url: `pmtiles://${pmtilesUrl}` } },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': c.background } },
      { id: 'earth', type: 'fill', source: src, 'source-layer': 'earth', paint: { 'fill-color': c.land } },
      { id: 'landuse', type: 'fill', source: src, 'source-layer': 'landuse', paint: { 'fill-color': c.landuse, 'fill-opacity': 0.55 } },
      { id: 'water', type: 'fill', source: src, 'source-layer': 'water', paint: { 'fill-color': c.water } },
      {
        id: 'roads-minor',
        type: 'line',
        source: src,
        'source-layer': 'roads',
        filter: ['in', ['get', 'pmap:kind'], ['literal', MINOR]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.roadMinor, 'line-width': width(2, 9) },
      },
      {
        id: 'roads-major',
        type: 'line',
        source: src,
        'source-layer': 'roads',
        filter: ['in', ['get', 'pmap:kind'], ['literal', MAJOR]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.roadMajor, 'line-width': width(3, 12) },
      },
      { id: 'buildings', type: 'fill', source: src, 'source-layer': 'buildings', minzoom: 14, paint: { 'fill-color': c.building, 'fill-opacity': 0.8 } },
    ],
  }
}
