import { onBeforeUnmount, onMounted, watch } from 'vue'
import type { Ref } from 'vue'

/**
 * A sheet that the phone's back button closes (owner, 2026-12-18): opening it adds one history entry; going back removes that entry
 * and calls `close` instead of leaving the page. Closing it any other way (X, Esc, "Sonuçları göster") removes the entry again,
 * so the history stays as it was. If the address changed while it was open (a filter was set), the entry is not ours any more:
 * back then simply closes it as well.
 */
export function useBackToClose(open: Ref<boolean>, close: () => void): void {
  let added = false

  function onPop(): void {
    if (!added) return
    added = false
    close()
  }

  watch(open, (isOpen) => {
    if (isOpen && !added) {
      window.history.pushState({ ...(window.history.state as object | null), backToClose: true }, '')
      added = true
    } else if (!isOpen && added) {
      added = false
      if ((window.history.state as { backToClose?: boolean } | null)?.backToClose) window.history.back()
    }
  })

  onMounted(() => window.addEventListener('popstate', onPop))
  onBeforeUnmount(() => {
    window.removeEventListener('popstate', onPop)
    if (added && (window.history.state as { backToClose?: boolean } | null)?.backToClose) window.history.back()
    added = false
  })
}
