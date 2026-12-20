import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseCard, Paged } from '@/api/types'
import { setLang } from '@/i18n'
import CourseFinder from './CourseFinder.vue'

vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn(), savedCourseIds: vi.fn(), savedCourses: vi.fn(), saveCourse: vi.fn(), unsaveCourse: vi.fn() },
}))
vi.mock('@/api/search', () => ({ searchApi: { courses: vi.fn() } }))
vi.mock('@/api/reference', () => ({ referenceApi: { cities: vi.fn(), districts: vi.fn(), branches: vi.fn() } }))

setLang('tr')

HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
  this.dispatchEvent(new Event('close'))
}

const card = (id: string): CourseCard =>
  ({
    id, name: `Kurs ${id}`, type: 'SPORTS', lessonFormat: 'GROUP', provider: { id: 'p1', name: 'Kulüp', type: 'CLUB' },
    branch: { id: 1, slug: 'v', nameTr: 'Voleybol', nameEn: 'Volleyball' }, customBranchName: null, subBranches: [], locationMode: 'VENUE', online: false,
    cityName: 'İstanbul', districtName: 'Kadıköy', neighborhoodName: null, exactVenue: null, distanceKm: null, ageMin: 8, ageMax: 12, gradeMin: null, gradeMax: null,
    allGradeLevels: false, gender: null, schedule: [], sessionsPerWeek: 2, hoursPerWeek: 2, free: false, priceAmount: 1200, currency: 'TRY', billingPeriod: 'MONTHLY',
    monthlyPrice: 1200, hasActiveDiscount: false, discountType: null, discountValue: null, discountedPriceAmount: null, discountEndsAt: null, periodType: 'ALL_YEAR',
    startDate: null, endDate: null, capacity: 20, acceptingApplications: true, level: null,
    badges: { tryoutRequired: false, freeTrial: false, para: false, inclusive: false, disabilityApproach: 'STANDARD', wheelchairAccessible: false, healthWarning: false },
    publishedAt: '2026-12-01T10:00:00Z', thumbnailUrl: null,
  }) as CourseCard

const page = (items: CourseCard[], total = items.length): Paged<CourseCard> => ({ items, page: 0, size: 5, totalElements: total, totalPages: 1 })

const branch = (id: number, nameTr: string, featured = false) => ({ id, slug: nameTr, categoryId: 1, type: 'SPORTS' as const, nameTr, nameEn: nameTr, featured, subBranches: [] })

async function setup() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }, { path: '/courses', component: { template: '<div />' } }, { path: '/courses/:id', component: { template: '<div />' } }, { path: '/providers/:id', component: { template: '<div />' } }] })
  await router.push('/')
  const w = mount(CourseFinder, { global: { plugins: [router] }, attachTo: document.body })
  await w.get('[data-test="finder-open"]').trigger('click')
  await flushPromises()
  return { w, router }
}
const click = async (w: Awaited<ReturnType<typeof setup>>['w'], sel: string) => {
  await w.get(sel).trigger('click')
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(searchApi.courses).mockReset().mockResolvedValue(page([card('a'), card('b')], 7))
  vi.mocked(referenceApi.cities).mockReset().mockResolvedValue([{ id: 34, slug: 'istanbul', name: 'İstanbul', plateCode: 34 }])
  vi.mocked(referenceApi.districts).mockReset().mockResolvedValue([{ id: 2, slug: 'kadikoy', name: 'Kadıköy', centroid: null }])
  vi.mocked(referenceApi.branches).mockReset().mockResolvedValue([branch(12, 'Voleybol', true), branch(13, 'Yüzme')] as never)
})

describe('CourseFinder', () => {
  it('asks the questions one by one with a progress count, and searches with the filters of the answers', async () => {
    const { w } = await setup()
    expect(w.get('[data-test="finder"]').attributes('open')).toBeDefined()
    expect(w.get('h2').text()).toBe('Kursu kim için arıyorsunuz?')
    expect(w.find('[data-test="progress"]').exists() && w.get('[data-test="progress"]').text()).toBe('1 / 7')

    await click(w, '[data-test="who-child"]')
    expect(w.get('[data-test="progress"]').text()).toBe('2 / 7')
    await w.findAll('button.opt.age').find((b) => b.text() === '9')!.trigger('click')
    await flushPromises()
    await click(w, '[data-test="type-SPORTS"]')
    expect(referenceApi.branches).toHaveBeenCalledWith('SPORTS')
    await w.findAll('[data-test="branch"]').find((b) => b.text() === 'Voleybol')!.trigger('click')
    await w.findAll('[data-test="branch"]').find((b) => b.text() === 'Yüzme')!.trigger('click')
    await click(w, '[data-test="branch-next"]')
    await w.get('[data-test="city"]').setValue('34')
    await flushPromises()
    await w.get('[data-test="district"]').setValue('2')
    await click(w, '[data-test="place-next"]')
    await click(w, '[data-test="day-6"]')
    await click(w, '[data-test="day-7"]')
    await click(w, '[data-test="days-next"]')
    await click(w, '[data-test="format-GROUP"]')
    await click(w, '[data-test="budget-1000"]')
    await click(w, '[data-test="free-trial"]')
    await click(w, '[data-test="budget-next"]')

    expect(searchApi.courses).toHaveBeenCalledWith({ age: 9, types: ['SPORTS'], branchIds: [12, 13], cityId: 34, districtId: 2, days: [6, 7], lessonFormat: ['GROUP'], maxPrice: 1000, freeTrial: true }, 1, 5)
    expect(w.findAll('[data-test="results"] li')).toHaveLength(2)
    expect(w.get('h2').text()).toBe('7 kurs bulundu')
  })

  it('every question can be skipped; skipping all asks for the newest courses', async () => {
    const { w } = await setup()
    await click(w, '[data-test="skip"]')
    for (let i = 0; i < 6; i++) await click(w, '[data-test="skip"]')
    expect(searchApi.courses).toHaveBeenCalledWith({}, 1, 5)
  })

  it('goes back one step, also out of the branch list', async () => {
    const { w } = await setup()
    await click(w, '[data-test="who-self"]')
    expect(w.find('[data-test="age-input"]').exists()).toBe(true)
    await click(w, '[data-test="skip"]')
    await click(w, '[data-test="type-ART"]')
    expect(w.find('[data-test="branch-any"]').exists()).toBe(true)
    await click(w, '[data-test="back"]')
    expect(w.find('[data-test="type-ART"]').exists()).toBe(true)
    await click(w, '[data-test="back"]')
    expect(w.find('[data-test="age-input"]').exists()).toBe(true)
  })

  it('checks the age of an adult', async () => {
    const { w } = await setup()
    await click(w, '[data-test="who-self"]')
    await w.get('[data-test="age-input"]').setValue('12')
    await w.get('form').trigger('submit')
    expect(w.find('[role="alert"]').text()).toContain('18 ile 99')
    await w.get('[data-test="age-input"]').setValue('34')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test="type-SPORTS"]').exists()).toBe(true)
  })

  it('with no result it offers to widen, one tap, and searches again', async () => {
    vi.mocked(searchApi.courses).mockResolvedValueOnce(page([])).mockResolvedValueOnce(page([card('a')]))
    const { w } = await setup()
    await click(w, '[data-test="who-self"]')
    await click(w, '[data-test="skip"]')
    await click(w, '[data-test="type-SPORTS"]')
    await w.findAll('[data-test="branch"]')[0]!.trigger('click')
    await click(w, '[data-test="branch-next"]')
    for (let i = 0; i < 4; i++) await click(w, '[data-test="skip"]')
    expect(w.find('[data-test="empty"]').exists()).toBe(true)
    await click(w, '[data-test="widen-branch"]')
    expect(vi.mocked(searchApi.courses).mock.calls[1]![0]).toEqual({ types: ['SPORTS'] })
    expect(w.findAll('[data-test="results"] li')).toHaveLength(1)
  })

  it('"Tüm sonuçları gör" opens Kurs ara with the same filters in the address and closes the dialog', async () => {
    const { w, router } = await setup()
    await click(w, '[data-test="who-child"]')
    await w.findAll('button.opt.age').find((b) => b.text() === '9')!.trigger('click')
    await flushPromises()
    await click(w, '[data-test="type-SPORTS"]')
    await click(w, '[data-test="branch-any"]')
    await click(w, '[data-test="branch-next"]')
    for (let i = 0; i < 4; i++) await click(w, '[data-test="skip"]')
    await click(w, '[data-test="see-all"]')
    expect(router.currentRoute.value.path).toBe('/courses')
    expect(router.currentRoute.value.query).toEqual({ types: 'SPORTS', age: '9' })
    expect(w.get('[data-test="finder"]').attributes('open')).toBeUndefined()
  })

  it('asks "Hangi spor branşı?" with the type in lower case', async () => {
    const { w } = await setup()
    await click(w, '[data-test="who-child"]')
    await w.findAll('button.opt.age').find((b) => b.text() === '9')!.trigger('click')
    await flushPromises()
    await click(w, '[data-test="type-SPORTS"]')
    expect(w.get('h2').text()).toBe('Hangi spor branşı?')
  })

  it('on the results step the close button is at the far right and the two buttons sit under the last result, not in the pinned footer', async () => {
    const { w } = await setup()
    for (let i = 0; i < 7; i++) await click(w, '[data-test="skip"]')
    expect(w.find('footer.foot').exists()).toBe(false)
    const body = w.get('.body')
    expect(body.find('[data-test="see-all"]').exists()).toBe(true)
    expect(body.find('[data-test="restart"]').exists()).toBe(true)
    const list = body.get('[data-test="results"]').element
    const seeAll = body.get('[data-test="see-all"]').element
    expect(list.compareDocumentPosition(seeAll) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // the close button is the last thing of the top row (the CSS pushes it to the right edge)
    expect(w.get('header.top').element.lastElementChild).toBe(w.get('[data-test="close"]').element)
  })

  it('starts over from the results', async () => {
    const { w } = await setup()
    for (let i = 0; i < 7; i++) await click(w, '[data-test="skip"]')
    await click(w, '[data-test="restart"]')
    expect(w.get('h2').text()).toBe('Kursu kim için arıyorsunuz?')
  })

  it('branches are chips that switch on and off, with a check on the chosen ones', async () => {
    const { w } = await setup()
    await click(w, '[data-test="skip"]')
    await click(w, '[data-test="skip"]')
    await click(w, '[data-test="type-SPORTS"]')
    const chips = () => w.findAll('[data-test="branch"]')
    await chips()[0]!.trigger('click')
    await chips()[1]!.trigger('click')
    expect(chips().map((c) => c.attributes('aria-pressed'))).toEqual(['true', 'true'])
    expect(chips()[0]!.find('svg').exists()).toBe(true)
    await chips()[0]!.trigger('click')
    expect(chips()[0]!.attributes('aria-pressed')).toBe('false')
    expect(w.get('[data-test="branch-any"]').attributes('aria-pressed')).toBe('false')
    await click(w, '[data-test="branch-any"]')
    expect(w.get('[data-test="branch-any"]').attributes('aria-pressed')).toBe('true')
  })

  it('days are multi-pick: single days, and the two shortcuts add or remove their days', async () => {
    const { w } = await setup()
    for (let i = 0; i < 4; i++) await click(w, '[data-test="skip"]')
    expect(w.get('h2').text()).toBe('Hangi günler size uyar?')
    expect(w.get('[data-test="days-next"]').attributes('disabled')).toBeDefined()
    await click(w, '[data-test="day-1"]')
    await click(w, '[data-test="day-6"]')
    expect(w.get('[data-test="day-1"]').attributes('aria-pressed')).toBe('true')
    expect(w.get('[data-test="day-2"]').attributes('aria-pressed')).toBe('false')
    await click(w, '[data-test="days-weekdays"]')
    await click(w, '[data-test="days-weekend"]')
    expect(['days-weekdays', 'days-weekend'].map((d) => w.get(`[data-test="${d}"]`).attributes('aria-pressed'))).toEqual(['true', 'true'])
    expect(w.findAll('[data-test^="day-"]').every((b) => b.attributes('aria-pressed') === 'true')).toBe(true)
    await click(w, '[data-test="days-weekend"]')
    expect(w.get('[data-test="day-7"]').attributes('aria-pressed')).toBe('false')
    expect(w.get('[data-test="day-1"]').attributes('aria-pressed')).toBe('true')
    await click(w, '[data-test="days-next"]')
    await click(w, '[data-test="skip"]')
    await click(w, '[data-test="budget-free"]')
    await click(w, '[data-test="budget-next"]')
    expect(searchApi.courses).toHaveBeenCalledWith({ days: [1, 2, 3, 4, 5], free: true }, 1, 5)
  })

  it('Pzt + Cmt sends days 1 and 6', async () => {
    const { w } = await setup()
    for (let i = 0; i < 4; i++) await click(w, '[data-test="skip"]')
    await click(w, '[data-test="day-1"]')
    await click(w, '[data-test="day-6"]')
    await click(w, '[data-test="days-next"]')
    for (let i = 0; i < 2; i++) await click(w, '[data-test="skip"]')
    expect(searchApi.courses).toHaveBeenCalledWith({ days: [1, 6] }, 1, 5)
  })

  it('the Design 3.0 dialog (arrow steps) comes with the d3 prop too, not only with the yellow card', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }] })
    await router.push('/')
    const w = mount(CourseFinder, { props: { d3: true }, global: { plugins: [router] }, attachTo: document.body })
    expect(w.find('[data-test="finder-card"]').exists()).toBe(false)
    await w.get('[data-test="finder-open"]').trigger('click')
    await flushPromises()
    expect(w.get('[data-test="finder"]').classes()).toContain('d3')
    expect(w.find('[data-test="finder-steps"]').exists()).toBe(true)
  })
})
