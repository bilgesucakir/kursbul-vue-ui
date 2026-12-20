import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, createWebHistory } from 'vue-router'
import { ApiError } from '@/api/client'
import { providerChatApi, userChatApi } from '@/api/chat'
import type { ChatMessage, ProviderConversation, UserConversation } from '@/api/chat'
import { searchApi } from '@/api/search'
import { session } from '@/auth/session'
import { unread } from '@/composables/useUnreadNotifications'
import { currentProvider } from '@/panel/currentProvider'
import ReportDialog from '@/components/chat/ReportDialog.vue'
import MessageComposer from '@/components/chat/MessageComposer.vue'
import { setLang, t } from '@/i18n'
import MessagesView from './MessagesView.vue'
import NewMessageView from './NewMessageView.vue'

// Never a real server: the API modules are replaced (the constants stay real).
vi.mock('@/api/chat', async (orig) => ({
  ...(await orig<typeof import('@/api/chat')>()),
  userChatApi: { start: vi.fn(), list: vi.fn(), get: vi.fn(), messages: vi.fn(), send: vi.fn(), markRead: vi.fn(), block: vi.fn(), unblock: vi.fn() },
  providerChatApi: { list: vi.fn(), get: vi.fn(), messages: vi.fn(), send: vi.fn(), markRead: vi.fn(), block: vi.fn(), unblock: vi.fn() },
  reportApi: { create: vi.fn() },
}))
vi.mock('@/api/search', () => ({ searchApi: { provider: vi.fn(), course: vi.fn() } }))
vi.mock('@/api/auth', () => ({ authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() }, accountApi: { get: vi.fn() } }))
vi.mock('@/api/providers', () => ({ providerApi: { forAccount: vi.fn() } }))
vi.mock('@/api/courseSpace', () => ({ notificationApi: { unreadCount: vi.fn() } }))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}
Element.prototype.scrollIntoView = vi.fn()

const page = { template: '<div />' }
const paged = <T,>(items: T[], totalPages = items.length ? 1 : 0) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages })
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
const base = { courseId: 'c1', courseName: 'Kız Voleybol Okulu', startedBy: 'USER' as const, unreadCount: 0, blockedByMe: false, canSend: true, createdAt: ago(5000) }
const last = (side: 'USER' | 'PROVIDER', preview: string) => ({ preview, side, createdAt: ago(10) })
const uconv = (over: Partial<UserConversation> = {}): UserConversation => ({
  ...base, id: 'cv1', providerId: 'p1', providerName: 'Demo Kulüp', lastMessageAt: ago(10), lastMessage: last('USER', 'Merhaba'), ...over,
})
const pconv = (over: Partial<ProviderConversation> = {}): ProviderConversation => ({
  ...base, id: 'cv1', userFirstName: 'Elif', userLastName: 'Kaya', lastMessageAt: ago(10), lastMessage: last('USER', 'Merhaba'), ...over,
})
const message = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id, side: 'PROVIDER', own: false, senderName: 'Demo Kulüp', body: `Mesaj ${id}`, courseId: null, createdAt: ago(100 - Number(id)), ...over,
})
const msgPage = (items: ChatMessage[], hasMore = false) => ({ items, hasMore })

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'visibilityState', { value: hidden ? 'hidden' : 'visible', configurable: true })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  setHidden(false)
  session.state.accountId = 'acc-1'
  session.state.accountType = 'USER'
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo Kulüp', myRole: 'OWNER' }]
  currentProvider.state.selectedId = 'p1'
  vi.spyOn(unread, 'refresh').mockResolvedValue(undefined)
  vi.mocked(userChatApi.list).mockResolvedValue(paged([uconv()]) as never)
  vi.mocked(userChatApi.get).mockResolvedValue(uconv())
  vi.mocked(userChatApi.messages).mockResolvedValue(msgPage([message('1'), message('2', { own: true, side: 'USER', body: 'Evet' })]))
  vi.mocked(userChatApi.markRead).mockResolvedValue(uconv())
  vi.mocked(providerChatApi.list).mockResolvedValue(paged([pconv()]) as never)
  vi.mocked(providerChatApi.get).mockResolvedValue(pconv())
  vi.mocked(providerChatApi.messages).mockResolvedValue(msgPage([message('1', { side: 'USER', senderName: 'Elif Kaya' })]))
  vi.mocked(providerChatApi.markRead).mockResolvedValue(pconv())
})
afterEach(() => {
  vi.useRealTimers()
  setHidden(false)
})

async function mountAt(path: string, cameFrom?: string) {
  const router = createRouter({
    // the back link reads the browser's history state, which a memory history does not keep
    history: cameFrom ? createWebHistory() : createMemoryHistory(),
    routes: [
      { path: '/messages', name: 'messages', component: MessagesView },
      { path: '/messages/new', name: 'messageNew', component: NewMessageView },
      { path: '/messages/:id', name: 'message', component: MessagesView },
      { path: '/panel/messages', name: 'panelMessages', component: MessagesView },
      { path: '/panel/messages/:id', name: 'panelMessage', component: MessagesView },
      { path: '/courses', component: page },
      { path: '/applications/:id', component: page },
      { path: '/panel/applications', component: page },
    ],
  })
  if (cameFrom) await router.push(cameFrom)
  await router.push(path)
  await router.isReady()
  const w = mount(MessagesView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms)
  await flushPromises()
}

describe('the list', () => {
  it('shows the kurum name, the course, "Siz: ", the time and the unread badge for a user', async () => {
    vi.mocked(userChatApi.list).mockResolvedValue(
      paged([uconv({ id: 'a', unreadCount: 3, lastMessage: last('PROVIDER', 'Salı gelin') }), uconv({ id: 'b', providerName: 'Başka Kulüp' })]) as never,
    )
    const { w } = await mountAt('/messages')
    const rows = w.findAll('[data-test=conversation]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.find('[data-test=name]').text()).toBe('Demo Kulüp')
    expect(rows[0]!.find('[data-test=course]').text()).toBe('Kız Voleybol Okulu')
    expect(rows[0]!.find('[data-test=preview]').text()).toBe('Salı gelin')
    expect(rows[0]!.find('[data-test=unread]').text()).toBe('3')
    expect(rows[1]!.find('[data-test=preview]').text()).toBe('Siz: Merhaba')
    expect(rows[1]!.find('[data-test=unread]').exists()).toBe(false)
    expect(rows[0]!.find('a').attributes('href')).toBe('/messages/a')
    expect(w.find('[data-test=sort]').exists()).toBe(false)
    w.unmount()
  })

  it('shows the user a sentence and "Kurs ara" when there is nothing', async () => {
    vi.mocked(userChatApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountAt('/messages')
    expect(w.find('[data-test=list-empty]').text()).toContain('Henüz mesajınız yok. Bir kursun ya da kurumun sayfasından yazabilirsiniz.')
    expect(w.find('[data-test=list-empty] a').attributes('href')).toBe('/courses')
    w.unmount()
  })

  it('shows the kurum the user name, a sort in the address and the applications link when empty', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    vi.mocked(providerChatApi.list).mockResolvedValue(paged([pconv({ lastMessage: last('PROVIDER', 'Tamam') })]) as never)
    const { w, router } = await mountAt('/panel/messages?sort=NAME_ASC')
    expect(providerChatApi.list).toHaveBeenCalledWith('p1', 'NAME_ASC', 0)
    expect(w.find('[data-test=name]').text()).toBe('Elif Kaya')
    expect(w.find('[data-test=preview]').text()).toBe('Siz: Tamam')
    expect((w.find('[data-test=sort]').element as HTMLSelectElement).value).toBe('NAME_ASC')
    // no visible "Sırala": the select keeps its name for screen readers only
    expect(w.get('[data-test=sort]').attributes('aria-label')).toBe(t.chat.sortLabel)
    expect(w.find('.sort span').exists()).toBe(false)
    expect(w.find('label.sort').exists()).toBe(false)
    expect(w.findAll('[data-test=sort] option').map((o) => o.text())).toEqual(['En yeni', 'En eski', 'İsme göre (A–Z)', 'İsme göre (Z–A)'])
    expect(w.find('[data-test=conversation] a').attributes('href')).toBe('/panel/messages/cv1?sort=NAME_ASC')

    await w.find('[data-test=sort]').setValue('OLDEST')
    await flushPromises()
    expect(router.currentRoute.value.query.sort).toBe('OLDEST')
    expect(providerChatApi.list).toHaveBeenLastCalledWith('p1', 'OLDEST', 0)
    await w.find('[data-test=sort]').setValue('NEWEST')
    await flushPromises()
    expect(router.currentRoute.value.query.sort).toBeUndefined()

    vi.mocked(providerChatApi.list).mockResolvedValue(paged([]) as never)
    await w.find('[data-test=sort]').setValue('NAME_DESC')
    await flushPromises()
    expect(w.find('[data-test=list-empty]').text()).toContain('Henüz mesaj yok. Başvuranlara Başvurular sayfasından yazabilirsiniz.')
    expect(w.find('[data-test=list-empty] a').attributes('href')).toBe('/panel/applications')
    w.unmount()
  })

  it('loads the next page with "Daha fazla göster"', async () => {
    vi.mocked(userChatApi.list).mockResolvedValueOnce(paged([uconv({ id: 'a' })], 2) as never)
    const { w } = await mountAt('/messages')
    vi.mocked(userChatApi.list).mockResolvedValueOnce(paged([uconv({ id: 'b' })], 2) as never)
    await w.find('[data-test=more]').trigger('click')
    await flushPromises()
    expect(userChatApi.list).toHaveBeenLastCalledWith('acc-1', 1)
    expect(w.findAll('[data-test=conversation]')).toHaveLength(2)
    expect(w.find('[data-test=more]').exists()).toBe(false)
    w.unmount()
  })

  it('refreshes every 30 seconds', async () => {
    const { w } = await mountAt('/messages')
    expect(userChatApi.list).toHaveBeenCalledTimes(1)
    await tick(30_000)
    expect(userChatApi.list).toHaveBeenCalledTimes(2)
    w.unmount()
  })
})

describe('the thread', () => {
  it('shows the oldest message first, own ones on the right, text only, and marks it read', async () => {
    vi.mocked(userChatApi.get).mockResolvedValue(uconv({ unreadCount: 2 }))
    vi.mocked(userChatApi.messages).mockResolvedValue(
      msgPage([
        message('1', { createdAt: '2026-12-01T10:00:00Z', body: '<b>kalın</b>\nikinci satır' }),
        message('2', { own: true, side: 'USER', createdAt: ago(1), body: 'Evet' }),
      ]),
    )
    const { w } = await mountAt('/messages/cv1')
    expect(userChatApi.messages).toHaveBeenCalledWith('acc-1', 'cv1', { size: 30 })
    expect(w.find('[data-test=thread-name]').text()).toBe('Demo Kulüp')
    expect(w.find('[data-test=thread-course]').text()).toBe('Kız Voleybol Okulu')
    const items = w.findAll('[data-test=message]')
    expect(items.map((i) => i.find('[data-test=body]').text())).toEqual(['<b>kalın</b>\nikinci satır', 'Evet'])
    expect(items[0]!.find('[data-test=body]').element.innerHTML).not.toContain('<b>')
    expect(items[1]!.classes()).toContain('own')
    expect(items[0]!.classes()).toContain('other')
    expect(w.findAll('[data-test=day]').map((d) => d.text())).toEqual(['1 Aralık 2026', 'Bugün'])
    expect(userChatApi.markRead).toHaveBeenCalledWith('acc-1', 'cv1')
    expect(unread.refresh).toHaveBeenCalled()
    // the list row went to 0 unread too
    w.unmount()
  })

  it('clears the unread badge of the row after reading', async () => {
    vi.mocked(userChatApi.list).mockResolvedValue(paged([uconv({ unreadCount: 2 })]) as never)
    vi.mocked(userChatApi.get).mockResolvedValue(uconv({ unreadCount: 2 }))
    const { w } = await mountAt('/messages/cv1')
    expect(w.find('[data-test=unread]').exists()).toBe(false)
    w.unmount()
  })

  it('does not call markRead when nothing is unread', async () => {
    const { w } = await mountAt('/messages/cv1')
    expect(userChatApi.markRead).not.toHaveBeenCalled()
    w.unmount()
  })

  it('loads older messages with before=<first id> and keeps what is there', async () => {
    vi.mocked(userChatApi.messages).mockResolvedValueOnce(msgPage([message('5'), message('6')], true))
    const { w } = await mountAt('/messages/cv1')
    vi.mocked(userChatApi.messages).mockResolvedValueOnce(msgPage([message('3'), message('4')], false))
    await w.find('[data-test=older]').trigger('click')
    await flushPromises()
    expect(userChatApi.messages).toHaveBeenLastCalledWith('acc-1', 'cv1', { before: '5', size: 30 })
    expect(w.findAll('[data-test=body]').map((b) => b.text())).toEqual(['Mesaj 3', 'Mesaj 4', 'Mesaj 5', 'Mesaj 6'])
    expect(w.find('[data-test=older]').exists()).toBe(false)
    w.unmount()
  })

  it('polls after=<last id> every 10 seconds, appends, marks read for the other side, and stops while hidden', async () => {
    const { w } = await mountAt('/messages/cv1')
    vi.mocked(userChatApi.messages).mockResolvedValueOnce(msgPage([message('3')]))
    await tick(10_000)
    expect(userChatApi.messages).toHaveBeenLastCalledWith('acc-1', 'cv1', { after: '2', size: 30 })
    expect(w.findAll('[data-test=body]').map((b) => b.text())).toEqual(['Mesaj 1', 'Evet', 'Mesaj 3'])
    expect(userChatApi.markRead).toHaveBeenCalledTimes(1)

    const calls = vi.mocked(userChatApi.messages).mock.calls.length
    setHidden(true)
    vi.mocked(userChatApi.messages).mockResolvedValue(msgPage([]))
    await tick(30_000)
    expect(userChatApi.messages).toHaveBeenCalledTimes(calls)

    w.unmount()
    setHidden(false)
    await tick(30_000)
    expect(userChatApi.messages).toHaveBeenCalledTimes(calls)
  })

  it('a polled step line updates the list row without marking read', async () => {
    const { w } = await mountAt('/messages/cv1')
    const step = message('3', { kind: 'APPLICATION_EVENT', body: null, senderName: null, side: 'PROVIDER', event: { applicationId: 'a1', status: 'ACCEPTED', courseId: 'c1', courseName: 'Kız Voleybol', tryoutAt: null, tryoutPlace: null } })
    vi.mocked(userChatApi.messages).mockResolvedValueOnce(msgPage([step]))
    await tick(10_000)
    expect(w.find('[data-test=preview]').text()).toContain('kabul edildi')
    expect(userChatApi.markRead).not.toHaveBeenCalled()
    w.unmount()
  })

  it('does not mark read when only our own message arrives', async () => {
    const { w } = await mountAt('/messages/cv1')
    vi.mocked(userChatApi.messages).mockResolvedValueOnce(msgPage([message('3', { own: true, side: 'USER' })]))
    await tick(10_000)
    expect(userChatApi.markRead).not.toHaveBeenCalled()
    w.unmount()
  })

  it('says so when the conversation is not found', async () => {
    vi.mocked(userChatApi.get).mockRejectedValue(new ApiError(404, 'CONVERSATION_NOT_FOUND', ''))
    vi.mocked(userChatApi.messages).mockRejectedValue(new ApiError(404, 'CONVERSATION_NOT_FOUND', ''))
    const { w } = await mountAt('/messages/zzz')
    expect(w.find('[data-test=notfound]').text()).toContain('Bu konuşma bulunamadı.')
    w.unmount()
  })

  it('the kurum side reads with the provider id and shows the user name', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    const { w } = await mountAt('/panel/messages/cv1')
    expect(providerChatApi.messages).toHaveBeenCalledWith('p1', 'cv1', { size: 30 })
    expect(w.find('[data-test=thread-name]').text()).toBe('Elif Kaya')
    w.unmount()
  })
})

describe('the composer', () => {
  it('sends on Enter, not on Shift+Enter, trimmed, and appends the answer', async () => {
    vi.mocked(userChatApi.send).mockResolvedValue(message('3', { own: true, side: 'USER', body: 'Teşekkürler' }))
    const { w } = await mountAt('/messages/cv1')
    const box = w.find('[data-test=composer-box]')
    await box.setValue('  Teşekkürler  ')
    await box.trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(userChatApi.send).not.toHaveBeenCalled()
    await box.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(userChatApi.send).toHaveBeenCalledWith('acc-1', 'cv1', 'Teşekkürler')
    expect(w.findAll('[data-test=body]').at(-1)!.text()).toBe('Teşekkürler')
    expect((box.element as HTMLTextAreaElement).value).toBe('')
    w.unmount()
  })

  it('moves the row to the top of the list after sending (newest sort), and only updates it for other sorts', async () => {
    const rows = [uconv({ id: 'cv2', providerName: 'Başka Kulüp' }), uconv({ id: 'cv1' })]
    vi.mocked(userChatApi.list).mockResolvedValue(paged(rows) as never)
    vi.mocked(userChatApi.send).mockResolvedValue(message('3', { own: true, side: 'USER', body: 'Selam' }))
    const { w } = await mountAt('/messages/cv1')
    const names = () => w.findAll('[data-test=conversation] [data-test=name]').map((n) => n.text())
    expect(names()).toEqual(['Başka Kulüp', 'Demo Kulüp'])
    await w.find('[data-test=composer-box]').setValue('Selam')
    await w.find('[data-test=composer-box]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(names()).toEqual(['Demo Kulüp', 'Başka Kulüp'])
    expect(w.findAll('[data-test=conversation] [data-test=preview]')[0]!.text()).toBe('Siz: Selam')
    w.unmount()
  })

  it('keeps the row where it is for the A-Z sort', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    vi.mocked(providerChatApi.list).mockResolvedValue(paged([pconv({ id: 'cv2', userFirstName: 'Ali' }), pconv({ id: 'cv1' })]) as never)
    vi.mocked(providerChatApi.send).mockResolvedValue(message('3', { own: true, side: 'PROVIDER', body: 'Selam' }))
    const { w } = await mountAt('/panel/messages/cv1?sort=NAME_ASC')
    await w.find('[data-test=composer-box]').setValue('Selam')
    await w.find('[data-test=composer-box]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(w.findAll('[data-test=conversation] [data-test=name]').map((n) => n.text())).toEqual(['Ali Kaya', 'Elif Kaya'])
    expect(w.findAll('[data-test=conversation] [data-test=preview]')[1]!.text()).toBe('Siz: Selam')
    w.unmount()
  })

  it('sends with the button, and does not send an empty or too long text', async () => {
    const { w } = await mountAt('/messages/cv1')
    const box = w.find('[data-test=composer-box]')
    await box.setValue('   ')
    await w.find('[data-test=composer-send]').trigger('click')
    expect(w.find('[data-test=composer-error]').text()).toBe('Bir mesaj yazın.')
    await box.setValue('a'.repeat(2001))
    expect(w.find('[data-test=composer-left]').text()).toBe('En çok 2000 karakter yazabilirsiniz.')
    await w.find('[data-test=composer-send]').trigger('submit')
    expect(w.find('[data-test=composer-error]').text()).toBe('En çok 2000 karakter yazabilirsiniz.')
    expect(userChatApi.send).not.toHaveBeenCalled()
    await box.setValue('a'.repeat(1950))
    expect(w.find('[data-test=composer-left]').text()).toBe('50 karakter kaldı')
    w.unmount()
  })

  it('is off while sending and keeps the text when the send fails', async () => {
    let fail!: (e: unknown) => void
    vi.mocked(userChatApi.send).mockReturnValue(new Promise((_, rej) => (fail = rej)) as never)
    const { w } = await mountAt('/messages/cv1')
    const box = w.find('[data-test=composer-box]')
    await box.setValue('Merhaba')
    await box.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(w.find('[data-test=composer-send]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-test=composer-send]').attributes('aria-label')).toBe('Gönderiliyor…')
    fail(new ApiError(429, 'TOO_MANY_REQUESTS', ''))
    await flushPromises()
    expect(w.text()).toContain('Çok hızlı mesaj gönderiyorsunuz.')
    expect((box.element as HTMLTextAreaElement).value).toBe('Merhaba')
    w.unmount()
  })

  it('says a refused send in words and reads the conversation again', async () => {
    vi.mocked(userChatApi.send).mockRejectedValue(new ApiError(409, 'CONVERSATION_BLOCKED', ''))
    const { w } = await mountAt('/messages/cv1')
    vi.mocked(userChatApi.get).mockResolvedValue(uconv({ canSend: false }))
    await w.find('[data-test=composer-box]').setValue('Merhaba')
    await w.find('[data-test=composer-box]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(w.text()).toContain('Bu konuşmada şu an mesaj gönderilemiyor.')
    expect(w.findComponent(MessageComposer).exists()).toBe(false)
    expect(w.find('[data-test=blocked]').exists()).toBe(true)
    w.unmount()
  })
})

describe('blocking', () => {
  it('shows a calm note without a composer when the other side blocked, and never says who', async () => {
    vi.mocked(userChatApi.get).mockResolvedValue(uconv({ canSend: false, blockedByMe: false }))
    const { w } = await mountAt('/messages/cv1')
    expect(w.findComponent(MessageComposer).exists()).toBe(false)
    expect(w.find('[data-test=blocked]').text()).toBe('Bu konuşmada şu an mesaj gönderilemiyor.')
    expect(w.find('[data-test=unblock]').exists()).toBe(false)
    expect(w.find('[data-test=block]').exists()).toBe(true)
    w.unmount()
  })

  it('offers "Engeli kaldır" when we blocked, and unblocking brings the composer back', async () => {
    vi.mocked(userChatApi.get).mockResolvedValue(uconv({ canSend: false, blockedByMe: true }))
    vi.mocked(userChatApi.unblock).mockResolvedValue(uconv())
    const { w } = await mountAt('/messages/cv1')
    expect(w.find('[data-test=blocked]').text()).toContain('Bu konuşmayı engellediniz.')
    expect(w.find('[data-test=block]').exists()).toBe(false)
    await w.find('[data-test=unblock]').trigger('click')
    await flushPromises()
    expect(userChatApi.unblock).toHaveBeenCalledWith('acc-1', 'cv1')
    expect(w.findComponent(MessageComposer).exists()).toBe(true)
    w.unmount()
  })

  it('asks before blocking, and blocks when confirmed', async () => {
    vi.mocked(userChatApi.block).mockResolvedValue(uconv({ canSend: false, blockedByMe: true }))
    const { w } = await mountAt('/messages/cv1')
    await w.find('[data-test=block]').trigger('click')
    const dialog = w.find('dialog.confirm')
    expect(dialog.attributes('open')).toBeDefined()
    expect(dialog.text()).toContain('Engellerseniz karşı taraf size mesaj yazamaz')
    expect(dialog.text()).not.toContain('Bu işlem geri alınamaz.')
    expect(userChatApi.block).not.toHaveBeenCalled()
    await dialog.find('button.danger').trigger('click')
    await flushPromises()
    expect(userChatApi.block).toHaveBeenCalledWith('acc-1', 'cv1')
    expect(w.find('[data-test=unblock]').exists()).toBe(true)
    w.unmount()
  })
})

describe('reporting a message', () => {
  it('offers "Şikayet et" on the other side\'s messages only, and opens the dialog for that message', async () => {
    const { w } = await mountAt('/messages/cv1')
    const items = w.findAll('[data-test=message]')
    expect(items[0]!.find('[data-test=report]').exists()).toBe(true)
    expect(items[1]!.find('[data-test=report]').exists()).toBe(false)
    const dialog = w.findComponent(ReportDialog)
    expect(dialog.props('open')).toBe(false)
    await items[0]!.find('[data-test=report]').trigger('click')
    expect(dialog.props()).toMatchObject({ open: true, targetType: 'MESSAGE', targetId: '1' })
    dialog.vm.$emit('done')
    await flushPromises()
    expect(dialog.props('open')).toBe(false)
    expect(w.text()).toContain('Şikayetiniz alındı.')
    w.unmount()
  })
})

describe('the thread page', () => {
  it('has a paper-plane send button inside the text box, named "Gönder"', async () => {
    const { w } = await mountAt('/messages/cv1')
    const send = w.find('[data-test=composer-send]')
    expect(send.attributes('aria-label')).toBe('Gönder')
    expect(send.text()).toBe('')
    expect(send.element.closest('.box-wrap')?.querySelector('textarea')).not.toBeNull()
    w.unmount()
  })

  it('the text box is one growing row (equal padding above and below) and the send icon is a bare button', async () => {
    const { w } = await mountAt('/messages/cv1')
    expect(w.get('[data-test=composer-box]').attributes('rows')).toBe('1')
    expect(w.get('[data-test=composer-send]').classes()).toEqual(['send'])
    w.unmount()
  })

  it('"Şikayet et" is a red flag icon button with a title and an aria-label', async () => {
    const { w } = await mountAt('/messages/cv1')
    const report = w.find('[data-test=report]')
    expect(report.attributes('title')).toBe('Şikayet et')
    expect(report.attributes('aria-label')).toBe('Şikayet et')
    expect(report.text()).toBe('')
    w.unmount()
  })

  it('"Engelle" is the red (danger) kind of button', async () => {
    const { w } = await mountAt('/messages/cv1')
    expect(w.find('[data-test=block]').classes()).toContain('danger')
    w.unmount()
  })

  it('the kurum name and the course name in the header are links', async () => {
    const { w } = await mountAt('/messages/cv1')
    expect(w.find('[data-test=thread-provider-link]').attributes('href')).toBe('/providers/p1')
    expect(w.find('[data-test=thread-course-link]').attributes('href')).toBe('/courses/c1')
    w.unmount()
  })

  it('the kurum side has no such links (its other side is a person)', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    const { w } = await mountAt('/panel/messages/cv1')
    expect(w.find('[data-test=thread-provider-link]').exists()).toBe(false)
    expect(w.find('[data-test=thread-course-link]').exists()).toBe(false)
    w.unmount()
  })

  it('has a way back to Mesajlar, or to the page the person came from', async () => {
    const plain = await mountAt('/messages/cv1')
    const back = plain.w.find('[data-test=back]')
    expect(back.text()).toContain('Mesajlar')
    expect(back.attributes('href')).toBe('/messages')
    plain.w.unmount()

    const fromApp = await mountAt('/messages/cv1', '/applications/a1')
    expect(fromApp.w.find('[data-test=back]').attributes('href')).toBe('/applications/a1')
    expect(fromApp.w.find('[data-test=back]').text()).toContain('Geri dön')
    fromApp.w.unmount()
  })
})

describe('Yeni mesaj', () => {
  async function mountNew(path: string) {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/messages/new', component: NewMessageView },
        { path: '/messages/:id', name: 'message', component: page },
        { path: '/messages', component: page },
        { path: '/courses', component: page },
      ],
    })
    await router.push(path)
    await router.isReady()
    const w = mount(NewMessageView, { global: { plugins: [router] } })
    await flushPromises()
    return { w, router }
  }
  const publicProvider = { id: 'p1', name: 'Demo Kulüp' }

  beforeEach(() => {
    vi.mocked(searchApi.provider).mockResolvedValue(publicProvider as never)
    vi.mocked(searchApi.course).mockResolvedValue({ id: 'c1', name: 'Kız Voleybol Okulu', provider: { id: 'p1', name: 'Demo Kulüp' } } as never)
  })

  it('names the kurum and the course, starts the thread and goes to it', async () => {
    vi.mocked(userChatApi.start).mockResolvedValue(uconv({ id: 'cv9' }))
    const { w, router } = await mountNew('/messages/new?providerId=p1&courseId=c1')
    expect(w.find('[data-test=to-name]').text()).toBe('Demo Kulüp')
    expect(w.find('[data-test=to-course]').text()).toContain('Kız Voleybol Okulu')
    await w.find('[data-test=new-body]').setValue('  Merhaba  ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(userChatApi.start).toHaveBeenCalledWith('acc-1', { providerId: 'p1', courseId: 'c1', body: 'Merhaba' })
    expect(router.currentRoute.value.path).toBe('/messages/cv9')
    expect(router.currentRoute.value.fullPath).not.toContain('Merhaba')
  })

  it('works without a course', async () => {
    vi.mocked(userChatApi.start).mockResolvedValue(uconv({ id: 'cv9' }))
    const { w } = await mountNew('/messages/new?providerId=p1')
    expect(w.find('[data-test=to-course]').exists()).toBe(false)
    await w.find('[data-test=new-body]').setValue('Merhaba')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(userChatApi.start).toHaveBeenCalledWith('acc-1', { providerId: 'p1', courseId: null, body: 'Merhaba' })
  })

  it('does not send an empty text', async () => {
    const { w } = await mountNew('/messages/new?providerId=p1')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=new-error]').text()).toBe('Bir mesaj yazın.')
    expect(userChatApi.start).not.toHaveBeenCalled()
  })

  it.each([
    ['PROVIDER_NOT_FOUND', 404, 'Bu kuruma mesaj gönderilemiyor.'],
    ['COURSE_NOT_FOUND', 404, 'Bu kurs için mesaj gönderilemiyor.'],
    ['OWN_PROVIDER', 409, 'Yönettiğiniz kuruma mesaj gönderemezsiniz.'],
    ['CONVERSATION_BLOCKED', 409, 'Bu konuşmada şu an mesaj gönderilemiyor.'],
    ['CHAT_START_LIMIT_REACHED', 429, 'Bugün çok fazla yeni konuşma başlattınız.'],
    ['TOO_MANY_REQUESTS', 429, 'Çok hızlı mesaj gönderiyorsunuz.'],
    ['CONVERSATION_EXISTS', 409, 'Lütfen tekrar deneyin.'],
  ])('says %s in words', async (code, status, words) => {
    vi.mocked(userChatApi.start).mockRejectedValue(new ApiError(status, code, ''))
    const { w, router } = await mountNew('/messages/new?providerId=p1')
    await w.find('[data-test=new-body]').setValue('Merhaba')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(words)
    expect(router.currentRoute.value.path).toBe('/messages/new')
    expect((w.find('[data-test=new-body]').element as HTMLTextAreaElement).value).toBe('Merhaba')
  })

  it('says a kurum that cannot be messaged', async () => {
    vi.mocked(searchApi.provider).mockRejectedValue(new ApiError(404, 'PROVIDER_NOT_FOUND', ''))
    const { w } = await mountNew('/messages/new?providerId=zzz')
    expect(w.text()).toContain('Bu kuruma mesaj gönderilemiyor.')
    expect(w.find('form').exists()).toBe(false)
  })

  it('without a providerId gives a note and a link to Kurs ara', async () => {
    const { w } = await mountNew('/messages/new')
    expect(w.find('[data-test=missing]').text()).toContain('Mesaj yazmak için bir kursun ya da kurumun sayfasından başlayın.')
    expect(w.find('[data-test=missing] a').attributes('href')).toBe('/courses')
    expect(searchApi.provider).not.toHaveBeenCalled()
  })
})

describe('Design 3.0 (the user pages only)', () => {
  it('the user routes opt in with design3 and the pages wrap themselves in .d3-theme with the band', async () => {
    const src = readFileSync(resolve(__dirname, '../../router/index.ts'), 'utf8')
    const line = (name: string) => src.split(/\r?\n/).find((l) => l.includes(`name: '${name}'`)) ?? ''
    for (const name of ['messages', 'messageNew', 'message']) expect(line(name)).toContain('design3: true')
    for (const name of ['panelMessages', 'panelMessage']) expect(line(name)).not.toContain('design3')
    const { w } = await mountAt('/messages')
    expect(w.find('.d3-theme.d3-page').exists()).toBe(true)
    expect(w.find('.band h1').text()).toBe('Mesajlar')
    w.unmount()
  })

  it('the kurum panel renders without .d3-theme and without the band', async () => {
    const { w } = await mountAt('/panel/messages')
    expect(w.find('.d3-theme').exists()).toBe(false)
    expect(w.find('.band').exists()).toBe(false)
    w.unmount()
  })
})
