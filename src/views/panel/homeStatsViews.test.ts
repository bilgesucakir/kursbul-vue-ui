import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { providerApplicationApi } from '@/api/applications'
import { providerChatApi } from '@/api/chat'
import { courseApi } from '@/api/courses'
import { providerApi } from '@/api/providers'
import { statsApi } from '@/api/stats'
import { setLang, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import OverviewView from './OverviewView.vue'
import StatsView from './StatsView.vue'

vi.mock('@/api/applications', () => ({ providerApplicationApi: { list: vi.fn() } }))
vi.mock('@/api/chat', () => ({ providerChatApi: { list: vi.fn() } }))
vi.mock('@/api/courses', () => ({ courseApi: { list: vi.fn() } }))
vi.mock('@/api/providers', () => ({ providerApi: { locations: vi.fn(), membership: vi.fn() } }))
vi.mock('@/api/stats', () => ({ statsApi: { funnel: vi.fn(), applications: vi.fn(), whoApplies: vi.fn(), demand: vi.fn() } }))

setLang('tr')

const page = { template: '<div />' }
const paged = (items: unknown[], total = items.length) => ({ items, page: 0, size: 20, totalElements: total, totalPages: 1 })

async function mountAt(path: string, view: object) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/panel', component: view },
      { path: '/panel/stats', component: view },
      { path: '/panel/applications', component: page },
      { path: '/panel/messages', component: page },
      { path: '/panel/courses/:id', component: page },
      { path: '/panel/courses', component: page },
      { path: '/panel/provider/locations', component: page },
      { path: '/panel/provider/membership', component: page },
      { path: '/providers/:id', name: 'provider', component: page },
    ],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(view, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo Kulüp', myRole: 'OWNER' }] as never
  currentProvider.state.selectedId = 'p1'
})

function overviewMocks(o: { unseen?: number; tryout?: number; threads?: { unreadCount: number }[]; courses?: unknown[]; locations?: unknown[]; membership?: unknown } = {}) {
  vi.mocked(providerApplicationApi.list).mockImplementation(async (_id, params) =>
    paged([], params?.status === 'TRYOUT_PENDING' ? (o.tryout ?? 0) : (o.unseen ?? 0)) as never,
  )
  vi.mocked(providerChatApi.list).mockResolvedValue(paged(o.threads ?? []) as never)
  vi.mocked(courseApi.list).mockResolvedValue(paged(o.courses ?? []) as never)
  vi.mocked(providerApi.locations).mockResolvedValue((o.locations ?? []) as never)
  vi.mocked(providerApi.membership).mockResolvedValue((o.membership ?? { state: 'ACTIVE', enforce: false }) as never)
}

describe('Genel bakış', () => {
  it('says nothing is waiting and shows no group', async () => {
    overviewMocks()
    const { w } = await mountAt('/panel', OverviewView)
    expect(w.find('[data-test="nothing"]').text()).toContain(t.panelHome.nothing)
    expect(w.find('[data-test="nothing-hint"]').text()).toBe(t.panelHome.nothingHint)
    expect(w.find('[data-test="group-waiting"]').exists()).toBe(false)
    expect(w.find('[data-test="group-courses"]').exists()).toBe(false)
    expect(w.find('[data-test="group-provider"]').exists()).toBe(false)
  })

  it('shows only the groups that have a line, each line with one link', async () => {
    overviewMocks({
      unseen: 5,
      threads: [{ unreadCount: 3 }, { unreadCount: 0 }],
      courses: [{ id: 'c9', name: 'Yetişkin Yüzme', status: 'DRAFT', acceptingApplications: true }],
    })
    const { w } = await mountAt('/panel', OverviewView)
    expect(w.find('[data-test="nothing"]').exists()).toBe(false)
    expect(w.find('[data-test="group-waiting"]').exists()).toBe(true)
    expect(w.find('[data-test="group-courses"]').exists()).toBe(true)
    expect(w.find('[data-test="group-provider"]').exists()).toBe(false)
    const waiting = w.findAll('[data-test="group-waiting"] [data-test="line"]')
    expect(waiting).toHaveLength(2)
    expect(waiting[0]!.text()).toContain('5 yeni başvuru')
    expect(waiting[0]!.find('a').attributes('href')).toBe('/panel/applications')
    expect(waiting[1]!.find('a').attributes('href')).toBe('/panel/messages')
    expect(w.find('[data-test="group-courses"] a').attributes('href')).toBe('/panel/courses/c9')
  })

  it('shows the Kurum group for a location without a pin, and nothing about the plan while it is not enforced', async () => {
    overviewMocks({ locations: [{ id: 'l1', label: 'Moda havuzu', hasCoordinates: false }], membership: { state: 'NONE', enforce: false } })
    const { w } = await mountAt('/panel', OverviewView)
    const lines = w.findAll('[data-test="group-provider"] [data-test="line"]')
    expect(lines).toHaveLength(1)
    expect(lines[0]!.text()).toContain('Moda havuzu')
  })

  it('draws each group as a surface card with the number of its lines', async () => {
    overviewMocks({ unseen: 5, threads: [{ unreadCount: 3 }], courses: [] })
    const { w } = await mountAt('/panel', OverviewView)
    const waiting = w.get('[data-test="group-waiting"]')
    expect(waiting.classes()).toEqual(expect.arrayContaining(['surface', 'g-waiting']))
    expect(waiting.get('[data-test="group-count"]').text()).toBe('2')
    expect(waiting.get('[data-test="line"] a').classes()).toContain('secondary')
  })

  it('does not link to the public page any more (it is on Kurum bilgileri)', async () => {
    overviewMocks()
    const { w } = await mountAt('/panel', OverviewView)
    expect(w.find('[data-test="public-page"]').exists()).toBe(false)
  })

  it('a source that fails does not hide the others', async () => {
    overviewMocks({ unseen: 2 })
    vi.mocked(providerApi.locations).mockRejectedValue(new ApiError(500, 'X', 'x'))
    const { w } = await mountAt('/panel', OverviewView)
    expect(w.find('[data-test="group-waiting"]').text()).toContain('2 yeni başvuru')
    expect(w.find('[data-test="group-provider"] [data-test="group-failed"]').text()).toBe(t.panelHome.loadFailed)
    expect(w.find('[data-test="nothing"]').exists()).toBe(false)
  })
})

const NUMS = { impressions: 1240, pageViews: 310, contactTaps: 4, applyStarts: 42, applications: 28 }
const ZERO = { impressions: 0, pageViews: 0, contactTaps: 0, applyStarts: 0, applications: 0 }
const period = { from: '2026-11-10', to: '2026-12-09' }

function statsMocks(o: { funnel?: unknown; apps?: unknown; who?: unknown; demand?: unknown } = {}) {
  vi.mocked(courseApi.list).mockResolvedValue(
    paged([{ id: '123e4567-e89b-12d3-a456-426614174000', name: 'Voleybol', status: 'PUBLISHED' }, { id: 'd', name: 'Taslak', status: 'DRAFT' }]) as never,
  )
  vi.mocked(statsApi.funnel).mockImplementation(async () =>
    (o.funnel ?? {
      period, previousPeriod: period, granularity: 'WEEK', total: NUMS, previousTotal: ZERO,
      series: [
        { bucketStart: '2026-11-30', numbers: { ...ZERO, applications: 11 } },
        { bucketStart: '2026-12-07', numbers: { ...ZERO, applications: 17 } },
      ],
    }) as never,
  )
  vi.mocked(statsApi.applications).mockImplementation(async () =>
    (o.apps ?? { period, total: { applications: 28, byStatus: { SUBMITTED: 5, ACCEPTED: 20, REJECTED: 3 }, acceptedEver: 20, rejected: 3, acceptanceRate: 0.8696, rejectionReasons: {} } }) as never,
  )
  vi.mocked(statsApi.whoApplies).mockImplementation(async () =>
    (o.who ?? {
      period,
      ageDistribution: {
        total: { count: 28, suppressed: false },
        buckets: [{ from: 6, to: 9, count: 12, suppressed: false }, { from: 10, to: 12, count: 4, suppressed: true }, { from: 13, to: null, count: 8, suppressed: false }],
      },
      gradeDistribution: { total: { count: 0, suppressed: false }, buckets: [] },
      genderSplit: { total: { count: 28, suppressed: false }, male: { count: 15, suppressed: false }, female: { count: 13, suppressed: false } },
      supportNeeds: { applicants: { count: 28, suppressed: false }, withSupportNeeds: { count: null, suppressed: true } },
    }) as never,
  )
  vi.mocked(statsApi.demand).mockImplementation(async () =>
    (o.demand ?? {
      period, districts: [{ id: 1, name: 'Kadıköy', cityName: 'İstanbul' }],
      topBranches: [{ branchId: 1, name: 'Voleybol', searches: { count: 140, suppressed: false } }],
      ageBands: [], peakDays: [{ dayOfWeek: 1, searches: { count: 30, suppressed: false } }],
      unmetDemand: [{ branchId: 1, branchName: 'Voleybol', districtId: 1, districtName: 'Kadıköy', searches: { count: 140, suppressed: false }, zeroResultSearches: { count: null, suppressed: true }, averageResults: 1 }],
      accessibility: { searchesWithDisabilityFilter: { count: 9, suppressed: false }, sharePercent: 6.4 },
    }) as never,
  )
}

describe('İstatistikler', () => {
  it('shows the numbers in text and tables', async () => {
    statsMocks()
    const { w } = await mountAt('/panel/stats', StatsView)
    const steps = w.findAll('[data-test="funnel-step"]')
    expect(steps).toHaveLength(4)
    expect(steps[0]!.text()).toContain('1.240')
    expect(w.findAll('[data-test="funnel-rate"]')).toHaveLength(3)
    // the weekly table repeats the chart
    const weeks = w.findAll('[data-test="week-row"]')
    expect(weeks.map((r) => r.findAll('th, td')[1]!.text())).toEqual(['11', '17'])
    expect(w.find('[data-test="chart"] svg').attributes('role')).toBe('img')
    expect(w.find('[data-test="chart"] svg').attributes('aria-label')).toContain('toplam 28')
    expect(w.findAll('[data-test="status-row"]')).toHaveLength(3)
    expect(w.find('[data-test="acceptance"]').text()).toContain('%87')
  })

  it('hides small groups: words instead of a number', async () => {
    statsMocks()
    const { w } = await mountAt('/panel/stats', StatsView)
    const rows = w.findAll('[data-test="bar-row"]')
    const hidden = rows.filter((r) => r.find('[data-test="bar-hidden"]').exists())
    expect(hidden.length).toBeGreaterThanOrEqual(1)
    expect(hidden[0]!.text()).toContain(t.stats.notEnough)
    expect(hidden[0]!.text()).not.toContain('4')
    expect(w.find('[data-test="unmet-row"]').text()).toContain(t.stats.notEnough)
    expect(w.text()).toContain(t.stats.privacyNote)
  })

  it('asks the API for the period and course in the address', async () => {
    statsMocks()
    const id = '123e4567-e89b-12d3-a456-426614174000'
    await mountAt(`/panel/stats?period=90&course=${id}`, StatsView)
    const q = vi.mocked(statsApi.applications).mock.calls[0]![1]
    expect(q.courseId).toBe(id)
    expect(q.from < q.to).toBe(true)
    // demand has no course filter in the API, the page still sends a query shape without using it
    expect(vi.mocked(statsApi.funnel).mock.calls[0]![2]).toBe('WEEK')
  })

  it('writes a changed period and course back to the address', async () => {
    statsMocks()
    const { w, router } = await mountAt('/panel/stats', StatsView)
    await w.find('[data-test="period"]').setValue('90')
    await flushPromises()
    expect(router.currentRoute.value.query.period).toBe('90')
    await w.find('[data-test="course"]').setValue('123e4567-e89b-12d3-a456-426614174000')
    await flushPromises()
    expect(router.currentRoute.value.query.course).toBe('123e4567-e89b-12d3-a456-426614174000')
    expect(router.currentRoute.value.query.period).toBe('90')
    // a draft is not offered
    expect(w.find('[data-test="course"]').text()).not.toContain('Taslak')
  })

  it('a new kurum sees the one sentence, and demand stays', async () => {
    statsMocks({
      funnel: { period, previousPeriod: period, granularity: 'WEEK', total: ZERO, previousTotal: ZERO, series: [] },
      apps: { period, total: { applications: 0, byStatus: {}, acceptedEver: 0, rejected: 0, acceptanceRate: null, rejectionReasons: {} } },
    })
    const { w } = await mountAt('/panel/stats', StatsView)
    expect(w.find('[data-test="stats-empty"]').text()).toContain(t.stats.empty)
    expect(w.find('[data-test="funnel"]').exists()).toBe(false)
    expect(w.find('[data-test="unmet"]').exists()).toBe(true)
  })

  it('a plan without the funnel or demand shows a note, the rest still works', async () => {
    statsMocks()
    vi.mocked(statsApi.funnel).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))
    vi.mocked(statsApi.demand).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))
    const { w } = await mountAt('/panel/stats', StatsView)
    expect(w.find('[data-test="funnel-locked"]').text()).toBe(t.stats.locked)
    expect(w.find('[data-test="demand-locked"]').text()).toBe(t.stats.locked)
    expect(w.find('[data-test="statuses"]').exists()).toBe(true)
    expect(w.find('[data-test="weeks"]').exists()).toBe(false)
  })
})
