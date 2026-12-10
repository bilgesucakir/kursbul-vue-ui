import { ref } from 'vue'
import { ApiError } from '@/api/client'
import type { ChatMessage } from '@/api/chat'
import { errorMessage } from '@/i18n'
import type { ChatBackend } from './backend'
import { chatErrorMessage, shouldReload } from './errors'
import { checkBody, firstId, isStepLine, lastId, mergeNewer, mergeOlder } from './helpers'
import type { AnyConversation } from './helpers'

export interface ThreadHooks {
  /** The thread was marked read (the list row goes to 0, the bell is counted again). */
  onRead(conversation: AnyConversation): void
  /** A message of ours was sent or the conversation changed (block): the list row follows. */
  onChanged(conversation: AnyConversation): void
  /** Our own message was sent, or a step line came in by polling: the list row also goes to the top (newest sort only). Optional. */
  onSent?(conversation: AnyConversation): void
}

/** The page size of one fetch and the most pages one poll follows. */
const SIZE = 30
const MAX_POLL_PAGES = 5

/**
 * One open conversation: the conversation, its messages (oldest first), older pages, polling for newer ones, sending, block.
 * Message bodies are only held in memory here.
 */
export function useThread(getBackend: () => ChatBackend | null, hooks: ThreadHooks) {
  const conversation = ref<AnyConversation | null>(null)
  const messages = ref<ChatMessage[]>([])
  const hasOlder = ref(false)
  const status = ref<'idle' | 'loading' | 'ready' | 'error' | 'notfound'>('idle')
  const loadError = ref<string | null>(null)
  const loadingOlder = ref(false)
  const sending = ref(false)
  const busy = ref(false)
  /** The last failed action, in words. */
  const actionError = ref<string | null>(null)
  let currentId: string | null = null
  let token = 0

  const live = (mine: number): boolean => mine === token

  async function markRead(): Promise<void> {
    const backend = getBackend()
    const id = currentId
    if (!backend || !id) return
    try {
      const c = await backend.markRead(id)
      if (id === currentId) {
        conversation.value = c
        hooks.onRead(c)
      }
    } catch {
      // the number stays; the next open or poll tries again
    }
  }

  async function open(id: string | null): Promise<void> {
    const mine = ++token
    currentId = id
    conversation.value = null
    messages.value = []
    hasOlder.value = false
    actionError.value = null
    loadError.value = null
    const backend = getBackend()
    if (!id || !backend) {
      status.value = 'idle'
      return
    }
    status.value = 'loading'
    try {
      const [c, page] = await Promise.all([backend.get(id), backend.messages(id, { size: SIZE })])
      if (!live(mine)) return
      conversation.value = c
      messages.value = page.items
      hasOlder.value = page.hasMore
      status.value = 'ready'
      if (c.unreadCount > 0) void markRead()
    } catch (e) {
      if (!live(mine)) return
      if (e instanceof ApiError && (e.status === 404 || e.code === 'CONVERSATION_NOT_FOUND')) status.value = 'notfound'
      else {
        loadError.value = errorMessage(e)
        status.value = 'error'
      }
    }
  }

  async function older(): Promise<void> {
    const backend = getBackend()
    const id = currentId
    const before = firstId(messages.value)
    if (!backend || !id || !before || loadingOlder.value) return
    const mine = token
    loadingOlder.value = true
    actionError.value = null
    try {
      const page = await backend.messages(id, { before, size: SIZE })
      if (!live(mine)) return
      messages.value = mergeOlder(messages.value, page.items)
      hasOlder.value = page.hasMore
    } catch (e) {
      if (live(mine)) actionError.value = errorMessage(e)
    } finally {
      loadingOlder.value = false
    }
  }

  /** The poll: messages newer than the last one we have. Newer messages of the other side are marked read. Failures are ignored. */
  async function poll(): Promise<void> {
    const backend = getBackend()
    const id = currentId
    if (!backend || !id || status.value !== 'ready') return
    const mine = token
    let fromOther = false
    /** A step line that came in as the newest item: the list row shows it and moves up (text messages update the row through markRead). */
    let newestStep: ChatMessage | null = null
    try {
      for (let i = 0; i < MAX_POLL_PAGES; i++) {
        const after = lastId(messages.value)
        const page = await backend.messages(id, after ? { after, size: SIZE } : { size: SIZE })
        if (!live(mine)) return
        if (page.items.length === 0) break
        const before = messages.value.length
        messages.value = mergeNewer(messages.value, page.items)
        if (page.items.some((m) => !m.own && !isStepLine(m))) fromOther = true
        const newest = page.items[page.items.length - 1]
        if (newest && isStepLine(newest) && newest.event) newestStep = newest
        else if (newest) newestStep = null
        if (!page.hasMore || messages.value.length === before) break
      }
    } catch {
      return
    }
    if (newestStep?.event && conversation.value && live(mine)) {
      const ev = newestStep.event
      const changed = { ...conversation.value, lastMessageAt: newestStep.createdAt, lastEvent: { status: ev.status, courseName: ev.courseName } } as AnyConversation
      conversation.value = changed
      hooks.onChanged(changed)
      hooks.onSent?.(changed)
    }
    if (fromOther && live(mine)) await markRead()
  }

  /** Sends a trimmed body. Returns true when it went; the caller clears the box then. */
  async function send(text: string): Promise<boolean> {
    const backend = getBackend()
    const id = currentId
    const checked = checkBody(text)
    if (!backend || !id || sending.value) return false
    if (!checked.ok) {
      actionError.value = checked.error
      return false
    }
    const mine = token
    sending.value = true
    actionError.value = null
    try {
      const m = await backend.send(id, checked.body)
      if (!live(mine)) return true
      messages.value = mergeNewer(messages.value, [m])
      if (conversation.value) {
        const c = {
          ...conversation.value,
          unreadCount: 0,
          lastEvent: null,
          lastMessageAt: m.createdAt,
          lastMessage: { preview: (m.body ?? '').slice(0, 100), side: m.side, createdAt: m.createdAt },
        } as AnyConversation
        conversation.value = c
        hooks.onChanged(c)
        hooks.onSent?.(c)
      }
      return true
    } catch (e) {
      if (live(mine)) {
        actionError.value = chatErrorMessage(e)
        if (shouldReload(e)) await reloadConversation()
      }
      return false
    } finally {
      sending.value = false
    }
  }

  /** Reads the conversation again (after a refused send): the composer follows `canSend`. */
  async function reloadConversation(): Promise<void> {
    const backend = getBackend()
    const id = currentId
    if (!backend || !id) return
    try {
      const c = await backend.get(id)
      if (id === currentId) {
        conversation.value = c
        hooks.onChanged(c)
      }
    } catch {
      // keep what is shown
    }
  }

  async function setBlocked(block: boolean): Promise<boolean> {
    const backend = getBackend()
    const id = currentId
    if (!backend || !id || busy.value) return false
    busy.value = true
    actionError.value = null
    try {
      const c = await (block ? backend.block(id) : backend.unblock(id))
      if (id === currentId) {
        conversation.value = c
        hooks.onChanged(c)
      }
      return true
    } catch (e) {
      actionError.value = chatErrorMessage(e)
      return false
    } finally {
      busy.value = false
    }
  }

  return {
    conversation, messages, hasOlder, status, loadError, loadingOlder, sending, busy, actionError,
    open, older, poll, send, markRead, reloadConversation,
    block: () => setBlocked(true),
    unblock: () => setBlocked(false),
  }
}
