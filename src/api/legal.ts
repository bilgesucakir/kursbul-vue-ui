import { api } from './client'
import type { LegalVersions } from './types'

export const legalApi = {
  /** Public: the current version and page address of every legal text. */
  versions: () => api<LegalVersions>('/api/v1/legal/versions', { auth: false }),
}
