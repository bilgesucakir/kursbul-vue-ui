/**
 * The basemap: the public OpenFreeMap instance (https://openfreemap.org), a ready-made MapLibre style, no API key, no file of our own.
 * To switch provider, change the address below (and the origin in connect-src of public/_headers, docs/deploy-cloudflare.md).
 * One style for both themes: OpenFreeMap's own dark style is near-black and its streets disappear on our dark pages, so in dark mode
 * main.css turns the light map dark with a colour filter on the map canvas (pins, popups and controls are DOM, not filtered).
 * The style brings its own labels, sprites and fonts; the attribution comes from the tile source and MapLibre's attribution control shows it.
 */
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron'

/** The style address for every map. */
export function mapStyleUrl(): string {
  return MAP_STYLE
}
