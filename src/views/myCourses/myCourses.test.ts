import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { applicationApi } from '@/api/applications'
import { courseJoinUserApi } from '@/api/courseJoins'
import { spaceMemberApi } from '@/api/courseSpace'
import { searchApi } from '@/api/search'
import { router as appRouter } from '@/router'
import { takeFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import PagerNav from '@/components/ui/PagerNav.vue'
import { LIST_SIZE } from '@/pageSize'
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
    attendance: vi.fn(), dues: vi.fn(),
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
  providerId: 'p1', applicantFirstName: 'Ayşe', applicantLastName: 'Kaya', ...over,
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
  it('lists the courses with a link to each space, the provider, and reads every row', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course()]) as never)
    const { w } = await mountAt('/my-courses', MyCoursesView)
    expect(spaceMemberApi.myCourses).toHaveBeenCalledWith('acc-1', { page: 0, size: 100 })
    const cards = w.findAll('[data-test=course]')
    expect(cards).toHaveLength(1)
    expect(cards[0]!.find('[data-test=course-link]').attributes('href')).toBe('/courses/c1')
    expect(cards[0]!.find('[data-test=space-link]').attributes('href')).toBe('/my-courses/c1')
    expect(cards[0]!.find('[data-test=space-link]').text()).toBe('Kurs alanına git')
    expect(cards[0]!.text()).toContain('Demo Kulüp')
    // the kurum name is its own link to the kurum page
    expect(cards[0]!.find('[data-test=provider-link]').attributes('href')).toBe('/providers/p1')
    expect(w.find('[data-test=for-whom]').exists()).toBe(false)
    expect(w.find('[data-test=upcoming]').exists()).toBe(false)
  })

  it('shows the pages, opens another one from the address and falls back to the last page that exists', async () => {
    const many = Array.from({ length: LIST_SIZE * 2 + 1 }, (_, i) => course({ applicationId: `ap${i}`, courseName: `Kurs ${i + 1}` }))
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged(many) as never)
    const { w, router } = await mountAt('/my-courses?page=2', MyCoursesView)
    expect(w.find('[data-test=course]').text()).toContain(`Kurs ${LIST_SIZE + 1}`)
    expect(w.findComponent(PagerNav).props('totalPages')).toBe(3)
    await router.push('/my-courses?page=9')
    await flushPromises()
    expect(router.currentRoute.value.query.page).toBe('3')
    expect(w.findAll('[data-test=course]')).toHaveLength(1)
    // a filter goes back to the first page
    await w.get('[data-test=own-sort]').setValue('OLDEST')
    await flushPromises()
    expect(router.currentRoute.value.query.page).toBeUndefined()
    expect(w.find('[data-test=course]').text()).toContain(`Kurs ${LIST_SIZE * 2 + 1}`)
  })

  it('offers only filters with a choice, and says so when nothing fits', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course(), course({ applicationId: 'ap2', courseName: 'Gitar', courseType: 'MUSIC' })]) as never)
    const { w } = await mountAt('/my-courses', MyCoursesView)
    expect(w.find('[data-test=own-type]').exists()).toBe(true)
    expect(w.find('[data-test=own-student]').exists()).toBe(false)
    expect(w.find('[data-test=own-provider]').exists()).toBe(false)
    await w.get('[data-test=q]').setValue('satranç')
    await w.get('[data-test=search]').trigger('submit')
    expect(w.find('[data-test=empty-filter]').text()).toContain('Aramaya ya da filtrelere uyan kurs yok.')
    await w.get('[data-test=empty-filter] button').trigger('click')
    expect(w.findAll('[data-test=course]')).toHaveLength(2)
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
    vi.mocked(spaceMemberApi.attendance).mockResolvedValue({ courseId: 'c1', courseName: 'Voleybol', students: [] } as never)
  })

  it('has the title as the link to the public course, the kurum name as a link, and the buttons in the side card', async () => {
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    await flushPromises()
    expect(w.find('h2.course-name [data-test=course-link]').attributes('href')).toBe('/courses/c1')
    expect(w.find('[data-test=provider-link]').attributes('href')).toBe('/providers/p1')
    expect(w.text()).not.toContain('Kurs sayfası')
    const side = w.get('.side-card')
    expect(side.find('[data-test=message-entry]').exists()).toBe(true)
    expect(side.find('[data-test=leave]').exists()).toBe(true)
  })

  it('shows Yaklaşan / Geçmiş as filter chips, not as a second segmented control', async () => {
    const { w } = await mountAt('/my-courses/c1?view=events', MyCourseSpaceView)
    expect(w.findAll('.seg')).toHaveLength(1)
    const chips = w.findAll('[data-test=when] a')
    expect(chips.map((c) => c.text())).toEqual(['Yaklaşan', 'Geçmiş'])
    expect(chips[0]!.attributes('aria-current')).toBe('page')
  })

  it('shows the header and the announcements, pinned with a pill, the body with its line breaks kept', async () => {
    const { w } = await mountAt('/my-courses/c1?view=announcements', MyCourseSpaceView)
    expect(w.find('h1').text()).toBe('Kurs alanı')
    expect(w.find('h2.course-name').text()).toBe('Voleybol')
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
    const { w, router } = await mountAt('/my-courses/c1?view=announcements', MyCourseSpaceView)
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
    await router.push('/my-courses/c1?view=announcements')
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

describe('Kurs alanı: Program, Yoklama, Aidat', () => {
  const monday = '2026-12-14'
  const lesson = (day: number, from = '17:30:00', to = '19:00:00') => ({ dayOfWeek: day, startTime: from, endTime: to })
  const publicCourse = (over: Record<string, unknown> = {}) => ({
    id: 'c1', type: 'SPORTS', provider: { id: 'p1', name: 'Demo Kulüp' }, schedule: [lesson(1), lesson(3)], startDate: null, endDate: null, ...over,
  })
  const student = (over: Record<string, unknown> = {}) => ({
    studentId: 's1', firstName: 'Ayşe', lastName: 'Kaya', summary: { sessionCount: 4, presentCount: 3, absentCount: 1 },
    sessions: [
      { sessionId: 'x1', heldAt: '2026-12-14T14:30:00Z', heldDate: '2026-12-14', heldTime: '17:30:00', present: true },
      { sessionId: 'x2', heldAt: '2026-12-09T14:30:00Z', heldDate: '2026-12-09', heldTime: '17:30:00', present: false },
    ],
    ...over,
  })
  const dueOf = (over: Record<string, unknown> = {}) => ({
    courseId: 'c1', courseName: 'Voleybol', billingPeriod: 'MONTHLY', priceAmount: 1200, currency: 'TRY', courseFree: false,
    reminder: { enabled: true, startDay: 1, endDay: 10 },
    students: [{
      studentId: 's1', firstName: 'Ayşe', lastName: 'Kaya', paidUntil: '2026-11-30',
      payments: [{ id: 'pay1', billingPeriod: 'MONTHLY', periodStart: '2026-11-01', periodEnd: '2026-11-30', periodLabel: null, amount: 1200, paidOn: '2026-11-02' }],
      due: [{ periodStart: '2026-12-01', periodEnd: '2026-12-31', dueDate: '2026-12-10', amount: 1200, overdue: true }],
    }],
    ...over,
  })

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T10:00:00Z')) // a Wednesday; its Monday is 2026-12-14
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course()]) as never)
    vi.mocked(spaceMemberApi.announcements).mockResolvedValue(paged([]) as never)
    vi.mocked(spaceMemberApi.events).mockResolvedValue(paged([]) as never)
    vi.mocked(searchApi.course).mockResolvedValue(publicCourse() as never)
    vi.mocked(spaceMemberApi.attendance).mockResolvedValue({ courseId: 'c1', courseName: 'Voleybol', students: [] } as never)
    vi.mocked(spaceMemberApi.dues).mockResolvedValue(dueOf() as never)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('opts in to Design 3.0 and wears the theme', async () => {
    expect(appRouter.getRoutes().find((r) => r.name === 'myCourse')?.meta.design3).toBe(true)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(w.find('.d3-theme').exists()).toBe(true)
    expect(w.find('[data-test=type-pill]').text()).toContain('Spor')
  })

  it('links the kurum name by its id from the my-courses row', async () => {
    vi.mocked(spaceMemberApi.myCourses).mockResolvedValue(paged([course({ providerId: 'p9' })]) as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(w.find('[data-test=provider-link]').attributes('href')).toBe('/providers/p9')
  })

  it('has the five tabs in order and opens on Program with seven day columns and this week', async () => {
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(w.findAll('.seg a').map((a) => a.text())).toEqual(['Program', 'Yoklama', 'Aidat', 'Duyurular', 'Etkinlikler'])
    expect(w.find('[data-test=tab-program]').attributes('aria-current')).toBe('page')
    expect(spaceMemberApi.announcements).not.toHaveBeenCalled()
    const cols = w.findAll('[data-test=day-col]')
    expect(cols).toHaveLength(7)
    expect(cols.map((c) => c.attributes('data-day'))).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'])
    expect(cols[0]!.find('.day-head').text()).toBe('Pzt 14 Ara')
    expect(w.find('[data-test=week-range]').text()).toContain('Aralık 2026')
    // today (Wednesday) is the one highlighted column; lessons sit on Monday and Wednesday
    expect(w.findAll('[data-test=day-col].today').map((c) => c.attributes('data-day'))).toEqual(['2026-12-16'])
    expect(cols[0]!.text()).toContain('17:30–19:00')
    expect(cols[1]!.findAll('[data-test=block]')).toHaveLength(0)
    expect(cols[2]!.findAll('[data-test=block]')).toHaveLength(1)
    expect(w.find('[data-test=week-today]').exists()).toBe(false)
    expect(w.findAll('[data-test=day-row]')).toHaveLength(7)
  })

  it('switches the week with the arrows, keeps it in the address, and Bu hafta returns', async () => {
    const { w, router } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    await w.find('[data-test=week-next]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.week).toBe('2026-12-21')
    expect(w.findAll('[data-test=day-col]')[0]!.attributes('data-day')).toBe('2026-12-21')
    expect(w.findAll('[data-test=day-col].today')).toHaveLength(0)
    await w.find('[data-test=week-prev]').trigger('click')
    await flushPromises()
    await w.find('[data-test=week-prev]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.week).toBe('2026-12-07')
    expect(w.find('[data-test=week-today]').text()).toBe('Bu hafta')
    await w.find('[data-test=week-today]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.week).toBeUndefined()
    expect(w.findAll('[data-test=day-col]')[0]!.attributes('data-day')).toBe(monday)
    expect(w.find('[data-test=week-today]').exists()).toBe(false)
    // the buttons say which way they go
    expect(w.find('[data-test=week-prev]').attributes('aria-label')).toBe('Önceki hafta')
    expect(w.find('[data-test=week-next]').attributes('aria-label')).toBe('Sonraki hafta')
  })

  it('opens the week in the address (any day of it) and falls back to this week for a bad value', async () => {
    const a = await mountAt('/my-courses/c1?week=2026-12-24', MyCourseSpaceView)
    expect(a.w.findAll('[data-test=day-col]')[0]!.attributes('data-day')).toBe('2026-12-21')
    const b = await mountAt('/my-courses/c1?week=nonsense', MyCourseSpaceView)
    expect(b.w.findAll('[data-test=day-col]')[0]!.attributes('data-day')).toBe(monday)
  })

  it('shows lessons only between the course start and end dates', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(publicCourse({ startDate: '2026-12-15', endDate: '2026-12-16' }) as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    const cols = w.findAll('[data-test=day-col]')
    expect(cols[0]!.findAll('[data-test=block]')).toHaveLength(0) // Monday is before the start
    expect(cols[2]!.findAll('[data-test=block]')).toHaveLength(1) // Wednesday is the last day
    await w.find('[data-test=week-next]').trigger('click')
    await flushPromises()
    expect(w.findAll('[data-test=day-col] [data-test=block]')).toHaveLength(0)
  })

  it('places the events of the course on their day, in Istanbul time', async () => {
    vi.mocked(spaceMemberApi.events).mockResolvedValue(paged([event('e1', { startsAt: '2026-12-15T11:00:00Z' })]) as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    const tuesday = w.findAll('[data-test=day-col]')[1]!
    expect(tuesday.find('.block.event').text()).toContain('Etkinlik e1')
    expect(tuesday.find('.block.event').text()).toContain('14:00')
    expect(spaceMemberApi.markEventRead).not.toHaveBeenCalled()
  })

  it('says the kurum has not added a schedule when there are no lessons', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(publicCourse({ schedule: [] }) as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    expect(w.find('[data-test=no-schedule]').text()).toBe('Kurum henüz ders programı eklemedi.')
    // the empty week still shows the same 08:00–20:00 sheet
    expect(w.find('[data-test=week-grid]').exists()).toBe(true)
    expect(w.findAll('[data-test=hour-label]')).toHaveLength(13)
  })

  it('draws a time sheet from 08:00 to 20:00, a lesson at its start time and as tall as it is long', async () => {
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    const labels = w.findAll('[data-test=hour-label]').map((l) => l.text())
    expect(labels).toHaveLength(13)
    expect(labels[0]).toBe('08:00')
    expect(labels[12]).toBe('20:00')
    expect(w.find('[data-test=week-grid]').attributes('style')).toContain('--hours: 12')
    // 17:30–19:00 starts 9.5 hours below 08:00 and is 1.5 hours tall
    const style = w.findAll('[data-test=day-col]')[0]!.find('[data-test=block]').attributes('style') ?? ''
    expect(style).toContain('--from: 9.5')
    expect(style).toContain('--span: 1.5')
    expect(style).toContain('--lanes: 1')
    // the current time (Wednesday 13:00 in Istanbul) is a line in today's column only
    expect(w.findAll('[data-test=now-line]')).toHaveLength(1)
    expect(w.findAll('[data-test=day-col]')[2]!.find('[data-test=now-line]').attributes('style')).toContain('--from: 5')
  })

  it('widens the sheet to whole hours when a lesson starts before 08:00 or ends after 20:00', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(publicCourse({ schedule: [lesson(1, '06:30:00', '07:30:00'), lesson(2, '19:00:00', '20:15:00')] }) as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    const labels = w.findAll('[data-test=hour-label]').map((l) => l.text())
    expect(labels[0]).toBe('06:00')
    expect(labels[labels.length - 1]).toBe('21:00')
    expect(w.findAll('[data-test=day-col]')[0]!.find('[data-test=block]').attributes('style')).toContain('--from: 0.5')
  })

  it('puts lessons that overlap on one day side by side', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(publicCourse({ schedule: [lesson(1, '10:00:00', '11:30:00'), lesson(1, '11:00:00', '12:00:00'), lesson(1, '15:00:00', '16:00:00')] }) as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    const styles = w.findAll('[data-test=day-col]')[0]!.findAll('[data-test=block]').map((b) => b.attributes('style') ?? '')
    expect(styles[0]).toContain('--lane: 0')
    expect(styles[0]).toContain('--lanes: 2')
    expect(styles[1]).toContain('--lane: 1')
    expect(styles[1]).toContain('--lanes: 2')
    expect(styles[2]).toContain('--lanes: 1')
  })

  it('marks a past lesson present or absent when attendance has that day', async () => {
    vi.mocked(spaceMemberApi.attendance).mockResolvedValue({ courseId: 'c1', courseName: 'Voleybol', students: [student()] } as never)
    const { w } = await mountAt('/my-courses/c1', MyCourseSpaceView)
    const monCol = w.findAll('[data-test=day-col]')[0]!
    expect(monCol.find('[data-test=mark]').classes()).toContain('present')
    expect(spaceMemberApi.attendance).toHaveBeenCalledWith('acc-1', 'c1')
    expect(w.findAll('[data-test=day-col]')[2]!.find('[data-test=mark]').exists()).toBe(false) // Wednesday: no session
  })

  it('Yoklama: summary, bar and sessions with Katıldı / Katılmadı; the name only with two students', async () => {
    vi.mocked(spaceMemberApi.attendance).mockResolvedValue({ courseId: 'c1', courseName: 'Voleybol', students: [student()] } as never)
    const { w, router } = await mountAt('/my-courses/c1?view=attendance', MyCourseSpaceView)
    expect(w.find('[data-test=tab-attendance]').attributes('aria-current')).toBe('page')
    expect(w.find('[data-test=att-summary]').text()).toContain('Katıldı 3')
    expect(w.find('[data-test=att-summary]').text()).toContain('Katılmadı 1')
    expect(w.find('[data-test=att-summary]').text()).toContain('Katılım %75')
    expect(w.find('.fill').attributes('style')).toContain('75%')
    const rows = w.findAll('[data-test=att-session]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('14 Aralık 2026')
    expect(rows[0]!.text()).toContain('17:30')
    expect(rows[0]!.find('.pill').text()).toBe('Katıldı')
    expect(rows[1]!.find('.pill').text()).toBe('Katılmadı')
    expect(w.find('[data-test=student-name]').exists()).toBe(false)

    vi.mocked(spaceMemberApi.attendance).mockResolvedValue({ courseId: 'c1', courseName: 'Voleybol', students: [student(), student({ studentId: 's2', firstName: 'Elif', sessions: [] })] } as never)
    await router.push('/my-courses/c2')
    await router.push('/my-courses/c1?view=attendance')
    await flushPromises()
    expect(w.findAll('[data-test=student-name]').map((n) => n.text())).toEqual(['Ayşe Kaya', 'Elif Kaya'])
    expect(w.find('[data-test=attendance-empty]').text()).toBe('Henüz yoklama alınmadı.')
  })

  it('Yoklama and Aidat say so when no student is linked', async () => {
    const { w, router } = await mountAt('/my-courses/c1?view=attendance', MyCourseSpaceView)
    expect(w.find('[data-test=no-student]').text()).toContain('öğrenci olarak eklemedi')
    vi.mocked(spaceMemberApi.dues).mockResolvedValue(dueOf({ students: [] }) as never)
    await router.push('/my-courses/c1?view=dues')
    await flushPromises()
    expect(w.find('[data-test=no-student]').exists()).toBe(true)
  })

  it('Aidat: the period, the reminder, what is due (overdue in coral), past payments, paid until, and the note', async () => {
    const { w } = await mountAt('/my-courses/c1?view=dues', MyCourseSpaceView)
    expect(spaceMemberApi.dues).toHaveBeenCalledWith('acc-1', 'c1')
    expect(w.find('[data-test=dues-line]').text()).toBe('Aylık, 1.200 TL')
    expect(w.find('[data-test=dues-reminder]').text()).toBe('Her ayın 1–10. günleri arasında ödenir.')
    const due = w.find('[data-test=due]')
    expect(due.text()).toContain('Aralık 2026')
    expect(due.text()).toContain('1.200 TL')
    expect(due.text()).toContain('Son gün 10 Aralık')
    expect(due.find('[data-test=overdue]').text()).toBe('Gecikti')
    const pay = w.find('[data-test=payment]')
    expect(pay.text()).toContain('Kasım 2026')
    expect(pay.text()).toContain('Ödendi 2 Kasım')
    expect(w.find('[data-test=paid-until]').text()).toBe('Şu tarihe kadar ödendi: 30 Kasım 2026')
    expect(w.find('[data-test=dues-note]').text()).toContain('Kursbul ödeme almaz')
  })

  it('Aidat: a free course, nothing unpaid, and no due list for per-term billing', async () => {
    vi.mocked(spaceMemberApi.dues).mockResolvedValue(dueOf({ courseFree: true, reminder: { enabled: false, startDay: null, endDay: null }, students: [{ ...dueOf().students[0], due: [] }] }) as never)
    const a = await mountAt('/my-courses/c1?view=dues', MyCourseSpaceView)
    expect(a.w.find('[data-test=dues-free]').text()).toBe('Bu kurs ücretsiz.')
    expect(a.w.find('[data-test=dues-reminder]').exists()).toBe(false)
    expect(a.w.find('[data-test=due-none]').text()).toBe('Ödenmemiş aidat yok.')

    vi.mocked(spaceMemberApi.dues).mockResolvedValue(dueOf({ billingPeriod: 'PER_TERM' }) as never)
    const b = await mountAt('/my-courses/c1?view=dues', MyCourseSpaceView)
    expect(b.w.find('[data-test=due]').exists()).toBe(false)
    expect(b.w.find('[data-test=due-none]').exists()).toBe(false)
    expect(b.w.find('[data-test=payment]').exists()).toBe(true)
  })

  it('Duyurular and Etkinlikler stay in the address as ?view=', async () => {
    const { w } = await mountAt('/my-courses/c1?view=events&past=1', MyCourseSpaceView)
    expect(w.find('[data-test=tab-events]').attributes('aria-current')).toBe('page')
    expect(spaceMemberApi.events).toHaveBeenCalledWith('acc-1', 'c1', true, { page: 0, size: 20 })
  })
})
