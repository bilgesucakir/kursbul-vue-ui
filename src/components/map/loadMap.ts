/**
 * Loads MapLibre and PMTiles on demand, so the map code is its own chunk and no page that has no map downloads it.
 * The PMTiles protocol is registered once.
 */
let loading: Promise<typeof import('maplibre-gl')> | null = null

export function loadMapLibre(): Promise<typeof import('maplibre-gl')> {
  if (!loading) {
    loading = (async () => {
      const [maplibre, pmtiles] = await Promise.all([import('maplibre-gl'), import('pmtiles'), import('maplibre-gl/dist/maplibre-gl.css')])
      maplibre.addProtocol('pmtiles', new pmtiles.Protocol().tile as never)
      return maplibre
    })().catch((e: unknown) => {
      loading = null // a later try may work (the network came back)
      throw e
    })
  }
  return loading
}
