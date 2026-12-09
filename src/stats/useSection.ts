import { ref } from 'vue'
import type { Ref } from 'vue'
import { ApiError } from '@/api/client'
import { errorMessage } from '@/i18n'

export type SectionState = 'idle' | 'loading' | 'ready' | 'error' | 'locked'

export interface Section<T> {
  data: Ref<T | null>
  state: Ref<SectionState>
  error: Ref<string | null>
  run: () => Promise<void>
}

/**
 * One part of the stats page that loads on its own. An older answer never replaces a newer one. A plan that lacks
 * the feature (403 PLAN_FEATURE_NOT_INCLUDED) is `locked`, not an error.
 */
export function useSection<T>(load: () => Promise<T> | null): Section<T> {
  const data = ref<T | null>(null) as Ref<T | null>
  const state = ref<SectionState>('idle')
  const error = ref<string | null>(null)
  let token = 0
  async function run(): Promise<void> {
    const mine = ++token
    const p = load()
    if (!p) return
    state.value = 'loading'
    error.value = null
    try {
      const res = await p
      if (mine !== token) return
      data.value = res
      state.value = 'ready'
    } catch (e) {
      if (mine !== token) return
      if (e instanceof ApiError && e.status === 403 && e.code === 'PLAN_FEATURE_NOT_INCLUDED') {
        state.value = 'locked'
        return
      }
      error.value = errorMessage(e)
      state.value = 'error'
    }
  }
  return { data, state, error, run }
}
