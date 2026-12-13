import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { applicationApi } from '@/api/applications'
import { courseJoinUserApi } from '@/api/courseJoins'
import { spaceMemberApi } from '@/api/courseSpace'
import { searchApi } from '@/api/search'
import { takeFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import MyCoursesView from './MyCoursesView.vue'
import MyCourseSpaceView from './MyCourseSpaceView.vue'

// Never a real server: the API modules are replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn() },
}))
vi.mock('@/api/courseJoins', () => ({ courseJoinUserApi: { list: vi.fn(), withdraw: vi.fn() } }))
vi.mock('@/api/search', () => ({ searchApi: { course: vi.fn() } }))
vi.mock('@/api/applications', () => ({ applicationApi: { leave: vi.fn() } }))
vi.mock('@/api/courseSpace', () => ({
  spaceMemberApi: {
    myCourses: vi.fn(), announcements: vi.fn(), events: vi.fn(), upcomingEvents: vi.fn(), markAnnouncementRead: vi.fn(), markEventRead: vi.fn(),
  },
}))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in so ConfirmDialog can open
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }
const paged = (items: unknown[], totalPages = items.length ? 1 : 0) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages })
const course = (over: Record<string, unknown> = {}) => ({
  applicationId: 'ap1', courseId: 'c1', courseType: 'SPORTS', lessonFormat: 'GROUP', courseName: 'Voleybol', providerName: 'Demo Kulüp',
  applicantFirstName: 'Ayşe', applicantLastName: 'Kaya', ...over,
})
const announcement = (id: string, over: Record<string, unknown> = {}) => ({
  id, courseId: 'c1', title: `Duyuru ${id}`, body: 'Satır bir\nSatır iki', pinned: false, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', ...over,
})
const event = (id: string, over: Record<string, unknown> = {}) => ({
  id, courseId: 'c1', courseName: 'Voleybol', title: `Etkinlik ${id}`, startsAt: '2026-12-12T11:00:00Z', endsAt: '2026-12-12T12:30:00Z', place: 'Spor salonu',
  description: null, linkUrl: null, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  takeFlash()
  session.state.accountId = 'acc-1'
  session.state.accountType = 'USER'
  session.state.firstName = 'Ayşe'
  session.state.lastName = 'Kaya'
  vi.mocked(spaceMemberApi.upcomingEvents).mockResolvedValue(paged([]) as never)
  vi.mocked(courseJoinUserApi.list).mockResolvedValue(paged([]) as never)
  vi.mocked(courseJoinUserApi.withdraw).mockResolvedValue({} as never)
  vi.mocked(spaceMemberApi.markAnnouncementRead).mockResolvedValue(undefined as never)
  vi.mocked(spaceMemberApi.markEventRead).mockResolvedValue(undefined as never)
})

const routes = [
  { path: '/my-courses', component: MyCoursesView },
  { path: '/my-courses/:courseId', component: MyCourseSpaceView },
  { path: '/courses', component: page },
  { path: '/courses/:id', component: page },
]

async function mountAt(path: string, component: typeof MyCoursesView | typeof MyCourseSpaceView) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const w = mount(component, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

describe('Kurslarım', () => {
  it('lists the courses with a link to each space, the provider, and asks for 100 rows', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course()]) as never)
    const { w } = await mountAt('/my-courses', MyCoursesView)
    expect(spaceMemberApi.myCourses).toHaveBeenCalledWith('acc-1', { page: 0, size: 100 })
    const cards = w.findAll('[data-test=course]')
    expect(cards).toHaveLength(1)
    expect(cards[0]!.find('[data-test=course-link]').attributes('href')).toBe('/courses/c1')
    expect(cards[0]!.find('[data-test=space-link]').attributes('href')).toBe('/my-courses/c1')
    expect(cards[0]!.find('[data-test=space-link]').text()).toBe('Kurs alanına git')
    expect(cards[0]!.text()).toContain('Demo Kulüp')
    expect(w.find('[data-test=for-whom]').exists()).toBe(false)
    expect(w.find('[data-test=upcoming]').exists()).toBe(false)
  })

  it('says "X için" only when the applicant is not the account itself; two children are two cards', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(
      paged([course(), course({ applicationId: 'ap2', applicantFirstName: 'Elif' }), course({ applicationId: 'ap3', applicantFirstName: 'Can' })]) as never,
    )
    const { w } = await mountAt('/my-courses', MyCoursesView)
    const cards = w.findAll('[data-test=course]')
    expect(cards).toHaveLength(3)
    expect(cards[0]!.find('[data-test=for-whom]').exists()).toBe(false)
    expect(cards[1]!.find('[data-test=for-whom]').text()).toBe('Elif Kaya için')
    expect(cards[2]!.find('[data-test=for-whom]').text()).toBe('Can Kaya için')
  })

  it('shows the first five upcoming events, and the join-code button', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course()]) as never)
    vi.mocked(spaceMemberApi.upcomingEvents).mockResolvedValue(paged(['1', '2', '3', '4', '5', '6'].map((i) => event(i))) as never)
    const { w } = await mountAt('/my-courses', MyCoursesView)
    const rows = w.findAll('[data-test=event]')
    expect(rows).toHaveLength(5)
    expect(rows[0]!.text()).toContain('Voleybol')
    expect(rows[0]!.text()).toContain('Etkinlik 1')
    // 11:00 UTC is 14:00 in Istanbul
    expect(rows[0]!.text()).toContain('14:00 – 15:30')
    expect(rows[0]!.text()).toContain('Yer: Spor salonu')
    expect(w.find('[data-test=join]').attributes('href')).toBe('/my-courses/join')
  })

  it('shows the empty state with a way to search courses', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([]) as never)
    const { w } = await mountAt('/my-courses', MyCoursesView)
    expect(w.find('[data-test=empty]').text()).toContain('Henüz kabul edildiğiniz bir kurs yok.')
    const link = w.find('[data-test=empty] a')
    expect(link.text()).toBe('Kurs ara')
    expect(link.attributes('href')).toBe('/courses')
  })

  it('shows pending joins with the pill, the student and a way to withdraw, which asks first', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([]) as never)
    vi.mocked(courseJoinUserApi.list).mockResolvedValue(
      paged([{ id: 'j1', courseId: 'c9', courseName: 'Satranç', providerName: 'Demo Okul', status: 'PENDING', studentFirstName: 'Elif', studentLastName: 'Kaya' }]) as never,
    )
    const { w } = await mountAt('/my-courses', MyCoursesView)
    expect(courseJoinUserApi.list).toHaveBeenCalledWith('acc-1', { status: 'PENDING', page: 0, size: 100 })
    const row = w.find('[data-test=pending-row]')
    expect(row.text()).toContain('Satranç')
    expect(row.text()).toContain('Demo Okul')
    expect(row.find('[data-test=pending-pill]').text()).toContain('Onay bekleniyor')
    expect(row.find('[data-test=pending-name]').text()).toBe('Elif Kaya için')
    expect(w.find('[data-test=empty]').exists()).toBe(false)
    await row.find('[data-test=withdraw]').trigger('click')
    expect(courseJoinUserApi.withdraw).not.toHaveBeenCalled()
    await w.find('.danger.strong').trigger('click')
    await flushPromises()
    expect(courseJoinUserApi.withdraw).toHaveBeenCalledWith('acc-1', 'j1')
    expect(w.find('[data-test=pending-row]').exists()).toBe(false)
    expect(w.text()).toContain('Katılım isteğiniz geri çekildi.')
  })

  it('lists an enrolment row (no application id) like any other course', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(
      paged([course({ applicationId: null, source: 'ENROLMENT', studentId: 's1', startDate: '2026-09-01' })]) as never,
    )
    const { w } = await mountAt('/my-courses', MyCoursesView)
    expect(w.findAll('[data-test=course]')).toHaveLength(1)
  })

  it('shows an error state when the courses cannot be read', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockRejectedValue(new ApiError(0, 'NETWORK', ''))
    const { w } = await mountAt('/my-courses', MyCoursesView)
    expect(w.find('[role=alert]').exists()).toBe(true)
  })
})

describe('Kurs alanı', () => {
  beforeEach(() => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course(), course({ applicationId: 'other', courseId: 'c2', courseName: 'Resim' })]) as never)
    vi.mocked(spaceMemberApi.announcements).mockResolvedValue(paged([announcement('a1', { pinned: true }), announcement('a2')]) as never)
    vi.mocked(spaceMemberApi.events).mockResolvedValue(paged([event('e1')]) as never)
    vi.mocked(searchApi.course).mockResolvedValue({ id: 'c1', provider: { id: 'p1', name: 'Demo Kulüp' } } as never)
  })

  it('has the title as the link to the public course, the kurum name as a link, and the buttons in the header row', async () => {
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    await flushPromises()
    expect(w.find('h1 [data-test=course-link]').attributes('href')).toBe('/courses/c1')
    expect(w.find('[data-test=provider-link]').attributes('href')).toBe('/providers/p1')
    expect(w.text()).not.toContain('Kurs sayfası')
    const actions = w.get('header .head-actions')
    expect(actions.find('[data-test=message-entry]').exists()).toBe(true)
    expect(actions.find('[data-test=leave]').exists()).toBe(true)
  })

  it('shows Yaklaşan / Geçmiş as filter chips, not as a second segmented control', async () => {
    const { w } = await mountAt('/my-courses/c1?view=events', MyCourseSpaceView)
    expect(w.findAll('.seg')).toHaveLength(1)
    const chips = w.findAll('[data-test=when] a')
    expect(chips.map((c) => c.text())).toEqual(['Yaklaşan', 'Geçmiş'])
    expect(chips[0]!.attributes('aria-current')).toBe('page')
  })

  it('shows the header and the announcements, pinned with a pill, the body with its line breaks kept', async () => {
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(w.find('h1').text()).toBe('Voleybol')
    expect(w.text()).toContain('Demo Kulüp')
    expect(w.find('[data-test=course-link]').attributes('href')).toBe('/courses/c1')
    const items = w.findAll('[data-test=announcement]')
    expect(items).toHaveLength(2)
    expect(items[0]!.find('[data-test=pinned]').text()).toContain('Sabitlendi')
    expect(items[1]!.find('[data-test=pinned]').exists()).toBe(false)
    expect(items[0]!.find('.body').text()).toBe('Satır bir\nSatır iki')
    expect(w.find('[data-test=leave]').text()).toBe('Kurstan ayrıl')
    // a read-only space: no reply box (Mesaj gönder is a button in the header row, not a form here)
    expect(w.find('textarea').exists()).toBe(false)
  })

  it('shows the not-found state when the course is not among the accepted ones', async () => {
    const { w } = await mountAt('/my-courses/zzz', MyCourseSpaceView)
    expect(w.find('[data-test=notfound]').text()).toContain('Bu kursun alanını göremezsiniz')
    expect(w.find('[data-test=notfound] a').attributes('href')).toBe('/my-courses')
    expect(spaceMemberApi.announcements).not.toHaveBeenCalled()
  })

  it('marks every announcement read once, never twice for the same id in this page view', async () => {
    vi.mocked(spaceMemberApi.announcements)
      .mockResolvedValueOnce(paged([announcement('a1'), announcement('a2')], 2) as never)
      .mockResolvedValueOnce(paged([announcement('a2'), announcement('a3')], 2) as never)
    const { w, router } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(spaceMemberApi.markAnnouncementRead).toHaveBeenCalledTimes(2)
    expect(spaceMemberApi.markAnnouncementRead).toHaveBeenCalledWith('acc-1', 'c1', 'a1')

    await w.find('[data-test=more]').trigger('click')
    await flushPromises()
    expect(spaceMemberApi.announcements).toHaveBeenLastCalledWith('acc-1', 'c1', { page: 1, size: 20 })
    const ids = vi.mocked(spaceMemberApi.markAnnouncementRead).mock.calls.map((c) => c[2])
    expect(ids).toEqual(['a1', 'a2', 'a3'])

    // away to the events and back: the announcements are loaded again but not marked again
    await router.push('/my-courses/c1?view=events')
    await flushPromises()
    expect(spaceMemberApi.markEventRead).toHaveBeenCalledTimes(1)
    vi.mocked(spaceMemberApi.announcements).mockResolvedValue(paged([announcement('a1')]) as never)
    await router.push('/my-courses/c1')
    await flushPromises()
    expect(spaceMemberApi.markAnnouncementRead).toHaveBeenCalledTimes(3)
  })

  it('shows upcoming events by default and past ones with past=1; events are marked too', async () => {
    const { w, router } = await mountAt('/my-courses/c1?view=events', MyCourseSpaceView)
    expect(spaceMemberApi.events).toHaveBeenCalledWith('acc-1', 'c1', false, { page: 0, size: 20 })
    expect(spaceMemberApi.markEventRead).toHaveBeenCalledWith('acc-1', 'c1', 'e1')
    expect(w.find('[data-test=event]').text()).toContain('Etkinlik e1')

    await router.push('/my-courses/c1?view=events&past=1')
    await flushPromises()
    expect(spaceMemberApi.events).toHaveBeenLastCalledWith('acc-1', 'c1', true, { page: 0, size: 20 })
  })

  it('links an event only when the address is http or https, in a new tab', async () => {
    vi.mocked(spaceMemberApi.events).mockResolvedValue(
      paged([event('e1', { linkUrl: 'https://example.org/x' }), event('e2', { linkUrl: 'javascript:alert(1)' })]) as never,
    )
    const { w } = await mountAt('/my-courses/c1?view=events', MyCourseSpaceView)
    const items = w.findAll('[data-test=event]')
    const a = items[0]!.find('[data-test=event-link]')
    expect(a.attributes('href')).toBe('https://example.org/x')
    expect(a.attributes('target')).toBe('_blank')
    expect(a.attributes('rel')).toBe('noopener noreferrer')
    expect(items[1]!.find('[data-test=event-link]').exists()).toBe(false)
  })

  it('leaves with one person without asking who, then goes to Kurslarım with a notice', async () => {
    vi.mocked(applicationApi.leave).mockResolvedValue({} as never)
    const { w, router } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    await w.find('[data-test=leave]').trigger('click')
    expect(w.find('[data-test=who]').exists()).toBe(false)
    await w.find('.danger.strong').trigger('click')
    await flushPromises()
    expect(applicationApi.leave).toHaveBeenCalledWith('acc-1', 'ap1')
    expect(router.currentRoute.value.path).toBe('/my-courses')
    expect(takeFlash()).toBe('courseLeft')
  })

  it('asks which person leaves when two children are in the course', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course(), course({ applicationId: 'ap2', applicantFirstName: 'Elif' })]) as never)
    vi.mocked(applicationApi.leave).mockResolvedValue({} as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    await w.find('[data-test=leave]').trigger('click')
    const who = w.find('[data-test=who]')
    expect(who.exists()).toBe(true)
    expect(who.findAll('input[type=radio]')).toHaveLength(2)
    expect(who.text()).toContain('Elif Kaya')
    await who.findAll('input[type=radio]')[1]!.setValue(true)
    await w.find('.danger.strong').trigger('click')
    await flushPromises()
    expect(applicationApi.leave).toHaveBeenCalledTimes(1)
    expect(applicationApi.leave).toHaveBeenCalledWith('acc-1', 'ap2')
  })

  it('has no leave button for an enrolment row, only the note to contact the kurum', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course({ applicationId: null, source: 'ENROLMENT', studentId: 's1' })]) as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(w.find('[data-test=leave]').exists()).toBe(false)
    expect(w.find('[data-test=leave-contact]').text()).toBe('Kurstan ayrılmak için kurumla iletişime geçin.')
  })

  it('treats a missing source as an application and offers only application rows in the leave question', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(
      paged([course(), course({ applicationId: null, source: 'ENROLMENT', studentId: 's1', applicantFirstName: 'Can' })]) as never,
    )
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(w.find('[data-test=leave]').exists()).toBe(true)
    expect(w.find('[data-test=leave-contact]').exists()).toBe(true)
    await w.find('[data-test=leave]').trigger('click')
    expect(w.find('[data-test=who]').exists()).toBe(false)
  })

  it('keeps the page and shows the error when leaving fails', async () => {
    vi.mocked(applicationApi.leave).mockRejectedValue(new ApiError(409, 'INVALID_STATUS_TRANSITION', ''))
    const { w, router } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    await w.find('[data-test=leave]').trigger('click')
    await w.find('.danger.strong').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/my-courses/c1')
    expect(w.find('.alert.error').exists()).toBe(true)
    expect(t.myApps.leave).toBe('Kurstan ayrıl')
  })
})
