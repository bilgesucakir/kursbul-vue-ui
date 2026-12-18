import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { providerChatApi } from '@/api/chat'
import { searchApi } from '@/api/search'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import MessageEntry from './MessageEntry.vue'
import ProviderMessageDialog from './ProviderMessageDialog.vue'
import ReportLink from './ReportLink.vue'

// Never a real server.
vi.mock('@/api/chat', async (orig) => ({
  ...(await orig<typeof import('@/api/chat')>()),
  providerChatApi: { startFromApplication: vi.fn() },
  reportApi: { create: vi.fn() },
}))
vi.mock('@/api/search', () => ({ searchApi: { course: vi.fn() } }))
vi.mock('@/search/saved', async () => {
  const { computed } = await import('vue')
  const { session: s } = await import('@/auth/session')
  return {
    savedCourses: { ensureLoaded: vi.fn() },
    heartMode: computed(() => {
      if (!s.isAuthenticated.value) return 'login'
      const type = s.state.accountType
      if (type === null) return 'wait'
      if (type !== 'USER') return 'none'
      return s.isVerified.value ? 'save' : 'verify'
    }),
  }
})

setLang('tr')

HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }
function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/login', '/verify-email', '/messages/new', '/panel/messages/:id'].map((path) => ({ path, component: page })),
  })
}
async function mountWith<T>(comp: T, props: Record<string, unknown>) {
  const router = makeRouter()
  await router.push('/')
  await router.isReady()
  const w = mount(comp as never, { props: props as never, global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

function as(type: 'USER' | 'PROVIDER_MANAGER' | null, verified = true) {
  session.state.accountId = type ? 'acc1' : null
  session.state.accountType = type
  session.state.emailVerified = verified
}

beforeEach(() => {
  vi.clearAllMocks()
  as(null)
})

describe('MessageEntry', () => {
  it('goes to the new message with the kurum and the course for a verified user', async () => {
    as('USER')
    const { w } = await mountWith(MessageEntry, { providerId: 'p1', courseId: 'c1' })
    const a = w.find('[data-test=message-entry]')
    expect(a.text()).toBe(t.chatEntry.message)
    expect(a.attributes('href')).toBe('/messages/new?providerId=p1&courseId=c1')
  })

  it('leaves the course out on a kurum page', async () => {
    as('USER')
    const { w } = await mountWith(MessageEntry, { providerId: 'p1' })
    expect(w.find('[data-test=message-entry]').attributes('href')).toBe('/messages/new?providerId=p1')
  })

  it('signed out: asks to sign in; Vazgeç stays, Giriş yap goes to sign-in and back to the new message', async () => {
    const { w, router } = await mountWith(MessageEntry, { providerId: 'p1', courseId: 'c1' })
    await w.get('[data-test=message-entry]').trigger('click')
    expect(w.get('dialog[open]').text()).toContain(t.signInPrompt.message)
    await w.get('dialog[open]').findAll('button').find((b) => b.text() === t.dialog.cancel)!.trigger('click')
    expect(w.find('dialog[open]').exists()).toBe(false)
    expect(router.currentRoute.value.path).toBe('/')
    await w.get('[data-test=message-entry]').trigger('click')
    await w.get('dialog[open] [data-test=confirm]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.redirect).toBe('/messages/new?providerId=p1&courseId=c1')
  })

  it('sends an unverified user to the verification page', async () => {
    as('USER', false)
    const { w } = await mountWith(MessageEntry, { providerId: 'p1' })
    expect(w.find('[data-test=message-entry]').attributes('href')).toBe('/verify-email')
  })

  it('shows nothing for a kurum account', async () => {
    as('PROVIDER_MANAGER')
    const { w } = await mountWith(MessageEntry, { providerId: 'p1' })
    expect(w.find('[data-test=message-entry]').exists()).toBe(false)
  })

  it('reads the kurum from the public course when only the course is known', async () => {
    as('USER')
    vi.mocked(searchApi.course).mockResolvedValue({ provider: { id: 'p9', name: 'X', type: 'CLUB' } } as never)
    const { w } = await mountWith(MessageEntry, { courseId: 'c7' })
    expect(searchApi.course).toHaveBeenCalledWith('c7')
    expect(w.find('[data-test=message-entry]').attributes('href')).toBe('/messages/new?providerId=p9&courseId=c7')
  })

  it('leaves the button out when the course cannot be read', async () => {
    as('USER')
    vi.mocked(searchApi.course).mockRejectedValue(new ApiError(404, 'NOT_FOUND', ''))
    const { w } = await mountWith(MessageEntry, { courseId: 'c7' })
    expect(w.find('[data-test=message-entry]').exists()).toBe(false)
  })
})

describe('ReportLink', () => {
  it('is not shown signed out or unverified', async () => {
    expect((await mountWith(ReportLink, { targetType: 'COURSE', targetId: 'c1' })).w.find('[data-test=report-open]').exists()).toBe(false)
    as('USER', false)
    expect((await mountWith(ReportLink, { targetType: 'COURSE', targetId: 'c1' })).w.find('[data-test=report-open]').exists()).toBe(false)
  })

  it('opens the report dialog for the target and says sent when done', async () => {
    as('USER')
    const { reportApi } = await import('@/api/chat')
    vi.mocked(reportApi.create).mockResolvedValue({} as never)
    const { w } = await mountWith(ReportLink, { targetType: 'PROVIDER', targetId: 'p1' })
    const btn = w.find('[data-test=report-open]')
    expect(btn.text()).toBe(t.report.action) // a soft red button with the flag and the word
    expect(btn.classes()).toEqual(expect.arrayContaining(['btn', 'flag']))
    expect(btn.find('svg').exists()).toBe(true)
    await btn.trigger('click')
    expect(w.find('dialog').attributes('open')).toBeDefined()
    expect(w.find('h2').text()).toBe(t.report.titles.PROVIDER)
    await w.find('[data-test=report-reason]').setValue('Yanıltıcı bilgi')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(reportApi.create).toHaveBeenCalledWith('acc1', { targetType: 'PROVIDER', targetId: 'p1', reason: 'Yanıltıcı bilgi' })
    expect(w.emitted('sent')).toHaveLength(1)
  })
})

describe('ProviderMessageDialog', () => {
  async function open() {
    return mountWith(ProviderMessageDialog, { open: true, providerId: 'p1', applicationId: 'a1' })
  }

  it('asks for a message first', async () => {
    const { w } = await open()
    await w.find('form').trigger('submit')
    expect(w.find('[data-test=compose-error]').text()).toBe(t.chatEntry.dialog.bodyRequired)
    await w.find('[data-test=compose-body]').setValue('   ')
    await w.find('form').trigger('submit')
    expect(providerChatApi.startFromApplication).not.toHaveBeenCalled()
  })

  it('sends the trimmed text and goes to the thread', async () => {
    vi.mocked(providerChatApi.startFromApplication).mockResolvedValue({ id: 'conv1' } as never)
    const { w, router } = await open()
    await w.find('[data-test=compose-body]').setValue('  Merhaba  ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(providerChatApi.startFromApplication).toHaveBeenCalledWith('p1', 'a1', 'Merhaba')
    expect(router.currentRoute.value.path).toBe('/panel/messages/conv1')
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('says a refusal in words and stays open', async () => {
    vi.mocked(providerChatApi.startFromApplication).mockRejectedValue(new ApiError(409, 'APPLICATION_NOT_ACTIVE', ''))
    const { w, router } = await open()
    await w.find('[data-test=compose-body]').setValue('Merhaba')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=compose-error]').text()).toBe(t.chatEntry.errors.APPLICATION_NOT_ACTIVE)
    expect(router.currentRoute.value.path).toBe('/')
    expect(w.emitted('close')).toBeUndefined()
  })
})
