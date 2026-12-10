import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { ApplicationEvent, ApplicationEventStatus, ChatMessage, UserConversation } from '@/api/chat'
import MessageThread from '@/components/chat/MessageThread.vue'
import ConversationList from '@/components/chat/ConversationList.vue'
import { setLang } from '@/i18n'
import { previewLine, stepLink, stepText } from './helpers'

// Step lines of applications in the thread and the list (mocked data, no API).
setLang('tr')

const STATUSES: ApplicationEventStatus[] = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED']
const ev = (status: ApplicationEventStatus, over: Partial<ApplicationEvent> = {}): ApplicationEvent => ({
  applicationId: 'app-1', status, courseId: 'c1', courseName: 'Kız Voleybol Okulu', tryoutAt: null, tryoutPlace: null, ...over,
})
const stepMsg = (id: string, status: ApplicationEventStatus, over: Partial<ApplicationEvent> = {}): ChatMessage => ({
  id, side: 'USER', own: false, senderName: null, body: null, kind: 'APPLICATION_EVENT', event: ev(status, over), courseId: 'c1', createdAt: '2026-12-10T10:00:00Z',
})

const userWords: Record<ApplicationEventStatus, string> = {
  SUBMITTED: 'Başvurunuz gönderildi', IN_REVIEW: 'Başvurunuz incelemeye alındı', TRYOUT_PENDING: 'Seçmeye çağrıldınız', ACCEPTED: 'Başvurunuz kabul edildi',
  REJECTED: 'Başvurunuz kabul edilmedi', WITHDRAWN: 'Başvurunuzu geri çektiniz', LEFT: 'Kurstan ayrıldınız', REMOVED: 'Kurstan çıkarıldınız', COURSE_DELETED: 'Kurs kaldırıldı',
}
const providerWords: Record<ApplicationEventStatus, string> = {
  SUBMITTED: 'Başvuru gönderildi', IN_REVIEW: 'İncelemeye alındı', TRYOUT_PENDING: 'Seçmeye çağrıldı', ACCEPTED: 'Kabul edildi',
  REJECTED: 'Kabul edilmedi', WITHDRAWN: 'Başvuran geri çekti', LEFT: 'Kurstan ayrıldı', REMOVED: 'Kurstan çıkarıldı', COURSE_DELETED: 'Kurs kaldırıldı',
}

describe('stepText', () => {
  it.each(STATUSES)('%s reads right on both sides', (s) => {
    expect(stepText(ev(s), 'USER')).toContain(userWords[s])
    expect(stepText(ev(s), 'PROVIDER')).toContain(providerWords[s])
    expect(stepText(ev(s), 'USER')).toContain('Kız Voleybol Okulu')
  })
  it('puts the tryout time and place in the line (Istanbul time)', () => {
    const e = ev('TRYOUT_PENDING', { tryoutAt: '2026-12-12T14:00:00Z', tryoutPlace: 'Kadıköy Spor Salonu' })
    expect(stepText(e, 'USER')).toBe('Seçmeye çağrıldınız · 12 Aralık 17:00, Kadıköy Spor Salonu · Kız Voleybol Okulu')
  })
  it('copes with a missing place, course and time', () => {
    expect(stepText(ev('TRYOUT_PENDING', { tryoutAt: '2026-12-12T14:00:00Z', courseName: null }), 'PROVIDER')).toBe('Seçmeye çağrıldı · 12 Aralık 17:00')
    expect(stepText(ev('TRYOUT_PENDING'), 'USER')).toBe('Seçmeye çağrıldınız · Kız Voleybol Okulu')
  })
  it('links to the application page of each side', () => {
    expect(stepLink('app-1', 'USER')).toBe('/applications/app-1')
    expect(stepLink('app-1', 'PROVIDER')).toBe('/panel/applications/app-1')
  })
  it('speaks English too', () => {
    setLang('en')
    expect(stepText(ev('ACCEPTED'), 'USER')).toBe('Your application was accepted · Kız Voleybol Okulu')
    expect(stepText(ev('WITHDRAWN'), 'PROVIDER')).toBe('The applicant withdrew · Kız Voleybol Okulu')
    setLang('tr')
  })
})

const conv: UserConversation = {
  id: 'cv1', providerId: 'p1', providerName: 'Demo Kulüp', courseId: 'c1', courseName: 'Kız Voleybol Okulu', startedBy: 'USER',
  lastMessageAt: new Date().toISOString(), lastMessage: null, lastEvent: null, unreadCount: 0, blockedByMe: false, canSend: true,
} as unknown as UserConversation

async function mountThread(messages: ChatMessage[], viewer: 'USER' | 'PROVIDER') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push('/')
  return mount(MessageThread, { props: { conversation: conv, messages, viewer, hasOlder: false, loadingOlder: false }, global: { plugins: [router] } })
}

describe('the thread', () => {
  it('shows a step line quietly, with time and a link, and no report action', async () => {
    const w = await mountThread([stepMsg('1', 'ACCEPTED')], 'USER')
    expect(w.findAll('[data-test=step]')).toHaveLength(1)
    expect(w.find('[data-test=step-text]').text()).toBe('Başvurunuz kabul edildi · Kız Voleybol Okulu')
    expect(w.find('[data-test=step] [data-test=msg-time]').text()).toMatch(/^\d{2}:\d{2}$/)
    expect(w.find('[data-test=step-link]').attributes('href')).toBe('/applications/app-1')
    expect(w.find('[data-test=message]').exists()).toBe(false)
    expect(w.find('[data-test=report]').exists()).toBe(false)
  })
  it('uses the provider wording and link on the provider side', async () => {
    const w = await mountThread([stepMsg('1', 'WITHDRAWN', { applicationId: 'app-9' })], 'PROVIDER')
    expect(w.find('[data-test=step-text]').text()).toContain('Başvuran geri çekti')
    expect(w.find('[data-test=step-link]').attributes('href')).toBe('/panel/applications/app-9')
  })
  it('renders every status and keeps text messages with their report action', async () => {
    const text: ChatMessage = { id: 't', side: 'PROVIDER', own: false, senderName: 'Demo Kulüp', body: 'Merhaba', kind: 'TEXT', event: null, courseId: null, createdAt: '2026-12-10T09:00:00Z' }
    const old: ChatMessage = { ...text, id: 'o', kind: undefined, createdAt: '2026-12-10T09:30:00Z' }
    const w = await mountThread([text, old, ...STATUSES.map((s, i) => stepMsg(`s${i}`, s))], 'USER')
    expect(w.findAll('[data-test=step]')).toHaveLength(STATUSES.length)
    expect(w.findAll('[data-test=message]')).toHaveLength(2)
    expect(w.findAll('[data-test=report]')).toHaveLength(2)
  })
  it('does not break on a text message with a null body', async () => {
    const odd: ChatMessage = { ...stepMsg('x', 'SUBMITTED'), kind: 'TEXT', event: null }
    const w = await mountThread([odd], 'USER')
    expect(w.find('[data-test=body]').text()).toBe('')
  })
})

describe('the list preview', () => {
  const row = (over: Partial<UserConversation>): UserConversation => ({ ...conv, ...over })
  it('shows the step wording when lastEvent is set, the text otherwise', () => {
    const last = { preview: 'Merhaba', side: 'PROVIDER' as const, createdAt: new Date().toISOString() }
    expect(previewLine(row({ lastMessage: last, lastEvent: { status: 'TRYOUT_PENDING', courseName: 'Kız Voleybol Okulu' } }), 'USER')).toBe('Seçmeye çağrıldınız · Kız Voleybol Okulu')
    expect(previewLine(row({ lastMessage: last, lastEvent: { status: 'REJECTED', courseName: null } }), 'PROVIDER')).toBe('Kabul edilmedi')
    expect(previewLine(row({ lastMessage: last, lastEvent: null }), 'USER')).toBe('Merhaba')
    expect(previewLine(row({ lastMessage: null, lastEvent: null }), 'USER')).toBe('')
  })
  it('renders in the list and keeps the unread badge', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
    await router.push('/')
    const w = mount(ConversationList, {
      props: {
        items: [row({ unreadCount: 2, lastEvent: { status: 'ACCEPTED', courseName: 'Kız Voleybol Okulu' } })], status: 'ready', error: null, activeId: null,
        viewer: 'USER', basePath: '/messages', query: {}, hasMore: false, loadingMore: false, sort: 'NEWEST',
      },
      global: { plugins: [router] },
    })
    expect(w.find('[data-test=preview]').text()).toBe('Başvurunuz kabul edildi · Kız Voleybol Okulu')
    expect(w.find('[data-test=unread]').text()).toBe('2')
  })
})
