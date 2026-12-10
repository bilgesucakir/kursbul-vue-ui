/**
 * Loads MapLibre on demand, so the map code is its own chunk and no page that has no map downloads it.
 * MapLibre 6 finds its worker next to its own file; Vite moves the library (dev pre-bundling, build chunks), so the worker
 * file is bundled as an asset here and its address given to MapLibre. It is same-origin, allowed by worker-src 'self'.
 */
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

let loading: Promise<typeof import('maplibre-gl')> | null = null

export function loadMapLibre(): Promise<typeof import('maplibre-gl')> {
  if (!loading) {
    loading = (async () => {
      const [maplibre] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')])
      maplibre.setWorkerUrl(workerUrl)
      return maplibre
    })().catch((e: unknown) => {
      loading = null // a later try may work (the network came back)
      throw e
    })
  }
  return loading
}
