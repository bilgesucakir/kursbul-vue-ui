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
vi.mock('@/api/stats', () => ({ statsApi: { funnel: vi.fn(), overview: vi.fn(), applications: vi.fn(), whoApplies: vi.fn(), demand: vi.fn(), export: vi.fn(), summary: vi.fn() } }))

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
      { path: '/panel/membership', component: page },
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

const VOLLEY = '123e4567-e89b-12d3-a456-426614174000'

function statsMocks(o: { funnel?: unknown; overview?: unknown; apps?: unknown; who?: unknown; demand?: unknown } = {}) {
  vi.mocked(courseApi.list).mockResolvedValue(
    paged([{ id: VOLLEY, name: 'Voleybol', status: 'PUBLISHED' }, { id: 'd', name: 'Taslak', status: 'DRAFT' }]) as never,
  )
  vi.mocked(statsApi.funnel).mockImplementation(async () =>
    (o.funnel ?? {
      period, previousPeriod: period, granularity: 'WEEK', total: NUMS, previousTotal: { ...NUMS, impressions: 1000, applications: 24 },
      courses: [{ courseId: VOLLEY, name: 'Voleybol', current: { ...NUMS, pageViews: 300, applications: 27 }, previous: ZERO }],
      series: [
        { bucketStart: '2026-11-30', numbers: { ...ZERO, applications: 11 } },
        { bucketStart: '2026-12-07', numbers: { ...ZERO, applications: 17 } },
      ],
    }) as never,
  )
  vi.mocked(statsApi.overview).mockImplementation(async () =>
    (o.overview ?? { period, courses: [{ courseId: VOLLEY, name: 'Voleybol', type: 'SPORTS', applications: 27, acceptedViaApp: 19 }] }) as never,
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
      // the API sends null for grades when no course is Eğitim
      gradeDistribution: null,
      genderSplit: { total: { count: 28, suppressed: false }, male: { count: 15, suppressed: false }, female: { count: 13, suppressed: false } },
      supportNeeds: { applicants: { count: 28, suppressed: false }, withSupportNeeds: { count: null, suppressed: true } },
    }) as never,
  )
  vi.mocked(statsApi.demand).mockImplementation(async () =>
    (o.demand ?? {
      period, districts: [{ id: 1, name: 'Kadıköy', cityName: 'İstanbul' }],
      topBranches: [{ branchId: 1, name: 'Voleybol', searches: { count: 140, suppressed: false } }],
      ageBands: [], peakDays: [], unmetDemand: [],
      accessibility: { searchesWithDisabilityFilter: { count: 9, suppressed: false }, sharePercent: 6.4 },
    }) as never,
  )
}

const card = (w: { find: (s: string) => { text: () => string; exists: () => boolean } }, id: string) => w.find(`section[aria-labelledby="${id}"]`)

describe('İstatistikler', () => {
  it('shows the tiles with the change from the period before, and the funnel from seen to accepted', async () => {
    statsMocks()
    const { w } = await mountAt('/panel/stats', StatsView)
    expect(w.find('[data-test="tile-impressions"]').text()).toContain('1.240')
    expect(w.find('[data-test="tile-impressions"]').text()).toContain('+%24')
    expect(w.find('[data-test="tile-applications"]').text()).toContain('+4')
    expect(w.find('[data-test="tile-accepted"]').text()).toContain('20')
    const steps = w.findAll('[data-test="funnel-step"]')
    expect(steps.map((x) => x.text())).toEqual([
      expect.stringContaining('1.240'), expect.stringContaining('310'), expect.stringContaining('28'), expect.stringContaining('20'),
    ])
    expect(w.findAll('[data-test="funnel-rate"]')).toHaveLength(3)
  })

  it('downloads the period on the page as Excel, and says that the file has every course when one is chosen', async () => {
    statsMocks()
    vi.mocked(statsApi.export).mockResolvedValue('istatistikler-26-12-2026.xlsx')
    vi.mocked(statsApi.summary).mockResolvedValue('ozet-rapor.pdf')
    const { w } = await mountAt('/panel/stats?period=90&course=3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b', StatsView)
    await w.find('[data-test=export]').trigger('click')
    await flushPromises()
    const [provider, q] = vi.mocked(statsApi.export).mock.calls[0]!
    expect(provider).toBe('p1')
    expect((Date.parse(q.to) - Date.parse(q.from)) / 86_400_000).toBe(89)
    expect(w.text()).toContain(t.stats.export.doneAllCourses('istatistikler-26-12-2026.xlsx'))
    await w.find('[data-test=export-pdf]').trigger('click')
    await flushPromises()
    expect(vi.mocked(statsApi.summary).mock.calls[0]).toEqual([provider, q])
    expect(w.text()).toContain('ozet-rapor.pdf')
  })

  it('the downloads are off while no course was ever published', async () => {
    vi.mocked(courseApi.list).mockResolvedValue({ items: [{ id: 'c9', name: 'Taslak', status: 'DRAFT' }], page: 0, size: 100, totalElements: 1, totalPages: 1 } as never)
    const { w } = await mountAt('/panel/stats?period=90&course=3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b', StatsView)
    expect(w.find('[data-test=export]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-test=export-pdf]').attributes('disabled')).toBeDefined()
  })

  it('says so when the hourly download limit is reached, and the button works again', async () => {
    statsMocks()
    vi.mocked(statsApi.export).mockRejectedValue(new ApiError(429, 'RATE_LIMITED', ''))
    const { w } = await mountAt('/panel/stats', StatsView)
    await w.find('[data-test=export]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.stats.export.rateLimited)
    expect(w.find('[data-test=export]').attributes('disabled')).toBeUndefined()
  })

  it('draws the weekly bars with their numbers, the course table, the status and gender donuts', async () => {
    statsMocks()
    const { w } = await mountAt('/panel/stats', StatsView)
    expect(w.find('[data-test="chart"] svg').attributes('aria-label')).toContain('toplam 28')
    expect(w.findAll('[data-test="chart"] [data-test="bar-value"]').map((x) => x.text())).toEqual(['11', '17'])
    const row = w.find('[data-test="course-row"]')
    expect(row.text()).toContain('Voleybol')
    expect(row.text()).toContain('300')
    expect(row.text()).toContain('19')
    const donuts = w.findAll('[data-test="donut"]')
    expect(donuts).toHaveLength(2)
    expect(donuts[0]!.findAll('[data-test="legend-row"]')).toHaveLength(3)
    expect(donuts[0]!.find('svg').attributes('aria-label')).toContain(t.stats.applications.statuses.ACCEPTED!)
    expect(w.find('[data-test="acceptance"]').text()).toContain('%87')
    expect(donuts[1]!.text()).toContain(t.stats.who.female)
  })

  it('hides small groups: words instead of a number, with the privacy note', async () => {
    statsMocks()
    const { w } = await mountAt('/panel/stats', StatsView)
    const hidden = w.findAll('[data-test="bar-row"]').filter((r) => r.find('[data-test="bar-hidden"]').exists())
    expect(hidden.length).toBeGreaterThanOrEqual(1)
    expect(hidden[0]!.text()).toContain(t.stats.notEnough)
    expect(hidden[0]!.text()).not.toContain('4')
    expect(w.text()).toContain(t.stats.privacyNote)
  })

  it('asks the API for the period and course in the address', async () => {
    statsMocks()
    await mountAt(`/panel/stats?period=90&course=${VOLLEY}`, StatsView)
    const q = vi.mocked(statsApi.applications).mock.calls[0]![1]
    expect(q.courseId).toBe(VOLLEY)
    expect(q.from < q.to).toBe(true)
    expect(vi.mocked(statsApi.funnel).mock.calls[0]![2]).toBe('WEEK')
    expect(vi.mocked(statsApi.overview).mock.calls[0]![1].courseId).toBe(VOLLEY)
  })

  it('the period and the course are selects and write back to the address', async () => {
    statsMocks()
    const { w, router } = await mountAt('/panel/stats', StatsView)
    expect(w.findAll('[data-test="period"] option').map((b) => b.text())).toEqual(['Son 7 gün', 'Son 30 gün', 'Son 90 gün', 'Son 1 yıl'])
    expect((w.get('[data-test=period]').element as HTMLSelectElement).value).toBe('30')
    await w.get('[data-test=period]').setValue('90')
    await flushPromises()
    expect(router.currentRoute.value.query.period).toBe('90')
    await w.find('[data-test="course"]').setValue(VOLLEY)
    await flushPromises()
    expect(router.currentRoute.value.query.course).toBe(VOLLEY)
    expect(router.currentRoute.value.query.period).toBe('90')
    expect(w.find('[data-test="course"]').text()).not.toContain('Taslak')
  })

  it('a new kurum sees every card with its title and "Yeterli veri yok"', async () => {
    statsMocks({
      funnel: { period, previousPeriod: period, granularity: 'WEEK', total: ZERO, previousTotal: ZERO, courses: [], series: [] },
      overview: { period, courses: [] },
      apps: { period, total: { applications: 0, byStatus: {}, acceptedEver: 0, rejected: 0, acceptanceRate: null, rejectionReasons: {} } },
      who: {
        period,
        ageDistribution: { total: { count: 0, suppressed: false }, buckets: [] },
        gradeDistribution: { total: { count: 0, suppressed: false }, buckets: [] },
        genderSplit: { total: { count: 0, suppressed: false }, male: { count: 0, suppressed: false }, female: { count: 0, suppressed: false } },
        supportNeeds: { applicants: { count: 0, suppressed: false }, withSupportNeeds: { count: 0, suppressed: false } },
      },
      demand: { period, districts: [], topBranches: [], ageBands: [], peakDays: [], unmetDemand: [], accessibility: { searchesWithDisabilityFilter: { count: 0, suppressed: false }, sharePercent: null } },
    })
    const { w } = await mountAt('/panel/stats', StatsView)
    for (const [id, title] of [
      ['st-funnel', t.stats.cards.funnelTitle], ['st-weekly', t.stats.cards.weeklyTitle], ['st-courses', t.stats.cards.coursesTitle],
      ['st-status', t.stats.cards.statusTitle], ['st-ages', t.stats.cards.agesTitle], ['st-gender', t.stats.cards.genderTitle], ['st-demand', t.stats.cards.demandTitle],
    ] as const) {
      expect(card(w, id).text(), id).toContain(title)
      expect(card(w, id).text(), id).toContain(t.stats.notEnough)
    }
    expect(w.find('[data-test="funnel"]').exists()).toBe(false)
    expect(w.find('[data-test="donut"]').exists()).toBe(false)
  })

  it('a plan without the funnel or demand shows a note there, the rest still works', async () => {
    statsMocks()
    vi.mocked(statsApi.funnel).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))
    vi.mocked(statsApi.demand).mockRejectedValue(new ApiError(403, 'PLAN_FEATURE_NOT_INCLUDED', 'x'))
    const { w } = await mountAt('/panel/stats', StatsView)
    expect(card(w, 'st-funnel').text()).toContain(t.stats.locked)
    expect(card(w, 'st-demand').text()).toContain(t.stats.locked)
    expect(w.findAll('[data-test="donut"]')).toHaveLength(2)
    // the course table still has applications and accepted, without the views column
    expect(w.find('[data-test="course-row"]').text()).toContain('27')
    expect(w.find('[data-test="course-table"]').text()).not.toContain(t.stats.cards.cols.views)
  })
})
