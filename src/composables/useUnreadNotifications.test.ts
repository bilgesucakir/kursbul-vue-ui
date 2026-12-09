import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { notificationApi } from '@/api/courseSpace'
import SiteHeader from '@/components/SiteHeader.vue'
import { session } from '@/auth/session'
import { setLang } from '@/i18n'
import { POLL_MS, unread, useUnreadNotifications } from './useUnreadNotifications'

// Never a real server: the API modules are replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn() },
}))
vi.mock('@/api/courseSpace', () => ({ notificationApi: { unreadCount: vi.fn() } }))

setLang('tr')

const page = { template: '<div />' }
const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      { path: '/notifications', component: page },
      { path: '/courses', component: page },
      { path: '/panel/notifications', component: page },
    ],
  })

const setVisibility = (state: 'visible' | 'hidden') => Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })

const Host = defineComponent({
  setup() {
    useUnreadNotifications()
    return () => h('div')
  },
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  setVisibility('visible')
  session.state.accountId = 'acc-1'
  session.state.emailVerified = true
  session.state.accountType = 'USER'
  unread.reset()
  vi.mocked(notificationApi.unreadCount).mockResolvedValue({ unread: 3 })
})

const mounted: { unmount(): void }[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  setVisibility('visible')
})

async function mountHost() {
  const router = makeRouter()
  await router.push('/')
  await router.isReady()
  const w = mount(Host, { global: { plugins: [router] } })
  mounted.push(w)
  await flushPromises()
  return { w, router }
}

describe('the unread count', () => {
  it('is read when a verified account is signed in', async () => {
    await mountHost()
    expect(notificationApi.unreadCount).toHaveBeenCalledWith('acc-1')
    expect(unread.state.count).toBe(3)
  })

  it('is read again on every route change', async () => {
    const { router } = await mountHost()
    vi.mocked(notificationApi.unreadCount).mockClear()
    await router.push('/courses')
    await flushPromises()
    expect(notificationApi.unreadCount).toHaveBeenCalledTimes(1)
  })

  it('is read every 60 seconds while the tab is visible, and not while it is hidden', async () => {
    await mountHost()
    vi.mocked(notificationApi.unreadCount).mockClear()
    await vi.advanceTimersByTimeAsync(POLL_MS)
    expect(notificationApi.unreadCount).toHaveBeenCalledTimes(1)
    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(POLL_MS * 2)
    expect(notificationApi.unreadCount).toHaveBeenCalledTimes(1)
    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(notificationApi.unreadCount).toHaveBeenCalledTimes(2)
  })

  it('is cleared and stops reading on sign-out', async () => {
    await mountHost()
    expect(unread.state.count).toBe(3)
    vi.mocked(notificationApi.unreadCount).mockClear()
    session.state.accountId = null
    await flushPromises()
    expect(unread.state.count).toBe(0)
    await vi.advanceTimersByTimeAsync(POLL_MS * 2)
    expect(notificationApi.unreadCount).not.toHaveBeenCalled()
  })

  it('does not read for an account that is not verified yet', async () => {
    session.state.emailVerified = false
    await mountHost()
    expect(notificationApi.unreadCount).not.toHaveBeenCalled()
  })

  it('keeps the last number when a read fails', async () => {
    await mountHost()
    vi.mocked(notificationApi.unreadCount).mockRejectedValue(new Error('x'))
    await unread.refresh()
    expect(unread.state.count).toBe(3)
  })
})

describe('the bell in the header', () => {
  async function mountHeader() {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(SiteHeader, { global: { plugins: [router] } })
    mounted.push(w)
    await flushPromises()
    return w
  }

  it('has a label with the unread count and a badge', async () => {
    const w = await mountHeader()
    const bell = w.find('[data-test=bell]')
    expect(bell.attributes('aria-label')).toBe('Bildirimler, 3 okunmamış')
    expect(bell.attributes('href')).toBe('/notifications')
    expect(w.find('[data-test=bell-count]').text()).toBe('3')
  })

  it('has no badge and a plain label when nothing is unread', async () => {
    vi.mocked(notificationApi.unreadCount).mockResolvedValue({ unread: 0 })
    const w = await mountHeader()
    expect(w.find('[data-test=bell]').attributes('aria-label')).toBe('Bildirimler')
    expect(w.find('[data-test=bell-count]').exists()).toBe(false)
  })

  it('shows 99+ for a large count', async () => {
    vi.mocked(notificationApi.unreadCount).mockResolvedValue({ unread: 240 })
    const w = await mountHeader()
    expect(w.find('[data-test=bell-count]').text()).toBe('99+')
  })

  it('goes to the panel inbox for a provider manager', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    const w = await mountHeader()
    expect(w.find('[data-test=bell]').attributes('href')).toBe('/panel/notifications')
  })

  it('is not there when nobody is signed in', async () => {
    session.state.accountId = null
    const w = await mountHeader()
    expect(w.find('[data-test=bell]').exists()).toBe(false)
  })
})
