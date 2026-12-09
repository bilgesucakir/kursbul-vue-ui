import { onBeforeUnmount } from 'vue'

/**
 * Runs `fn` every `ms` while the tab is visible; nothing runs while it is hidden, and one run is made when it comes back.
 * Stops when the component goes away. A run still in flight is never overlapped.
 */
export function usePolling(fn: () => Promise<void> | void, ms: number): { stop: () => void } {
  let busy = false
  const visible = (): boolean => typeof document === 'undefined' || document.visibilityState === 'visible'
  async function tick(): Promise<void> {
    if (busy || !visible()) return
    busy = true
    try {
      await fn()
    } finally {
      busy = false
    }
  }
  const timer = setInterval(() => void tick(), ms)
  const onVisible = (): void => void tick()
  document.addEventListener('visibilitychange', onVisible)
  function stop(): void {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
  onBeforeUnmount(stop)
  return { stop }
}
