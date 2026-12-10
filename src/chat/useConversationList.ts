import { computed, ref } from 'vue'
import type { ConversationSort } from '@/api/chat'
import { errorMessage } from '@/i18n'
import type { ChatBackend } from './backend'
import type { AnyConversation } from './helpers'

/** The conversations of the list pane: first page, "more" pages, a quiet refresh for the poll, and small patches of one row. */
export function useConversationList(getBackend: () => ChatBackend | null, getSort: () => ConversationSort) {
  const items = ref<AnyConversation[]>([])
  const status = ref<'loading' | 'ready' | 'error'>('loading')
  const error = ref<string | null>(null)
  const page = ref(0)
  const totalPages = ref(0)
  const loadingMore = ref(false)
  let token = 0

  const hasMore = computed(() => page.value + 1 < totalPages.value)

  async function load(): Promise<void> {
    const backend = getBackend()
    if (!backend) return
    const mine = ++token
    status.value = 'loading'
    error.value = null
    try {
      const res = await backend.list(getSort(), 0)
      if (mine !== token) return
      items.value = res.items
      page.value = 0
      totalPages.value = res.totalPages
      status.value = 'ready'
    } catch (e) {
      if (mine !== token) return
      error.value = errorMessage(e)
      status.value = 'error'
    }
  }

  async function more(): Promise<void> {
    const backend = getBackend()
    if (!backend || loadingMore.value || !hasMore.value) return
    const mine = token
    loadingMore.value = true
    try {
      const res = await backend.list(getSort(), page.value + 1)
      if (mine !== token) return
      const have = new Set(items.value.map((c) => c.id))
      items.value = [...items.value, ...res.items.filter((c) => !have.has(c.id))]
      page.value += 1
      totalPages.value = res.totalPages
    } catch (e) {
      if (mine === token) error.value = errorMessage(e)
    } finally {
      loadingMore.value = false
    }
  }

  /** The poll: the first page again, put in front of what was already loaded. A failure is ignored (the next poll tries again). */
  async function refresh(): Promise<void> {
    const backend = getBackend()
    if (!backend || status.value !== 'ready') return
    const mine = token
    try {
      const res = await backend.list(getSort(), 0)
      if (mine !== token) return
      const fresh = new Set(res.items.map((c) => c.id))
      items.value = [...res.items, ...items.value.filter((c) => !fresh.has(c.id))]
      totalPages.value = Math.max(totalPages.value, res.totalPages)
    } catch {
      // keep what is shown
    }
  }

  /** Changes one row in place (unread 0 after reading, the last line after sending). */
  function patch(id: string, changes: Partial<AnyConversation>, moveToTop = false): void {
    const next = items.value.map((c) => (c.id === id ? ({ ...c, ...changes } as AnyConversation) : c))
    const at = next.findIndex((c) => c.id === id)
    if (moveToTop && getSort() === 'NEWEST' && at > 0) next.unshift(...next.splice(at, 1))
    items.value = next
  }

  return { items, status, error, loadingMore, hasMore, load, more, refresh, patch }
}
