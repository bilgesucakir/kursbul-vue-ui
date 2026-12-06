/**
 * The provider the panel is working on: a small reactive store in memory (no pinia, nothing persisted).
 * The list comes from GET /api/v1/accounts/{accountId}/provider (the API lets a manager manage one provider,
 * so the list has zero or one entry today; the switcher is ready for several).
 */
import { computed, reactive, watch } from 'vue'
import { providerApi } from '@/api/providers'
import { ApiError } from '@/api/client'
import type { ProviderSummary } from '@/api/types'
import { session } from '@/auth/session'
import { errorMessage } from '@/i18n'

const state = reactive({
  status: 'idle' as 'idle' | 'loading' | 'ready' | 'error',
  providers: [] as ProviderSummary[],
  selectedId: null as string | null,
  error: null as string | null,
})

let loadToken = 0

function reset(): void {
  loadToken++
  state.status = 'idle'
  state.providers = []
  state.selectedId = null
  state.error = null
}

async function load(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId) {
    reset()
    return
  }
  const mine = ++loadToken
  state.status = 'loading'
  state.error = null
  try {
    const provider = await providerApi.forAccount(accountId)
    if (mine !== loadToken) return
    state.providers = [provider]
  } catch (e) {
    if (mine !== loadToken) return
    if (e instanceof ApiError && e.status === 404 && e.code === 'NO_PROVIDER') {
      state.providers = []
    } else {
      state.status = 'error'
      state.error = errorMessage(e)
      return
    }
  }
  if (!state.providers.some((p) => p.id === state.selectedId)) state.selectedId = state.providers[0]?.id ?? null
  state.status = 'ready'
}

// A different account (or a logout) must never see the previous provider.
watch(() => session.state.accountId, reset)

export const currentProvider = {
  state,
  current: computed(() => state.providers.find((p) => p.id === state.selectedId) ?? null),
  load,
  select(id: string): void {
    if (state.providers.some((p) => p.id === id)) state.selectedId = id
  },
  reset,
}
