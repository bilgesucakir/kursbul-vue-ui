import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { applicationApi } from '@/api/applications'
import { providerChatApi, userChatApi } from '@/api/chat'
import { courseApi } from '@/api/courses'
import { notificationApi, spaceMemberApi } from '@/api/courseSpace'
import type { AppNotification } from '@/api/courseSpace'
import { unread } from '@/composables/useUnreadNotifications'
import { currentProvider } from '@/panel/currentProvider'
import { session } from '@/auth/session'
import { formatNotificationTime, notificationDayLabel, notificationKind, notificationLink, notificationText } from '@/space/display'
import { setLang } from '@/i18n'
import NotificationsView from './NotificationsView.vue'

// Never a real server: the API modules are replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn() },
}))
vi.mock('@/api/providers', () => ({ providerApi: { forAccount: vi.fn() } }))
vi.mock('@/api/applications', () => ({ applicationApi: { list: vi.fn() } }))
vi.mock('@/api/chat', () => ({ userChatApi: { list: vi.fn() }, providerChatApi: { list: vi.fn() } }))
vi.mock('@/api/courses', () => ({ courseApi: { list: vi.fn() } }))
vi.mock('@/api/courseSpace', () => ({
  notificationApi: { list: vi.fn(), unreadCount: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() },
  spaceMemberApi: { myCourses: vi.fn() },
}))

setLang('tr')

const page = { template: '<div />' }
const paged = (items: unknown[], totalPages = items.length ? 1 : 0) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages })
const note = (over: Partial<AppNotification> & Pick<AppNotification, 'type' | 'payload'>): AppNotification => ({
  id: 'n1', read: false, readAt: null, createdAt: new Date().toISOString(), ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  session.state.accountId = 'acc-1'
  session.state.accountType = 'USER'
  unread.set(2)
  vi.mocked(notificationApi.unreadCount).mockResolvedValue({ unread: 1 })
  vi.mocked(notificationApi.markRead).mockResolvedValue({} as never)
  vi.mocked(notificationApi.markAllRead).mockResolvedValue({ updated: 2 })
  vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([{ courseId: 'c1', courseName: 'Voleybol' }]) as never)
  vi.mocked(courseApi.list).mockResolvedValue(paged([{ id: 'c1', name: 'Basketbol' }]) as never)
  vi.mocked(applicationApi.list).mockResolvedValue(paged([]) as never)
  vi.mocked(userChatApi.list).mockResolvedValue(paged([]) as never)
  vi.mocked(providerChatApi.list).mockResolvedValue(paged([]) as never)
})

async function mountAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/notifications', component: NotificationsView },
      { path: '/panel/notifications', component: NotificationsView },
      { path: '/applications/:id', component: page },
      { path: '/my-courses', component: page },
      { path: '/my-courses/:courseId', component: page },
      { path: '/panel/applications/:id', component: page },
      { path: '/panel/courses/:courseId/members', component: page },
    ],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(NotificationsView, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

describe('Bildirimler (user)', () => {
  it('shows the sentence, the course name and a link for application and event notices', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(
      paged([
        note({ id: 'n1', type: 'APPLICATION_STATUS', payload: { applicationId: 'ap1', courseId: 'c1', status: 'ACCEPTED' } }),
        note({ id: 'n2', type: 'NEW_EVENT', payload: { courseId: 'c1', eventId: 'e1' }, read: true }),
      ]) as never,
    )
    const { w } = await mountAt('/notifications')
    expect(notificationApi.list).toHaveBeenCalledWith('acc-1', false, { page: 0, size: 20 })
    const rows = w.findAll('[data-test=row]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.find('[data-test=sentence]').text()).toContain('Başvurunuz kabul edildi')
    expect(rows[0]!.find('[data-test=course]').text()).toBe('Kurs: Voleybol')
    expect(rows[0]!.find('a').attributes('href')).toBe('/applications/ap1')
    expect(rows[0]!.classes()).toContain('unread')
    expect(rows[1]!.find('[data-test=sentence]').text()).toBe('Yeni etkinlik')
    expect(rows[1]!.find('a').attributes('href')).toBe('/my-courses/c1?view=events')
    expect(rows[1]!.classes()).not.toContain('unread')
  })

  it('leaves the course line out when the name is unknown, and shows no link when there is nothing to open', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(
      paged([note({ type: 'APPLICATION_STATUS', payload: { status: 'COURSE_UNAVAILABLE' }, read: true })]) as never,
    )
    const { w } = await mountAt('/notifications')
    const row = w.find('[data-test=row]')
    expect(row.text()).toContain('Başvurduğunuz kurs artık yayında değil')
    expect(row.find('[data-test=course]').exists()).toBe(false)
    expect(row.find('a').exists()).toBe(false)
  })

  it('opening a row marks it read first, tells the bell and then goes to the target', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(
      paged([note({ id: 'n9', type: 'TRYOUT_INVITE', payload: { applicationId: 'ap7', courseId: 'c1', status: 'TRYOUT_PENDING' } })]) as never,
    )
    const { w, router } = await mountAt('/notifications')
    expect(w.find('[data-test=sentence]').text()).toContain('Seçmeye çağrıldınız')
    await w.find('[data-test=row-open]').trigger('click')
    await flushPromises()
    expect(notificationApi.markRead).toHaveBeenCalledWith('acc-1', 'n9')
    expect(notificationApi.unreadCount).toHaveBeenCalled()
    expect(router.currentRoute.value.fullPath).toBe('/applications/ap7')
    expect(w.find('[data-test=row]').classes()).not.toContain('unread')
  })

  it('asks for the unread ones with ?unread=1', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountAt('/notifications?unread=1')
    expect(notificationApi.list).toHaveBeenCalledWith('acc-1', true, { page: 0, size: 20 })
    expect(w.find('[data-test=empty]').text()).toContain('Okunmamış bildiriminiz yok.')
  })

  it('shows the empty state of the full list', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountAt('/notifications')
    expect(w.find('[data-test=empty]').text()).toContain('Henüz bildiriminiz yok.')
  })

  it('"Tümünü okundu say" marks all, zeroes the bell and reads the list again', async () => {
    vi.mocked(notificationApi.list)
      .mockResolvedValueOnce(paged([note({ type: 'NEW_ANNOUNCEMENT', payload: { courseId: 'c1', announcementId: 'x' } })]) as never)
      .mockResolvedValueOnce(paged([note({ type: 'NEW_ANNOUNCEMENT', payload: { courseId: 'c1', announcementId: 'x' }, read: true })]) as never)
    const { w } = await mountAt('/notifications')
    await w.find('[data-test=mark-all]').trigger('click')
    await flushPromises()
    expect(notificationApi.markAllRead).toHaveBeenCalledWith('acc-1')
    expect(unread.state.count).toBe(0)
    expect(notificationApi.list).toHaveBeenCalledTimes(2)
    expect(w.find('[data-test=row]').classes()).not.toContain('unread')
    // nothing unread any more: the button is gone
    expect(w.find('[data-test=mark-all]').exists()).toBe(false)
  })

  it('"Tümünü okundu işaretle" is a light pill with a double tick at the right of the Tümü / Okunmamış row, only while something is unread', async () => {
    vi.mocked(notificationApi.list).mockResolvedValueOnce(paged([note({ type: 'NEW_ANNOUNCEMENT', payload: { courseId: 'c1', announcementId: 'x' } })]) as never)
    const { w } = await mountAt('/notifications')
    const b = w.get('[data-test=mark-all]')
    expect(b.element.closest('.bar')).not.toBeNull()
    expect(b.classes()).toContain('mark-all')
    expect(b.text()).toBe('Tümünü okundu işaretle')
    expect(b.find('svg').exists()).toBe(true)
    // the Tümü / Okunmamış switch is alone under the title
    expect(w.get('.bar nav').find('button').exists()).toBe(false)
  })

  it('shows no mark-all button when everything is read', async () => {
    vi.mocked(notificationApi.list).mockResolvedValueOnce(paged([note({ type: 'NEW_ANNOUNCEMENT', payload: { courseId: 'c1', announcementId: 'x' }, read: true })]) as never)
    unread.state.count = 0
    const { w } = await mountAt('/notifications')
    expect(w.find('[data-test=mark-all]').exists()).toBe(false)
  })

  it('shows an error state when the list cannot be read', async () => {
    vi.mocked(notificationApi.list).mockRejectedValue(new ApiError(0, 'NETWORK', ''))
    const { w } = await mountAt('/notifications')
    expect(w.find('[role=alert]').exists()).toBe(true)
  })
})

describe('Bildirimler: the course line on every notice where the course is known', () => {
  it('names applications to courses the user is not in, and new messages through their conversation', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([{ id: 'ap9', courseId: 'c9', courseName: 'Yüzme' }]) as never)
    vi.mocked(userChatApi.list).mockResolvedValue(
      paged([{ id: 'cv1', courseName: 'Satranç' }, { id: 'cv2', courseName: null }]) as never,
    )
    vi.mocked(notificationApi.list).mockResolvedValue(
      paged([
        note({ id: 'n1', type: 'APPLICATION_STATUS', payload: { applicationId: 'ap9', courseId: 'c9', status: 'REJECTED' } }),
        note({ id: 'n2', type: 'NEW_MESSAGE', payload: { conversationId: 'cv1' } }),
        note({ id: 'n3', type: 'NEW_MESSAGE', payload: { conversationId: 'cv2' } }),
        note({ id: 'n4', type: 'APPLICATION_STATUS', payload: { applicationId: 'ap1', courseId: 'c1', status: 'ACCEPTED' } }),
      ]) as never,
    )
    const { w } = await mountAt('/notifications')
    expect(applicationApi.list).toHaveBeenCalledWith('acc-1', { page: 0, size: 100 })
    expect(userChatApi.list).toHaveBeenCalledWith('acc-1', 0, 100)
    const rows = w.findAll('[data-test=row]')
    expect(rows[0]!.find('[data-test=course]').text()).toBe('Kurs: Yüzme')
    expect(rows[1]!.find('[data-test=course]').text()).toBe('Kurs: Satranç')
    expect(rows[2]!.find('[data-test=course]').exists()).toBe(false)
    expect(rows[3]!.find('[data-test=course]').text()).toBe('Kurs: Voleybol')
  })

  it('still shows the other names when one list fails', async () => {
    vi.mocked(applicationApi.list).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', ''))
    vi.mocked(notificationApi.list).mockResolvedValue(
      paged([note({ type: 'APPLICATION_STATUS', payload: { applicationId: 'ap1', courseId: 'c1', status: 'ACCEPTED' } })]) as never,
    )
    const { w } = await mountAt('/notifications')
    expect(w.find('[data-test=course]').text()).toBe('Kurs: Voleybol')
  })

  it('names a manager\'s new message through the kurum\'s conversation list', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    currentProvider.state.status = 'ready'
    currentProvider.state.selectedId = 'p1'
    vi.mocked(providerChatApi.list).mockResolvedValue(paged([{ id: 'cv1', courseName: 'Basketbol' }]) as never)
    vi.mocked(notificationApi.list).mockResolvedValue(paged([note({ type: 'NEW_MESSAGE', payload: { conversationId: 'cv1' } })]) as never)
    const { w } = await mountAt('/panel/notifications')
    expect(providerChatApi.list).toHaveBeenCalledWith('p1', 'NEWEST', 0, 100)
    expect(w.find('[data-test=course]').text()).toBe('Kurs: Basketbol')
  })
})

describe('Bildirimler (provider manager)', () => {
  beforeEach(() => {
    session.state.accountType = 'PROVIDER_MANAGER'
    currentProvider.state.status = 'ready'
    currentProvider.state.selectedId = 'p1'
  })

  it('words and links the notices for the manager and reads the course names from the kurum', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(
      paged([
        note({ id: 'n1', type: 'NEW_APPLICATION', payload: { applicationId: 'ap1', courseId: 'c1', providerId: 'p1', status: 'SUBMITTED' } }),
        note({ id: 'n2', type: 'APPLICATION_STATUS', payload: { applicationId: 'ap2', courseId: 'c1', status: 'WITHDRAWN' } }),
        note({ id: 'n3', type: 'NEW_APPLICATION', payload: { kind: 'COURSE_JOIN', joinId: 'j1', courseId: 'c1', status: 'PENDING' } }),
        note({ id: 'n4', type: 'NEW_MESSAGE', payload: { conversationId: 'cv1' } }),
      ]) as never,
    )
    const { w } = await mountAt('/panel/notifications')
    expect(courseApi.list).toHaveBeenCalledWith('p1', { page: 0, size: 100 })
    expect(spaceMemberApi.myCourses).not.toHaveBeenCalled()
    const rows = w.findAll('[data-test=row]')
    expect(rows[0]!.find('[data-test=sentence]').text()).toBe('Yeni başvuru')
    expect(rows[0]!.find('[data-test=course]').text()).toBe('Kurs: Basketbol')
    expect(rows[0]!.find('a').attributes('href')).toBe('/panel/applications/ap1')
    expect(rows[1]!.find('[data-test=sentence]').text()).toBe('Bir başvuran başvurusunu geri çekti')
    expect(rows[1]!.find('a').attributes('href')).toBe('/panel/applications/ap2')
    expect(rows[2]!.find('[data-test=sentence]').text()).toBe('Yeni katılım isteği')
    expect(rows[2]!.find('a').attributes('href')).toBe('/panel/courses/c1/members')
    expect(rows[3]!.find('a').attributes('href')).toBe('/panel/messages/cv1')
  })
})

describe('the sentence and the link of a notice', () => {
  const n = (type: AppNotification['type'], payload: AppNotification['payload']) => note({ type, payload })

  it('uses the user wording for an account that applied and the manager wording for a kurum', () => {
    const left = n('APPLICATION_STATUS', { applicationId: 'a', status: 'LEFT' })
    expect(notificationText(left, false)).toBe('Kurstan ayrıldınız')
    expect(notificationText(left, true)).toBe('Bir öğrenci kurstan ayrıldı')
    expect(notificationText(n('APPLICATION_STATUS', { status: 'HEALTH_CONSENT_WITHDRAWN', applicationId: 'a' }), true)).toBe(
      'Bir başvuran sağlık bilgisi onayını geri çekti',
    )
    expect(notificationText(n('APPLICATION_STATUS', { kind: 'COURSE_JOIN', status: 'ACCEPTED', courseId: 'c' }), false)).toBe('Katılım isteğiniz kabul edildi')
    for (const s of ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED', 'REJECTED', 'REMOVED', 'WITHDRAWN', 'LEFT']) {
      expect(notificationText(n('APPLICATION_STATUS', { applicationId: 'a', status: s }), false)).not.toBe('Yeni bildirim')
    }
    expect(notificationText(n('NEW_ANNOUNCEMENT', { courseId: 'c' }), false)).toBe('Yeni duyuru')
    expect(notificationText(n('NEW_MESSAGE', {}), false)).toBe('Yeni mesaj')
    expect(notificationText(n('NEW_COURSE_MATCH', { courseId: 'c' }), false)).toContain('yeni kurs')
  })

  it('words a dues reminder with the course and the days, in Turkish and in English', () => {
    const dues = (kind: string) => n('DUES_REMINDER', { kind, courseId: 'c1', courseName: 'Voleybol', providerName: 'Demo', periodStart: '2026-12-01', startDay: 1, endDay: 5, dueDay: 5 })
    expect(notificationText(dues('FIRST'), false)).toBe('Voleybol için bu ayın aidatı her ayın 1. ile 5. günü arasında ödenir.')
    expect(notificationText(dues('LAST'), false)).toBe('Voleybol için bu ayın aidatının son ödeme günü bugün (5).')
    expect(notificationLink(dues('FIRST'), false)).toBe('/my-courses/c1')
    setLang('en')
    expect(notificationText(dues('FIRST'), false)).toBe('The monthly fee for Voleybol is due between the 1st and 5th.')
    const late = n('DUES_REMINDER', { kind: 'FIRST', courseName: 'Chess', startDay: 2, endDay: 23 })
    expect(notificationText(late, false)).toBe('The monthly fee for Chess is due between the 2nd and 23rd.')
    expect(notificationText(n('DUES_REMINDER', { kind: 'FIRST', courseName: 'Chess', startDay: 11, endDay: 31 }), false)).toContain('11th and 31st.')
    expect(notificationText(dues('LAST'), false)).toBe("Today is the last day to pay this month's fee for Voleybol.")
    setLang('tr')
  })

  it('shows a dues reminder in the list with its sentence and a link to the course in Kurslarım', async () => {
    vi.mocked(notificationApi.list).mockResolvedValue(
      paged([note({ type: 'DUES_REMINDER', payload: { kind: 'LAST', courseId: 'c1', courseName: 'Voleybol', providerName: 'Demo', startDay: 1, endDay: 5, dueDay: 5 } })]) as never,
    )
    const { w } = await mountAt('/notifications')
    const row = w.find('[data-test=row]')
    expect(row.find('[data-test=sentence]').text()).toBe('Voleybol için bu ayın aidatının son ödeme günü bugün (5).')
    expect(row.find('a').attributes('href')).toBe('/my-courses/c1')
    expect(row.find('[data-test=course]').exists()).toBe(false)
  })

  it('links where the notice belongs, and nowhere when there is nothing to open', () => {
    expect(notificationLink(n('NEW_ANNOUNCEMENT', { courseId: 'c1' }), false)).toBe('/my-courses/c1')
    expect(notificationLink(n('NEW_EVENT', { courseId: 'c1' }), false)).toBe('/my-courses/c1?view=events')
    expect(notificationLink(n('APPLICATION_STATUS', { applicationId: 'a1' }), false)).toBe('/applications/a1')
    expect(notificationLink(n('APPLICATION_STATUS', { applicationId: 'a1' }), true)).toBe('/panel/applications/a1')
    expect(notificationLink(n('APPLICATION_STATUS', { kind: 'COURSE_JOIN', courseId: 'c1' }), false)).toBe('/my-courses')
    expect(notificationLink(n('APPLICATION_STATUS', { kind: 'COURSE_JOIN', courseId: 'c1' }), true)).toBe('/panel/courses/c1/members')
    expect(notificationLink(n('NEW_MESSAGE', {}), false)).toBe('/messages')
    expect(notificationLink(n('NEW_MESSAGE', {}), true)).toBe('/panel/messages')
    expect(notificationLink(n('NEW_MESSAGE', { conversationId: 'cv1' }), false)).toBe('/messages/cv1')
    expect(notificationLink(n('NEW_MESSAGE', { conversationId: 'cv1' }), true)).toBe('/panel/messages/cv1')
    expect(notificationLink(n('APPLICATION_STATUS', { status: 'COURSE_UNAVAILABLE' }), false)).toBeNull()
  })

  it('writes the time as relative for the first day and as a short Istanbul date after that', () => {
    const now = new Date('2026-12-09T12:00:00Z')
    expect(formatNotificationTime('2026-12-09T11:59:40Z', now)).toBe('şimdi')
    expect(formatNotificationTime('2026-12-09T11:55:00Z', now)).toBe('5 dakika önce')
    expect(formatNotificationTime('2026-12-09T10:00:00Z', now)).toBe('2 saat önce')
    // 11:05 UTC on 9 December is 14:05 in Istanbul
    expect(formatNotificationTime('2026-12-08T11:05:00Z', now)).toBe('8 Ara 14:05')
  })
})

describe('Design 3.0 (the user page only)', () => {
  const n = (type: AppNotification['type'], payload: AppNotification['payload'] = {}) => note({ type, payload })

  it('the user route opts in with design3 and the page wears .d3-theme with the navy band', async () => {
    const src = readFileSync(resolve(__dirname, '../../router/index.ts'), 'utf8')
    const line = (name: string) => src.split(/\r?\n/).find((l) => l.includes(`name: '${name}'`)) ?? ''
    expect(line('notifications')).toContain('design3: true')
    expect(line('panelNotifications')).not.toContain('design3')
    const { w } = await mountAt('/notifications')
    expect(w.find('.d3-theme.d3-page').exists()).toBe(true)
    expect(w.find('.band h1').text()).toBe('Bildirimler')
    w.unmount()
  })

  it('the kurum panel renders without .d3-theme and without the band, with the same kind circle as the user side', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    currentProvider.state.status = 'ready'
    currentProvider.state.selectedId = 'p1'
    vi.mocked(notificationApi.list).mockResolvedValueOnce(paged([n('NEW_APPLICATION', { applicationId: 'ap1', courseId: 'c1' })]) as never)
    const { w } = await mountAt('/panel/notifications')
    expect(w.find('.d3-theme').exists()).toBe(false)
    expect(w.find('.band').exists()).toBe(false)
    expect(w.find('[data-test=kind]').classes()).toContain('kind-application')
    expect(w.find('[data-test=day]').exists()).toBe(false)
    expect(w.find('[data-test=row]').exists()).toBe(true)
    w.unmount()
  })

  it('an unread row has the unread classes and a coral dot slot; a read row is plain; rows with a link have a chevron', async () => {
    vi.mocked(notificationApi.list).mockResolvedValueOnce(
      paged([
        note({ id: 'a', type: 'NEW_ANNOUNCEMENT', payload: { courseId: 'c1', announcementId: 'x' } }),
        note({ id: 'b', type: 'NEW_ANNOUNCEMENT', payload: { courseId: 'c1', announcementId: 'y' }, read: true, readAt: new Date().toISOString() }),
        note({ id: 'c', type: 'NEW_COURSE_MATCH', payload: {}, read: true }),
      ]) as never,
    )
    const { w } = await mountAt('/notifications')
    const rows = w.findAll('[data-test=row]')
    expect(rows[0]!.classes()).toContain('unread')
    expect(rows[0]!.find('[data-test=row-open]').classes()).toContain('row-unread')
    expect(rows[1]!.classes()).not.toContain('unread')
    expect(rows[1]!.find('[data-test=row-open]').classes()).not.toContain('row-unread')
    expect(rows[0]!.find('.go').exists()).toBe(true)
    expect(rows[2]!.find('.go').exists()).toBe(false)
    w.unmount()
  })

  it('the badge colour class follows the kind of the notice, with a grey fallback', async () => {
    expect(notificationKind(n('APPLICATION_STATUS', { applicationId: 'a', status: 'ACCEPTED' }))).toBe('application')
    expect(notificationKind(n('APPLICATION_STATUS', { applicationId: 'a', status: 'REJECTED' }))).toBe('cancel')
    expect(notificationKind(n('APPLICATION_STATUS', { applicationId: 'a', status: 'WITHDRAWN' }))).toBe('cancel')
    expect(notificationKind(n('TRYOUT_INVITE'))).toBe('application')
    expect(notificationKind(n('NEW_MESSAGE'))).toBe('message')
    expect(notificationKind(n('NEW_ANNOUNCEMENT'))).toBe('space')
    expect(notificationKind(n('NEW_EVENT'))).toBe('space')
    expect(notificationKind(n('DUES_REMINDER'))).toBe('dues')
    expect(notificationKind(n('NEW_COURSE_MATCH'))).toBe('match')
    expect(notificationKind(note({ type: 'SOMETHING_NEW' as AppNotification['type'], payload: {} }))).toBe('other')
    vi.mocked(notificationApi.list).mockResolvedValueOnce(
      paged([
        note({ id: 'a', type: 'NEW_MESSAGE', payload: { conversationId: 'cv1' } }),
        note({ id: 'b', type: 'DUES_REMINDER', payload: { kind: 'LAST', courseName: 'Voleybol', dueDay: 5 } }),
        note({ id: 'c', type: 'APPLICATION_STATUS', payload: { applicationId: 'ap1', status: 'REJECTED' } }),
      ]) as never,
    )
    const { w } = await mountAt('/notifications')
    const kinds = w.findAll('[data-test=kind]')
    expect(kinds.map((k) => k.attributes('data-kind'))).toEqual(['message', 'dues', 'cancel'])
    expect(kinds[0]!.classes()).toContain('kind-message')
    w.unmount()
  })

  it('groups the rows by day with quiet labels: Bugün, Dün, then the date', async () => {
    const now = new Date('2026-12-19T12:00:00Z')
    expect(notificationDayLabel('2026-12-19T09:00:00Z', now)).toBe('Bugün')
    expect(notificationDayLabel('2026-12-18T09:00:00Z', now)).toBe('Dün')
    expect(notificationDayLabel('2026-12-10T09:00:00Z', now)).toBe('10 Aralık')
    expect(notificationDayLabel('2025-12-10T09:00:00Z', now)).toBe('10 Aralık 2025')
    const day = 24 * 60 * 60 * 1000
    vi.mocked(notificationApi.list).mockResolvedValueOnce(
      paged([
        note({ id: 'a', type: 'NEW_EVENT', payload: { courseId: 'c1' } }),
        note({ id: 'b', type: 'NEW_EVENT', payload: { courseId: 'c1' }, createdAt: new Date(Date.now() - 1000).toISOString() }),
        note({ id: 'c', type: 'NEW_EVENT', payload: { courseId: 'c1' }, createdAt: new Date(Date.now() - 40 * day).toISOString() }),
      ]) as never,
    )
    const { w } = await mountAt('/notifications')
    const labels = w.findAll('[data-test=day]')
    expect(labels.length).toBe(2)
    expect(labels[0]!.text()).toBe('Bugün')
    expect(w.findAll('[data-test=row]').length).toBe(3)
    w.unmount()
  })

  it('the empty state has a bell and a friendly line', async () => {
    vi.mocked(notificationApi.list).mockResolvedValueOnce(paged([]) as never)
    const { w } = await mountAt('/notifications')
    expect(w.find('.empty-icon svg').exists()).toBe(true)
    expect(w.find('[data-test=empty]').text()).toContain('Henüz bildiriminiz yok.')
    w.unmount()
  })
})
