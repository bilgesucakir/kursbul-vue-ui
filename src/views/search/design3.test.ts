import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { CourseCard } from '@/api/types'
import { setLang, t } from '@/i18n'
import CourseFinder from '@/components/search/CourseFinder.vue'
import CourseRowD3 from '@/components/search/CourseRowD3.vue'
import TypePills from '@/components/search/TypePills.vue'
import SearchFilterPanel from '@/components/search/SearchFilterPanel.vue'
import SiteHeader from '@/components/SiteHeader.vue'

vi.mock('@/composables/useUnreadNotifications', () => ({ unread: { state: { count: 0 } }, useUnreadNotifications: () => undefined }))
vi.mock('@/api/reference', () => ({ referenceApi: { cities: vi.fn(), districts: vi.fn(), neighborhoods: vi.fn(), branches: vi.fn(async () => []) } }))

setLang('tr')

const card = (over: Partial<CourseCard> = {}): CourseCard =>
  ({
    id: 'c1', name: 'Mini Voleybol', type: 'SPORTS', lessonFormat: 'GROUP',
    provider: { id: 'p1', name: 'Kadıköy Voleybol Kulübü', type: 'CLUB' },
    branch: { id: 1, slug: 'volleyball', nameTr: 'Voleybol', nameEn: 'Volleyball' }, customBranchName: null, subBranches: [],
    locationMode: 'VENUE', online: false, cityName: 'İstanbul', districtName: 'Kadıköy', neighborhoodName: null, exactVenue: null, distanceKm: null,
    ageMin: 7, ageMax: 10, gradeMin: null, gradeMax: null, allGradeLevels: false, gender: null,
    schedule: [{ dayOfWeek: 2, startTime: '17:00:00', endTime: '18:00:00' }],
    sessionsPerWeek: 1, hoursPerWeek: 1, free: false, priceAmount: 1200, currency: 'TRY', billingPeriod: 'MONTHLY', monthlyPrice: 1200,
    hasActiveDiscount: false, discountType: null, discountValue: null, discountedPriceAmount: null, discountEndsAt: null,
    periodType: 'ALL_YEAR', startDate: null, endDate: null, capacity: 20, acceptingApplications: true, level: null,
    badges: { tryoutRequired: false, freeTrial: false, para: false, inclusive: false, disabilityApproach: 'STANDARD', wheelchairAccessible: false, healthWarning: false },
    publishedAt: '2026-12-01T10:00:00Z', thumbnailUrl: null, ...over,
  }) as unknown as CourseCard

async function router() {
  const r = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' }, meta: { design3: true } }] })
  await r.push('/courses')
  await r.isReady()
  return r
}

describe('Design 3.0: Kurs ara pieces', () => {
  it('the type pills name every type, say which is chosen, and add or remove a type', async () => {
    const w = mount(TypePills, { props: { types: ['SPORTS'] } })
    const pills = w.findAll('button.type')
    expect(pills).toHaveLength(5)
    expect(pills.map((p) => p.text())).toEqual([t.courses.types.SPORTS, t.courses.types.ART, t.courses.types.MUSIC, t.courses.types.CRAFTS_HOBBIES, t.courses.types.EDUCATION])
    expect(pills[0]!.attributes('aria-pressed')).toBe('true')
    expect(pills[1]!.attributes('aria-pressed')).toBe('false')
    await pills[1]!.trigger('click')
    expect(w.emitted('change')![0]).toEqual([['SPORTS', 'ART']])
    await pills[0]!.trigger('click')
    expect(w.emitted('change')![1]).toEqual([[]])
    expect(w.get('[role="group"]').attributes('aria-label')).toBe(t.search.typesLabel)
  })

  it('a result row shows initials in the type colour, the branch, the days in bold, the price and the kurum link', async () => {
    const r = await router()
    const w = mount(CourseRowD3, { props: { card: card() }, global: { plugins: [r], stubs: { SaveButton: true } } })
    expect(w.classes()).toContain('type-sports')
    expect(w.get('.logo').text()).toBe('KV')
    expect(w.get('.tag').text()).toBe('Voleybol')
    expect(w.get('.name a').attributes('href')).toBe('/courses/c1')
    expect(w.get('.provider').attributes('href')).toBe('/providers/p1')
    expect(w.find('.meta b').exists()).toBe(true)
    expect(w.find('.free').exists()).toBe(false)
    expect(w.get('[data-test="price"]').text()).toContain('1.200')
  })

  it('a free course gets the green "Ücretsiz" pill, a course that is not taking applications says so', async () => {
    const r = await router()
    const w = mount(CourseRowD3, { props: { card: card({ free: true, priceAmount: null, monthlyPrice: null, acceptingApplications: false }) }, global: { plugins: [r], stubs: { SaveButton: true } } })
    expect(w.get('.free').text()).toBe(t.search.free)
    expect(w.text()).toContain(t.search.notAccepting)
  })

  it('the finder is the yellow card with one Başla button that opens the same dialog', async () => {
    const w = mount(CourseFinder, { props: { card: true }, global: { plugins: [await router()] }, attachTo: document.body })
    expect(w.get('[data-test="finder-card"]').text()).toContain(t.finder.cardTitle)
    expect(w.findAll('[data-test="finder-open"]')).toHaveLength(1)
    expect(w.get('[data-test="finder-open"]').text()).toBe(t.finder.cardStart)
    w.unmount()
  })

  it('the filters sheet is a dialog at every width with `sheet`', async () => {
    const w = mount(SearchFilterPanel, { props: { filters: {}, total: null, open: true, sheet: true } })
    await flushPromises()
    expect(w.get('[data-test="filter-panel"]').attributes('role')).toBe('dialog')
    expect(w.get('[data-test="filter-panel"]').classes()).toContain('sheet')
    expect(w.find('[data-test="filters-close"]').exists()).toBe(true)
    const plain = mount(SearchFilterPanel, { props: { filters: {}, total: null, open: false } })
    expect(plain.get('[data-test="filter-panel"]').attributes('role')).toBeUndefined()
  })

  it('the header sits on the band only on a Design 3.0 route', async () => {
    const on = mount(SiteHeader, { global: { plugins: [await router()] } })
    expect(on.get('header').classes()).toContain('d3')
    expect(on.get('.brand').text()).toBe(t.brand)
    const other = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
    await other.push('/x')
    await other.isReady()
    const off = mount(SiteHeader, { global: { plugins: [other] } })
    expect(off.get('header').classes()).not.toContain('d3')
  })
})
