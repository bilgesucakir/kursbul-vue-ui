/**
 * The unread count of the bell in the header. A small store in memory (no pinia, nothing persisted): the count is read
 * when the account signs in, on every route change and every 60 seconds while the tab is visible; sign-out clears it.
 * The inbox page updates it after marking (`unread.refresh()` / `unread.set(0)`).
 */
import { onBeforeUnmount, onMounted, reactive, watch } from 'vue'
import { useRoute } from 'vue-router'
import { notificationApi } from '@/api/courseSpace'
import { session } from '@/auth/session'

export const POLL_MS = 60_000

const state = reactive({ count: 0 })
let token = 0

export const unread = {
  state,

  /** Reads the number for the signed-in account. Several calls at once: the last one wins. A failed read keeps the old number. */
  async refresh(): Promise<void> {
    const accountId = session.state.accountId
    if (!accountId) {
      this.reset()
      return
    }
    const mine = ++token
    try {
      const res = await notificationApi.unreadCount(accountId)
      if (mine === token && session.state.accountId === accountId) state.count = Math.max(0, res.unread)
    } catch {
      // the bell just keeps its last number
    }
  },

  set(n: number): void {
    token++
    state.count = Math.max(0, n)
  },

  reset(): void {
    token++
    state.count = 0
  },
}

/** Wires the store to the session, the route and a timer. Call it once, from the header. */
export function useUnreadNotifications() {
  const route = useRoute()
  let timer: ReturnType<typeof setInterval> | null = null

  const active = (): boolean => session.state.accountId !== null && session.state.emailVerified
  const visible = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden'

  function tick(): void {
    if (active() && visible()) void unread.refresh()
  }
  function start(): void {
    if (timer === null) timer = setInterval(tick, POLL_MS)
  }
  function stop(): void {
    if (timer !== null) clearInterval(timer)
    timer = null
  }
  function onVisibility(): void {
    if (visible()) tick()
  }

  watch(
    () => [session.state.accountId, session.state.emailVerified] as const,
    () => {
      if (active()) {
        void unread.refresh()
        start()
      } else {
        stop()
        unread.reset()
      }
    },
    { immediate: true },
  )
  watch(() => route.fullPath, tick)

  onMounted(() => document.addEventListener('visibilitychange', onVisibility))
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    stop()
  })
}
