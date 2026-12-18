import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ConversationList from '@/components/chat/ConversationList.vue'
import MessageThread from '@/components/chat/MessageThread.vue'
import ProviderLogo from './ProviderLogo.vue'

const logo = { id: 'i1', width: 100, height: 100, urls: { small: 'https://img.test/s.png', medium: 'https://img.test/m.png', large: 'https://img.test/l.png' } }

const conv = (over: Record<string, unknown> = {}) => ({
  id: 'c1', providerId: 'p1', providerName: 'Çankaya Sanat ve Müzik Atölyesi', courseId: null, courseName: null, startedBy: 'USER',
  lastMessageAt: null, lastMessage: null, lastEvent: null, unreadCount: 0, blockedByMe: false, canSend: true, createdAt: '2026-12-01T10:00:00Z', ...over,
})

const stubs = { RouterLink: { template: '<a><slot /></a>' } }

describe('ProviderLogo', () => {
  it('shows the small logo file when there is one', () => {
    const w = mount(ProviderLogo, { props: { name: 'Demo Kulüp', logo } })
    expect(w.get('img').attributes('src')).toBe('https://img.test/s.png')
    expect(w.find('[data-test="provider-initials"]').exists()).toBe(false)
  })

  it('shows the first letters of the first two words without a logo, upper-cased the Turkish way', () => {
    const w = mount(ProviderLogo, { props: { name: 'çankaya Sanat ve Müzik', logo: null } })
    expect(w.find('img').exists()).toBe(false)
    expect(w.get('[data-test="provider-initials"]').text()).toBe('ÇS')
  })

  it('falls back to the initials when the file does not load', async () => {
    const w = mount(ProviderLogo, { props: { name: 'Demo Kulüp', logo } })
    await w.get('img').trigger('error')
    expect(w.get('[data-test="provider-initials"]').text()).toBe('DK')
  })
})

describe('the kurum logo in Mesajlar (user side)', () => {
  const listProps = { status: 'ready' as const, error: null, activeId: null, viewer: 'USER' as const, basePath: '/messages', query: {}, hasMore: false, loadingMore: false, sort: 'NEWEST' as const }

  it('puts the logo, or the initials, before the kurum name in the list', () => {
    const w = mount(ConversationList, { props: { ...listProps, items: [conv({ providerLogo: logo }), conv({ id: 'c2', providerName: 'Başka Kulüp', providerLogo: null })] as never }, global: { stubs } })
    const rows = w.findAll('[data-test="conversation"]')
    expect(rows[0]!.get('img').attributes('src')).toBe('https://img.test/s.png')
    expect(rows[1]!.get('[data-test="provider-initials"]').text()).toBe('BK')
    expect(rows[1]!.get('[data-test="name"]').text()).toBe('Başka Kulüp')
  })

  it('leaves the kurum side (people, not kurums) without a logo', () => {
    const provider = { id: 'c3', userFirstName: 'Ayşe', userLastName: 'Yılmaz', courseId: null, courseName: null, startedBy: 'USER', lastMessageAt: null, lastMessage: null, lastEvent: null, unreadCount: 0, blockedByMe: false, canSend: true, createdAt: '2026-12-01T10:00:00Z' }
    const w = mount(ConversationList, { props: { ...listProps, viewer: 'PROVIDER' as const, items: [provider] as never }, global: { stubs } })
    expect(w.find('[data-test="provider-initials"]').exists()).toBe(false)
    expect(w.find('img').exists()).toBe(false)
  })

  it('shows the logo in the thread header', () => {
    const w = mount(MessageThread, { props: { conversation: conv({ providerLogo: logo }) as never, messages: [], viewer: 'USER', hasOlder: false, loadingOlder: false }, global: { stubs } })
    expect(w.get('.head img').attributes('src')).toBe('https://img.test/s.png')
    expect(w.get('[data-test="thread-name"]').text()).toContain('Çankaya Sanat')
  })
})
