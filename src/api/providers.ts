import { api } from './client'
import type { ProviderSummary } from './types'

const enc = encodeURIComponent

export const providerApi = {
  /** The provider this account manages. 404 NO_PROVIDER when there is none. */
  forAccount: (accountId: string) => api<ProviderSummary>(`/api/v1/accounts/${enc(accountId)}/provider`),
}
