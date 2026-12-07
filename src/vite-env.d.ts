/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_GOOGLE_CLIENT_ID?: string
  readonly VITE_APPLE_CLIENT_ID?: string
  readonly VITE_APPLE_REDIRECT_URI?: string
  /** Address of the PMTiles basemap file on our storage. Empty = no map yet (public, like every VITE_ value). */
  readonly VITE_MAP_PMTILES_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
