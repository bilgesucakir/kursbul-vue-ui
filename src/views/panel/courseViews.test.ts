import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { courseJoinApi } from '@/api/courseJoins'
import { currentProvider } from '@/panel/currentProvider'
import { setLang, t } from '@/i18n'
import CoursesView from './CoursesView.vue'
import CourseShellView from './CourseShellView.vue'
import CourseInfoTab from './course/CourseInfoTab.vue'
import CourseScheduleTab from './course/CourseScheduleTab.vue'
import CoursePlaceholderTab from './course/CoursePlaceholderTab.vue'

vi.mock('@/api/courses', () => ({
  courseApi: { list: vi.fn(), counts: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), publish: vi.fn(), setAccepting: vi.fn() },
}))
vi.mock('@/api/courseJoins', () => ({ courseJoinApi: { list: vi.fn(), count: vi.fn(async () => ({ pending: 0 })) } }))
vi.mock('@/api/providers', () => ({
  providerApi: { get: vi.fn(async () => ({ providerType: 'CLUB' })), locations: vi.fn(async () => []) },
}))
vi.mock('@/api/reference', () => ({
  referenceApi: { branchCategories: vi.fn(async () => []), branches: vi.fn(async () => []) },
}))

setLang('tr')

const summary = (over: Record<string, unknown> = {}) => ({
  id: 'c1', version: 0, status: 'PUBLISHED', type: 'SPORTS', lessonFormat: 'GROUP', name: 'Kız Voleybol Okulu',
  branch: { id: 1, slug: 'v', nameTr: 'Voleybol', nameEn: 'Volleyball' }, customBranchName: null, locationMode: 'ONLINE',
  free: false, priceAmount: 1200, billingPeriod: 'MONTHLY', discountedPriceAmount: 1080, hasActiveDiscount: true,
  acceptingApplications: true, onAdminHold: false, adminHoldNote: null, newApplicationCount: 0, pendingJoinCount: 0,
  updatedAt: new Date().toISOString(), ...over,
})

function course(over: Record<string, unknown> = {}) {
  return {
    ...summary(), providerId: 'p1', description: null, subBranches: [], para: false, locationId: null, gender: 'ALL', ageMin: 8,
    ageMax: 12, gradeMin: null, gradeMax: null, allGradeLevels: false, level: null, tryoutRequired: false, freeTrial: false,
    disabilityApproach: 'STANDARD', disabilityTypes: [], disabilityOtherText: null, adaptationsText: null, companionAllowed: null,
    healthWarnings: null, healthReportRequired: false, periodType: 'ALL_YEAR', startDate: null, endDate: null,
    scheduleSlots: [{ dayOfWeek: 1, startTime: '17:00', endTime: '18:00' }], sessionsPerWeek: 1, hoursPerWeek: 1, currency: 'TRY',
    priceNotes: null, discountType: null, discountValue: null, discountEndsAt: null, equipmentNeeded: false, equipmentProvided: false,
    equipmentBuy: false, equipmentRent: false, equipmentDescription: null, equipmentCostNote: null, hasOtherFees: false, otherFees: [],
    capacity: null, instructorCount: null, instructorNames: null, onAdminHold: false, adminHoldNote: null, publishedAt: null,
    createdAt: new Date().toISOString(), status: 'DRAFT', ...over,
  }
}

function setProvider(role: 'OWNER' | 'STAFF') {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: role }]
  currentProvider.state.selectedId = 'p1'
}

const page = { template: '<div />' }

async function mountList(path = '/panel/courses') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/courses', component: CoursesView }, { path: '/panel/courses/new', component: page }, { path: '/panel/courses/:id', component: page }] })
  await router.push(path)
  await router.isReady()
  const w = mount(CoursesView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

async function mountCourse(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/panel/courses', component: page },
      {
        path: '/panel/courses/new',
        component: CourseShellView,
        children: [{ path: '', component: CourseInfoTab }, { path: 'schedule', component: CourseScheduleTab }],
      },
      {
        path: '/panel/courses/:id',
        component: CourseShellView,
        children: [
          { path: '', component: CourseInfoTab },
          { path: 'schedule', component: CourseScheduleTab },
          { path: 'applications', component: CoursePlaceholderTab },
        ],
      },
    ],
  })
  await router.push(path)
  await router.isReady()
  const App = { template: '<RouterView />' }
  const w = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  setProvider('OWNER')
  vi.mocked(courseApi.counts).mockResolvedValue({ total: 5, byStatus: { PUBLISHED: 3, DRAFT: 1, ARCHIVED: 1 } })
})

describe('/panel/courses', () => {
  it('shows the statuses without counts (one counts request, for the plan line), a link per course, the İndirimli mark and the add button', async () => {
    vi.mocked(courseApi.list).mockResolvedValue({ items: [summary() as never], page: 0, size: 20, totalElements: 5, totalPages: 1 })
    const w = await mountList()
    expect(courseApi.counts).toHaveBeenCalledTimes(1)
    expect(courseApi.list).toHaveBeenCalledTimes(1)
    const text = w.text()
    expect(w.findAll('[data-test=status-filter] option').map((o) => o.text())).toEqual(['Durum: tümü', 'Yayında', 'Taslak', 'Arşivde'])
    expect(text).toContain(t.courses.discounted)
    expect(text).toContain(t.courses.appsOpen)
    expect(w.find('a[href="/panel/courses/c1"]').text()).toBe('Kız Voleybol Okulu')
    expect(w.find('a[href="/panel/courses/new"]').text()).toBe(t.courses.add)
  })

  it('no course yet: the add button is there once, above', async () => {
    vi.mocked(courseApi.counts).mockResolvedValue({ total: 0, byStatus: { PUBLISHED: 0, DRAFT: 0, ARCHIVED: 0 } })
    vi.mocked(courseApi.list).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    const w = await mountList()
    expect(w.text()).toContain(t.courses.emptyTitle)
    expect(w.findAll('a[href="/panel/courses/new"]')).toHaveLength(1)
  })

  it('shows the status filter as a select, the status as a pill and the table on a frame', async () => {
    vi.mocked(courseApi.list).mockResolvedValue({ items: [summary() as never], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    const w = await mountList('/panel/courses?status=PUBLISHED')
    expect((w.get('[data-test=status-filter]').element as HTMLSelectElement).value).toBe('PUBLISHED')
    expect(w.find('.table-frame table.rows .pill').exists()).toBe(true)
  })

  it('shows the admin hold with its note, the new applications and the pending joins of a course', async () => {
    vi.mocked(courseApi.list).mockResolvedValue({
      items: [summary({ onAdminHold: true, adminHoldNote: 'Fotoğraf uygun değil', newApplicationCount: 3, pendingJoinCount: 2 }) as never, summary({ id: 'c2', name: 'Sakin kurs' }) as never],
      page: 0, size: 20, totalElements: 2, totalPages: 1,
    })
    const w = await mountList()
    const rows = w.findAll('tbody tr')
    expect(rows[0]!.find('.pill.hold').text()).toBe(t.status.hold)
    expect(rows[0]!.text()).toContain('Fotoğraf uygun değil')
    expect(rows[0]!.find('a[href="/panel/courses/c1/applications"]').text()).toBe(t.courses.newApps(3))
    expect(rows[0]!.find('a[href="/panel/courses/c1/members"]').text()).toBe(t.courses.pendingJoins(2))
    expect(rows[1]!.find('.pill.hold').exists()).toBe(false)
    expect(rows[1]!.find('a[href$="/applications"]').exists()).toBe(false)
    expect(rows[1]!.find('a[href$="/members"]').exists()).toBe(false)
  })

  it('leaves the tab numbers out when the counts request fails', async () => {
    vi.mocked(courseApi.counts).mockRejectedValue(new Error('x'))
    vi.mocked(courseApi.list).mockResolvedValue({ items: [summary() as never], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    const w = await mountList()
    expect(w.text()).toContain('Yayında')
    expect(w.text()).not.toContain('Yayında 3')
  })

  it('sorts by the newest update unless "Sırala" says otherwise, and searches by name; all from the address', async () => {
    vi.mocked(courseApi.list).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    let w = await mountList('/panel/courses?status=DRAFT')
    expect(courseApi.list).toHaveBeenCalledWith('p1', expect.objectContaining({ sort: 'NEWEST', status: 'DRAFT' }))
    expect(w.findAll('#course-sort option').map((o) => o.text())).toEqual(Object.values(t.courses.sorts))
    w = await mountList('/panel/courses?sort=NAME_ASC&q=voley')
    expect(courseApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ sort: 'NAME_ASC', q: 'voley' }))
    await w.get('#course-sort').setValue('NAME_DESC')
    await flushPromises()
    expect(courseApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ sort: 'NAME_DESC', q: 'voley' }))
    await w.get('#course-q').setValue('yüzme')
    await w.get('form[role=search]').trigger('submit')
    await flushPromises()
    expect(courseApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ sort: 'NAME_DESC', q: 'yüzme' }))
  })

  it('with no courses it says why and offers "Kurs ekle"', async () => {
    vi.mocked(courseApi.list).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    vi.mocked(courseApi.counts).mockResolvedValue({ total: 0, byStatus: { PUBLISHED: 0, DRAFT: 0, ARCHIVED: 0 } })
    const w = await mountList()
    expect(w.text()).toContain(t.courses.emptyTitle)
    expect(w.text()).toContain(t.courses.emptyText)
    expect(w.find('main a, a.btn').exists()).toBe(true)
  })
})

describe('one course', () => {
  it('a new course has two tabs and no main action; a field left empty is named under it', async () => {
    const { w } = await mountCourse('/panel/courses/new')
    expect(w.findAll('nav[aria-label] a').map((a) => a.text())).toEqual([t.courses.tabs.info, t.courses.tabs.schedule])
    expect(w.text()).not.toContain(t.courses.publish)
    await w.find('input[type=text]').setValue('Yeni kurs adı')
    expect(w.find('.save-bar').exists()).toBe(true)
    const save = w.findAll('.save-bar button').find((b) => b.text() === t.provider.save)!
    await save.trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.validation.fixFields)
    expect(w.text()).toContain(t.courses.v.typeRequired)
    expect(courseApi.create).not.toHaveBeenCalled()
  })

  it('a draft shows "Yayınla" and the other tabs; the later tabs say "Çok yakında"', async () => {
    vi.mocked(courseApi.get).mockResolvedValue(course() as never)
    const { w, router } = await mountCourse('/panel/courses/c1')
    expect(w.find('h1').text()).toBe('Kız Voleybol Okulu')
    expect(w.text()).toContain(t.courses.publish)
    // Yoklama sits after Üyeler, Aidat after Yoklama, then Kurs alanı last; Takvim right after Program ve ücret (owner, 2026-12-27)
    expect(w.findAll('nav[aria-label] a').map((a) => a.text())).toEqual([
      t.courses.tabs.info, t.courses.tabs.schedule, t.courses.tabs.calendar, t.courses.tabs.applications, t.courses.tabs.members, t.courses.tabs.attendance, t.courses.tabs.dues,
      t.courses.tabs.space,
    ])
    await router.push('/panel/courses/c1/applications')
    await flushPromises()
    expect(w.text()).toContain(t.placeholder.title)
  })

  it('the Üyeler tab shows how many joins wait, asking only for this course', async () => {
    vi.mocked(courseApi.get).mockResolvedValue(course() as never)
    vi.mocked(courseJoinApi.count).mockResolvedValueOnce({ pending: 3 })
    const { w } = await mountCourse('/panel/courses/c1')
    expect(courseJoinApi.count).toHaveBeenCalledWith('p1', 'c1')
    expect(w.findAll('nav[aria-label] a').map((a) => a.text())).toContain(`${t.courses.tabs.members} 3`)
  })

  it('a published course offers to close applications', async () => {
    vi.mocked(courseApi.get).mockResolvedValue(course({ status: 'PUBLISHED' }) as never)
    const { w } = await mountCourse('/panel/courses/c1')
    expect(w.text()).toContain(t.courses.closeApps)
    expect(w.text()).not.toContain(t.courses.publish)
  })

  it('a version conflict says so, offers the latest and keeps what was typed', async () => {
    vi.mocked(courseApi.get).mockResolvedValue(course() as never)
    vi.mocked(courseApi.update).mockRejectedValue(new ApiError(409, 'STALE_VERSION', 'x'))
    const { w } = await mountCourse('/panel/courses/c1')
    const name = w.find('input[type=text]')
    await name.setValue('Benim adım')
    await w.findAll('.save-bar button').find((b) => b.text() === t.provider.save)!.trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.courses.stale)
    expect(w.find<HTMLInputElement>('input[type=text]').element.value).toBe('Benim adım')
    expect(w.text()).toContain(t.courses.reloadLatest)
  })

  it('an archived course is read only', async () => {
    vi.mocked(courseApi.get).mockResolvedValue(course({ status: 'ARCHIVED' }) as never)
    const { w } = await mountCourse('/panel/courses/c1')
    expect(w.text()).toContain(t.courses.archivedNote)
    expect(w.find('fieldset[disabled]').exists()).toBe(true)
    expect(w.find('.save-bar').exists()).toBe(false)
  })
})
