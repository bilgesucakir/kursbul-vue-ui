import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { session } from '@/auth/session'

export interface UnsavedGuard {
  /** The question is on the screen. */
  open: Readonly<Ref<boolean>>
  /** Asks when there are unsaved changes; true = go on. */
  ask: () => Promise<boolean>
  leave: () => void
  stay: () => void
  /** After saving a new record or deleting: the page moves on without the question. */
  release: () => void
}

/**
 * Asks before a form with unsaved changes is left: another page of the app (the question in UnsavedDialog) or closing
 * the tab (the browser's own question). A person who was signed out is never held back.
 */
export function useUnsavedGuard(dirty: () => boolean): UnsavedGuard {
  const pending = ref<((ok: boolean) => void) | null>(null)
  let released = false
  const mustAsk = (): boolean => !released && dirty() && session.isAuthenticated.value

  function answer(ok: boolean): void {
    pending.value?.(ok)
    pending.value = null
  }
  function ask(): Promise<boolean> {
    if (!mustAsk()) return Promise.resolve(true)
    answer(false) // an older question is dropped
    return new Promise((resolve) => {
      pending.value = resolve
    })
  }

  onBeforeRouteLeave(() => ask())

  function onUnload(e: BeforeUnloadEvent): void {
    if (mustAsk()) e.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', onUnload))
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', onUnload)
    answer(false)
  })

  return {
    open: computed(() => pending.value !== null),
    ask,
    leave: () => answer(true),
    stay: () => answer(false),
    release: () => {
      released = true
    },
  }
}
