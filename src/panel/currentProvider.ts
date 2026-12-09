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
import type { ProviderRole } from '@/api/types'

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

const current = computed(() => state.providers.find((p) => p.id === state.selectedId) ?? null)

export const currentProvider = {
  state,
  current,
  /** The caller's role in the selected kurum (null while unknown). */
  role: computed<ProviderRole | null>(() => current.value?.myRole ?? null),
  load,
  /** After a rename on Bilgiler the side menu shows the new name without another request. */
  /** After a logo change the side menu shows it without another request. */
  setLogo(id: string, logo: ProviderSummary['logo']): void {
    const p = state.providers.find((x) => x.id === id)
    if (p) p.logo = logo
  },
  setName(id: string, name: string): void {
    const p = state.providers.find((x) => x.id === id)
    if (p) p.name = name
  },
  select(id: string): void {
    if (state.providers.some((p) => p.id === id)) state.selectedId = id
  },
  reset,
}
