import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { accountApi } from '@/api/auth'
import { referenceApi } from '@/api/reference'
import { searchApi } from '@/api/search'
import type { CourseCard, Paged, PublicCourse, PublicProvider, SavedCourse } from '@/api/types'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import { savedCourses } from '@/search/saved'
import CoursesView from './CoursesView.vue'
import CourseView from './CourseView.vue'
import ProviderView from './ProviderView.vue'
import SavedView from './SavedView.vue'

// Never a real server: the API modules are replaced.
vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: { get: vi.fn(), savedCourseIds: vi.fn(), savedCourses: vi.fn(), saveCourse: vi.fn(), unsaveCourse: vi.fn() },
}))
vi.mock('@/api/search', () => ({
  searchApi: { courses: vi.fn(), map: vi.fn(), course: vi.fn(), provider: vi.fn(), applyStart: vi.fn(), contactTap: vi.fn() },
}))
vi.mock('@/api/reference', () => ({
  referenceApi: { cities: vi.fn(), districts: vi.fn(), neighborhoods: vi.fn(), branches: vi.fn() },
}))
// The map code is never loaded in these tests
vi.mock('@/components/map/loadMap', () => ({
  loadMapLibre: vi.fn(async () => {
    throw new Error('no map in tests')
  }),
}))

setLang('tr')

const card = (over: Partial<CourseCard> = {}): CourseCard => ({
  id: 'c1', name: 'Kız Voleybol Okulu', type: 'SPORTS', lessonFormat: 'GROUP',
  provider: { id: 'p1', name: 'Kadıköy Voleybol Kulübü', type: 'CLUB' },
  branch: { id: 1, slug: 'volleyball', nameTr: 'Voleybol', nameEn: 'Volleyball' }, customBranchName: null, subBranches: [],
  locationMode: 'VENUE', online: false, cityName: 'İstanbul', districtName: 'Kadıköy', neighborhoodName: null, exactVenue: null, distanceKm: null,
  ageMin: 8, ageMax: 12, gradeMin: null, gradeMax: null, allGradeLevels: false, gender: 'FEMALE',
  schedule: [{ dayOfWeek: 2, startTime: '17:00:00', endTime: '18:00:00' }, { dayOfWeek: 4, startTime: '17:00:00', endTime: '18:00:00' }],
  sessionsPerWeek: 2, hoursPerWeek: 2, free: false, priceAmount: 1200, currency: 'TRY', billingPeriod: 'MONTHLY', monthlyPrice: 1200,
  hasActiveDiscount: false, discountType: null, discountValue: null, discountedPriceAmount: null, discountEndsAt: null,
  periodType: 'ALL_YEAR', startDate: null, endDate: null, capacity: 20, acceptingApplications: true, level: null,
  badges: { tryoutRequired: false, freeTrial: false, para: false, inclusive: false, disabilityApproach: 'STANDARD', wheelchairAccessible: false, healthWarning: false },
  publishedAt: '2026-12-01T10:00:00Z', thumbnailUrl: 'https://img.example.test/c1/small.jpg', ...over,
})

const page = (items: CourseCard[], over: Partial<Paged<CourseCard>> = {}): Paged<CourseCard> => ({
  items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0, ...over,
})

const course = (over: Partial<PublicCourse> = {}): PublicCourse => ({
  ...card(), providerContact: { phone: '+90 212 555 00 00', email: 'info@kulup.example' }, description: 'İlk satır\nİkinci satır', adaptationsText: null,
  companionAllowed: null, disabilityTypes: [], disabilityOtherText: null, healthWarnings: null, healthReportRequired: false, equipmentNeeded: false,
  equipmentProvided: null, equipmentBuy: null, equipmentRent: null, equipmentDescription: null, equipmentCostNote: null, hasOtherFees: false,
  otherFees: [], priceNotes: null, instructorCount: 2, instructorNames: 'Ayşe, Mehmet', venueAccessibility: null, otherAccessibilityText: null,
  transitStops: [], photos: [], venuePhotos: [], ...over,
})

const provider = (over: Partial<PublicProvider> = {}): PublicProvider => ({
  id: 'p1', name: 'Kadıköy Voleybol Kulübü', providerType: 'CLUB', description: 'Kulüp hakkında\nikinci satır', contact: { phone: '+90 216 555 00 00', email: 'kulup@example.test' },
  website: 'https://kulup.example.test', socialLinks: { instagram: 'https://instagram.example.test/kulup', other: 'javascript:alert(1)' }, workingHours: null, workingHoursText: null,
  ageMin: null, ageMax: null, activitiesText: null, activeAthleteCount: null, worksWithDisabilities: null, disabilityApproach: null, disabilityTypes: [],
  staffExperienceText: null, disabilityNotes: null, disabilityOtherText: null, logo: { id: 'l1', width: 200, height: 200, urls: { small: 's', medium: 'https://img.example.test/l1/m.jpg', large: 'l' } }, cover: null,
  venues: [], serviceAreas: [], publishedCourseCount: 1, courses: [card()], ...over,
})

const pageStub = { template: '<div />' }

async function mountAt(component: object, path: string, routePath: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/courses', component: CoursesView },
      { path: '/courses/:id', component: CourseView },
      { path: '/courses/:id/apply', component: pageStub },
      { path: '/providers/:id', component: ProviderView },
      { path: '/saved', component: SavedView },
      { path: '/login', component: pageStub },
      { path: '/verify-email', component: pageStub },
      { path: routePath, component },
    ].filter((r, i, all) => all.findIndex((x) => x.path === r.path) === i),
  })
  await router.push(path)
  await router.isReady()
  const w = mount(component, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

const mountSearch = (path = '/courses') => mountAt(CoursesView, path, '/courses')
const mountCourse = (path = '/courses/c1') => mountAt(CourseView, path, '/courses/:id')

function signIn(type: 'USER' | 'PROVIDER_MANAGER' | null = 'USER', verified = true) {
  session.state.accountId = type ? 'acc-1' : null
  session.state.accountType = type
  session.state.emailVerified = verified
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  setLang('tr')
  savedCourses.reset()
  signIn(null)
  vi.mocked(referenceApi.cities).mockResolvedValue([{ id: 34, slug: 'istanbul', name: 'İstanbul', plateCode: 34 }])
  vi.mocked(referenceApi.districts).mockResolvedValue([{ id: 2, slug: 'kadikoy', name: 'Kadıköy', centroid: { lat: 40.99, lon: 29.03 } }])
  vi.mocked(referenceApi.neighborhoods).mockResolvedValue([])
  vi.mocked(referenceApi.branches).mockResolvedValue([])
  vi.mocked(searchApi.courses).mockResolvedValue(page([card()]))
  vi.mocked(searchApi.course).mockResolvedValue(course())
  vi.mocked(searchApi.provider).mockResolvedValue(provider())
  vi.mocked(searchApi.applyStart).mockResolvedValue(undefined)
  vi.mocked(searchApi.contactTap).mockResolvedValue(undefined)
  vi.mocked(accountApi.savedCourseIds).mockResolvedValue({ courseIds: [] })
  vi.mocked(accountApi.saveCourse).mockResolvedValue(undefined)
  vi.mocked(accountApi.unsaveCourse).mockResolvedValue(undefined)
})

/** Ticks the checkbox whose label has exactly this text. */
async function tick(w: ReturnType<typeof mount>, label: string) {
  const box = w.findAll('label').find((l) => l.text() === label)?.find('input')
  if (!box) throw new Error(`no checkbox "${label}"`)
  await box.setValue(true)
  await flushPromises()
}

describe('Kurs ara: filters live in the address', () => {
  it('reads the filters and the page from the address and ignores what it does not know', async () => {
    await mountSearch('/courses?types=SPORTS&age=9&bogus=1&page=2')
    expect(searchApi.courses).toHaveBeenCalledTimes(1)
    expect(searchApi.courses).toHaveBeenLastCalledWith({ types: ['SPORTS'], age: 9 }, 2)
  })

  it('ignores bad values instead of sending them', async () => {
    await mountSearch('/courses?age=abc&types=NOPE&lat=41&sort=DISTANCE')
    expect(searchApi.courses).toHaveBeenLastCalledWith({}, 1)
  })

  it('writes a changed filter into the address and searches again; back returns to the earlier search', async () => {
    const { w, router } = await mountSearch('/courses')
    await w.get('[data-test="type-SPORTS"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ types: 'SPORTS' })
    expect(searchApi.courses).toHaveBeenLastCalledWith({ types: ['SPORTS'] }, 1)
    router.back()
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    expect(searchApi.courses).toHaveBeenLastCalledWith({}, 1)
  })

  it('a new search starts at page one', async () => {
    const { w, router } = await mountSearch('/courses?page=3&types=ART')
    await w.get('[data-test="type-MUSIC"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.page).toBeUndefined()
    expect(router.currentRoute.value.query.types).toBe('ART,MUSIC')
  })

  it('writes the typed text into the address when Ara is pressed', async () => {
    const { w, router } = await mountSearch('/courses')
    await w.get('input[type="search"]').setValue('piyano')
    await w.get('form[role="search"]').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ q: 'piyano' })
  })

  it('shows the sports-only filters only when Spor is chosen, and Sınıf always', async () => {
    const { w } = await mountSearch('/courses')
    expect(w.text()).not.toContain(t.search.para)
    expect(w.text()).toContain(t.search.gradeLabel)
    await w.get('[data-test="type-SPORTS"]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.search.para)
  })

  it('picking a grade also picks Eğitim ("3. sınıf matematik")', async () => {
    const { w, router } = await mountSearch('/courses?q=matematik')
    await w.get('[data-test="grade"]').setValue('3')
    await flushPromises()
    const q = router.currentRoute.value.query
    expect(q.grade).toBe('3')
    expect(String(q.types)).toContain('EDUCATION')
    expect(q.q).toBe('matematik')
  })

  it('the discount filter is a plain checkbox that writes discounted=true', async () => {
    const { w, router } = await mountSearch('/courses')
    await tick(w, t.search.discounted)
    expect(router.currentRoute.value.query).toEqual({ discounted: 'true' })
  })

  /** Presses the chip button with exactly this text. */
  async function chip(w: ReturnType<typeof mount>, label: string) {
    const b = w.findAll('button.chip').find((x) => x.text() === label)
    if (!b) throw new Error(`no chip "${label}"`)
    await b.trigger('click')
    await flushPromises()
  }

  it('lesson format chips: one pressed is that value, none or all pressed is no filter', async () => {
    const { w, router } = await mountSearch('/courses')
    await chip(w, 'Grup')
    expect(router.currentRoute.value.query).toEqual({ lessonFormat: 'GROUP' })
    await chip(w, 'Birebir') // both pressed: no filter, both still look pressed
    expect(router.currentRoute.value.query).toEqual({})
    expect(w.findAll('button.chip').filter((x) => ['Grup', 'Birebir'].includes(x.text())).every((x) => x.attributes('aria-pressed') === 'true')).toBe(true)
    await chip(w, 'Grup') // only Birebir left
    expect(router.currentRoute.value.query).toEqual({ lessonFormat: 'ONE_TO_ONE' })
    await chip(w, 'Birebir') // none
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('price chips: Ücretsiz is free=true, Ücretli is free=false, both or none is unset', async () => {
    const { w, router } = await mountSearch('/courses')
    await chip(w, 'Ücretsiz')
    expect(router.currentRoute.value.query).toEqual({ free: 'true' })
    expect(w.find('input[aria-label^="Aylık ücret"]').exists()).toBe(false) // free only: no price range
    await chip(w, 'Ücretsiz')
    await chip(w, 'Ücretli')
    expect(router.currentRoute.value.query).toEqual({ free: 'false' })
    await chip(w, 'Ücretsiz')
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('the monthly price is two number fields with TL, written as minPrice and maxPrice', async () => {
    const { w, router } = await mountSearch('/courses')
    const [min, max] = w.findAll('input[aria-label^="Aylık ücret"]')
    await min!.setValue('500')
    await min!.trigger('change')
    await flushPromises()
    await max!.setValue('2500')
    await max!.trigger('change')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ minPrice: '500', maxPrice: '2500' })
  })

  it('day chips write the days, and the time fields write startAfter', async () => {
    const { w, router } = await mountSearch('/courses')
    await w.findAll('.chips.compact input[type="checkbox"]')[2]!.setValue(true)
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ days: '3' })
    await w.get('button[aria-haspopup="dialog"]').trigger('click') // the first time field: Başlangıç
    await w.findAll('ul.slots li').find((li) => li.text() === '17:00')!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ days: '3', startAfter: '17:00' })
  })

  it('shows the filters that are on as removable tags', async () => {
    const { w, router } = await mountSearch('/courses?types=ART&age=9')
    const tags = w.get('[data-test="active-filters"]')
    expect(tags.text()).toContain('Sanat')
    expect(tags.text()).toContain('9 yaş')
    await tags.get('button[aria-label="9 yaş filtresini kaldır"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ types: 'ART' })
  })

  it('clears every filter with one button but keeps the text and the place', async () => {
    const { w, router } = await mountSearch('/courses?q=voleybol&cityId=34&types=ART&age=9')
    await w.get('[data-test="clear-all-tags"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ q: 'voleybol', cityId: '34' })
    expect(w.find('[data-test="active-filters"]').exists()).toBe(false)
  })

  it('keeps the map view in the address', async () => {
    const { w, router } = await mountSearch('/courses?types=ART')
    await w.get('[data-test="view-map"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ types: 'ART', view: 'map' })
    await vi.waitFor(() => expect(w.find('[data-test="search-map"]').exists()).toBe(true)) // the map chunk loads on demand
  })

  it('starts a signed-in user at the home district of the profile when nothing is chosen', async () => {
    signIn('USER')
    vi.mocked(accountApi.get).mockResolvedValue({ homeCityId: 34, homeDistrictId: 2 } as never)
    const { router } = await mountSearch('/courses')
    expect(router.currentRoute.value.query).toEqual({ cityId: '34', districtId: '2' })
    expect(searchApi.courses).toHaveBeenCalledTimes(1)
    expect(searchApi.courses).toHaveBeenLastCalledWith({ cityId: 34, districtId: 2 }, 1)
  })

  it('does not replace a search that is already in the address with the home district', async () => {
    signIn('USER')
    vi.mocked(accountApi.get).mockResolvedValue({ homeCityId: 34, homeDistrictId: 2 } as never)
    await mountSearch('/courses?types=ART')
    expect(accountApi.get).not.toHaveBeenCalled()
    expect(searchApi.courses).toHaveBeenLastCalledWith({ types: ['ART'] }, 1)
  })
})

describe('Kurs ara: the phone filter panel', () => {
  it('opens full width with the filters button and closes with "Sonuçları göster"', async () => {
    const { w } = await mountSearch('/courses?types=ART')
    const panel = w.get('[data-test="filter-panel"]')
    expect(panel.classes()).not.toContain('open')
    expect(w.get('[data-test="filters-open"]').text()).toBe(t.search.filtersButtonCount(1))
    await w.get('[data-test="filters-open"]').trigger('click')
    expect(panel.classes()).toContain('open')
    expect(w.get('[data-test="show-results"]').text()).toBe(t.search.showResultsCount(1))
    await w.get('[data-test="show-results"]').trigger('click')
    expect(panel.classes()).not.toContain('open')
  })
})

describe('Kurs ara: results and states', () => {
  it('shows a row: photo with alt text, branch, name link, kurum, one line of facts with icons, price', async () => {
    const { w } = await mountSearch('/courses')
    const row = w.get('[data-course="c1"]')
    expect(row.get('img').attributes('alt')).toBe(t.search.photoAlt('Kız Voleybol Okulu'))
    expect(row.get('img').attributes('loading')).toBe('lazy')
    expect(row.get('h2 a').attributes('href')).toBe('/courses/c1')
    expect(row.text()).toContain('Kadıköy Voleybol Kulübü')
    expect(row.text()).toContain('Kadıköy')
    expect(row.get('.branch').text()).toBe('Voleybol')
    const facts = row.findAll('.fact').map((f) => f.text())
    expect(facts).toEqual(['Kadıköy', 'Salı, Perşembe 17:00–18:00', '8–12 yaş, Grup'])
    expect(row.text()).not.toContain('·')
    expect(row.get('[data-test="now-price"]').text()).toBe('1.200 TL')
  })

  it('a row without a photo shows a calm neutral box, no image', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(page([card({ thumbnailUrl: null })]))
    const { w } = await mountSearch('/courses')
    expect(w.find('[data-course="c1"] img').exists()).toBe(false)
    expect(w.find('[data-course="c1"] .thumb .empty').exists()).toBe(true)
  })

  it('shows a discount: old price struck through, new price, the percent and the end day', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(
      page([card({ hasActiveDiscount: true, discountType: 'PERCENT', discountValue: 10, discountedPriceAmount: 1080, discountEndsAt: '2027-01-31' })]),
    )
    const { w } = await mountSearch('/courses')
    expect(w.get('[data-test="old-price"]').element.tagName).toBe('S')
    expect(w.get('[data-test="old-price"]').text()).toBe('1.200 TL')
    expect(w.get('[data-test="now-price"]').text()).toBe('1.080 TL')
    expect(w.get('[data-test="discount"]').text()).toBe('%10 indirim')
    expect(w.get('[data-test="until"]').text()).toBe("31 Ocak'a kadar")
  })

  it('shows the distance when it is known', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(page([card({ distanceKm: 1.2 })]))
    const { w } = await mountSearch('/courses?lat=41&lng=29')
    expect(w.get('[data-test="distance"]').text()).toBe('1,2 km')
  })

  it('shows grey rows while loading', async () => {
    vi.mocked(searchApi.courses).mockReturnValue(new Promise(() => undefined))
    const { w } = await mountSearch('/courses')
    expect(w.find('.skeleton').exists()).toBe(true)
  })

  it('says nothing was found, with a button that clears the whole search', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(page([]))
    const { w, router } = await mountSearch('/courses?types=ART&q=xyz')
    expect(w.text()).toContain(t.search.emptyTitle)
    expect(w.get('[data-test="clear-all"]').text()).toBe(t.search.clearAll)
    expect(w.find('[data-test="wider"]').exists()).toBe(false)
    await w.get('[data-test="clear-all"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('offers "Mesafeyi artır" when a distance applies', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(page([]))
    const { w, router } = await mountSearch('/courses?lat=41&lng=29&radiusKm=5')
    await w.get('[data-test="wider"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.radiusKm).toBe('10')
  })

  it('shows an error with "Tekrar dene" that asks again', async () => {
    vi.mocked(searchApi.courses).mockRejectedValueOnce(new ApiError(500, 'X', 'x'))
    const { w } = await mountSearch('/courses')
    expect(w.text()).toContain(t.ui.loadFailedTitle)
    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.find('[data-course="c1"]').exists()).toBe(true)
  })

  it('says how long to wait after too many requests, in words', async () => {
    vi.mocked(searchApi.courses).mockRejectedValueOnce(new ApiError(429, 'TOO_MANY_REQUESTS', 'x', 30))
    const { w } = await mountSearch('/courses')
    expect(w.text()).toContain(t.search.rateLimited('30 saniye'))
  })

  it('pages with the pager, the page in the address', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(page([card()], { totalElements: 45, totalPages: 3 }))
    const { w } = await mountSearch('/courses?page=2')
    expect(w.get('nav.pager').text()).toContain(t.pager.next)
    expect(w.get('nav.pager a[rel="next"]').attributes('href')).toContain('page=3')
  })
})

describe('the heart on result rows', () => {
  it('signed out: a link to sign-in that returns to the search', async () => {
    const { w } = await mountSearch('/courses?types=ART')
    const heart = w.get('[data-test="heart-login"]')
    const href = decodeURIComponent(heart.attributes('href')!)
    expect(href).toBe('/login?redirect=/courses?types=ART')
  })

  it('provider manager: no heart', async () => {
    signIn('PROVIDER_MANAGER')
    const { w } = await mountSearch('/courses')
    expect(w.find('[data-test="heart"]').exists()).toBe(false)
    expect(w.find('[data-test="heart-login"]').exists()).toBe(false)
  })

  it('user: filled from the saved ids, read once, and a press saves with PUT', async () => {
    signIn('USER')
    vi.mocked(searchApi.courses).mockResolvedValue(page([card(), card({ id: 'c2', name: 'Piyano' })]))
    vi.mocked(accountApi.savedCourseIds).mockResolvedValue({ courseIds: ['c1'] })
    const { w } = await mountSearch('/courses')
    const hearts = w.findAll('[data-test="heart"]')
    expect(hearts).toHaveLength(2)
    expect(hearts[0]!.attributes('aria-pressed')).toBe('true')
    expect(hearts[0]!.text()).toContain(t.saved.saved)
    expect(hearts[1]!.attributes('aria-pressed')).toBe('false')
    expect(hearts[1]!.text()).toContain(t.saved.save)
    expect(accountApi.savedCourseIds).toHaveBeenCalledTimes(1)
    await hearts[1]!.trigger('click')
    await flushPromises()
    expect(accountApi.saveCourse).toHaveBeenCalledWith('acc-1', 'c2')
    expect(w.findAll('[data-test="heart"]')[1]!.attributes('aria-pressed')).toBe('true')
  })

  it('says in words that the limit of saved courses is reached, at the top', async () => {
    signIn('USER')
    vi.mocked(accountApi.saveCourse).mockRejectedValue(new ApiError(409, 'SAVED_COURSES_LIMIT', 'x'))
    const { w } = await mountSearch('/courses')
    await w.get('[data-test="heart"]').trigger('click')
    await flushPromises()
    expect(w.get('.alert.error').text()).toBe(t.errors.byCode.SAVED_COURSES_LIMIT)
    expect(w.get('[data-test="heart"]').attributes('aria-pressed')).toBe('false')
  })

  it('says it in words when too many changes were made (429)', async () => {
    signIn('USER')
    vi.mocked(accountApi.saveCourse).mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS', 'x', 10))
    const { w } = await mountSearch('/courses')
    await w.get('[data-test="heart"]').trigger('click')
    await flushPromises()
    expect(w.get('.alert.error').text()).toBe(t.errors.byCode.TOO_MANY_REQUESTS)
  })
})

describe('the course page', () => {
  it('shows a calm not-found page with "Kurs ara" when the API says 404', async () => {
    vi.mocked(searchApi.course).mockRejectedValue(new ApiError(404, 'COURSE_NOT_FOUND', 'x'))
    const { w } = await mountCourse()
    expect(w.get('h1').text()).toBe(t.course.notFoundTitle)
    expect(w.get('[data-test="find-courses"]').attributes('href')).toBe('/courses')
    expect(w.find('[data-test="apply"]').exists()).toBe(false)
  })

  it('shows what the API returned: name, kurum link, facts, schedule, price, contact', async () => {
    const { w } = await mountCourse()
    expect(w.get('h1').text()).toBe('Kız Voleybol Okulu')
    expect(w.get('[data-test="provider-link"]').attributes('href')).toBe('/providers/p1')
    expect(w.text()).toContain('Voleybol')
    expect(w.text()).toContain('Ayşe, Mehmet')
    expect(w.text()).toContain('Salı')
    expect(w.text()).toContain('17:00–18:00')
    expect(w.get('[data-test="now-price"]').text()).toBe('1.200 TL')
    expect(w.get('[data-test="phone"]').attributes('href')).toBe('tel:+902125550000')
  })

  it('shows texts the kurum wrote as text with the line breaks kept (never as markup)', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(course({ description: '<b>kalın</b>\nikinci', healthWarnings: '<img src=x onerror=alert(1)>' }))
    const { w } = await mountCourse()
    expect(w.text()).toContain('<b>kalın</b>')
    expect(w.find('article b').exists()).toBe(false)
    expect(w.find('article img').exists()).toBe(false)
    expect(w.get('.text').classes()).toContain('text')
  })

  it('shows only the district when the exact address is hidden, and the address when it is shown', async () => {
    const hidden = await mountCourse()
    expect(hidden.w.find('[data-test="only-district"]').exists()).toBe(true)
    expect(hidden.w.find('[data-test="address"]').exists()).toBe(false)
    vi.mocked(searchApi.course).mockResolvedValue(course({ exactVenue: { label: 'Ana salon', addressLine: 'Moda Cd. 5', latitude: 40.98, longitude: 29.03 } }))
    const shown = await mountCourse()
    expect(shown.w.get('[data-test="address"]').text()).toBe('Moda Cd. 5')
    expect(shown.w.find('[data-test="only-district"]').exists()).toBe(false)
  })

  it('shows the discount block: old price struck through, new price, and the end day', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(course({ hasActiveDiscount: true, discountType: 'AMOUNT', discountValue: 150, discountedPriceAmount: 1050, discountEndsAt: '2027-02-10' }))
    const { w } = await mountCourse()
    expect(w.get('[data-test="old-price"]').text()).toBe('1.200 TL')
    expect(w.get('[data-test="now-price"]').text()).toBe('1.050 TL')
    expect(w.get('[data-test="discount"]').text()).toBe('150 TL indirim')
    expect(w.get('[data-test="until"]').text()).toBe("10 Şubat'a kadar")
  })

  it('Başvur: signed out it leads to sign-in and back to the application page', async () => {
    const { w } = await mountCourse()
    const href = decodeURIComponent(w.get('[data-test="apply"]').attributes('href')!)
    expect(href).toBe('/login?redirect=/courses/c1/apply')
  })

  it('Başvur: a user goes to the application page, and the tap is counted anonymously', async () => {
    signIn('USER')
    const { w } = await mountCourse()
    const apply = w.get('[data-test="apply"]')
    expect(apply.attributes('href')).toBe('/courses/c1/apply')
    await apply.trigger('click')
    expect(searchApi.applyStart).toHaveBeenCalledWith('c1')
  })

  it('a provider manager sees no Başvur and no heart', async () => {
    signIn('PROVIDER_MANAGER')
    const { w } = await mountCourse()
    expect(w.find('[data-test="apply"]').exists()).toBe(false)
    expect(w.find('[data-test="heart"]').exists()).toBe(false)
    expect(w.find('[data-test="heart-login"]').exists()).toBe(false)
    expect(w.get('h1').text()).toBe('Kız Voleybol Okulu')
  })

  it('says a course that takes no applications does, and offers no Başvur', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(course({ acceptingApplications: false }))
    const { w } = await mountCourse()
    expect(w.find('[data-test="apply"]').exists()).toBe(false)
    expect(w.get('[data-test="not-accepting"]').text()).toBe(t.course.notAccepting)
  })

  it('the heart: aria-pressed, saves, then removes', async () => {
    signIn('USER')
    const { w } = await mountCourse()
    const heart = () => w.get('[data-test="heart"]')
    expect(heart().attributes('aria-pressed')).toBe('false')
    await heart().trigger('click')
    await flushPromises()
    expect(accountApi.saveCourse).toHaveBeenCalledWith('acc-1', 'c1')
    expect(heart().attributes('aria-pressed')).toBe('true')
    expect(heart().text()).toContain(t.saved.saved)
    await heart().trigger('click')
    await flushPromises()
    expect(accountApi.unsaveCourse).toHaveBeenCalledWith('acc-1', 'c1')
    expect(heart().attributes('aria-pressed')).toBe('false')
  })

  it('counts a tap on the phone number', async () => {
    const { w } = await mountCourse()
    await w.get('[data-test="phone"]').trigger('click')
    expect(searchApi.contactTap).toHaveBeenCalledWith('c1', 'PHONE')
  })

  it('sets the page title to the course name', async () => {
    await mountCourse()
    expect(document.title).toBe('Kız Voleybol Okulu · Kursbul')
  })
})

describe('the provider page', () => {
  const mountProvider = (path = '/providers/p1') => mountAt(ProviderView, path, '/providers/:id')

  it('shows a calm not-found page', async () => {
    vi.mocked(searchApi.provider).mockRejectedValue(new ApiError(404, 'PROVIDER_NOT_FOUND', 'x'))
    const { w } = await mountProvider()
    expect(w.get('h1').text()).toBe(t.providerPage.notFoundTitle)
    expect(w.get('[data-test="find-courses"]').attributes('href')).toBe('/courses')
  })

  it('shows the profile, logo, public contact with its note, and the courses as the same rows with the count', async () => {
    const { w } = await mountProvider()
    expect(w.get('h1').text()).toBe('Kadıköy Voleybol Kulübü')
    expect(w.get('img.logo').attributes('alt')).toBe(t.providerPage.logoAlt('Kadıköy Voleybol Kulübü'))
    expect(w.get('[data-test="phone"]').attributes('href')).toBe('tel:+902165550000')
    expect(w.get('[data-test="course-count"]').text()).toBe(t.providerPage.courseCount(1))
    expect(w.find('[data-course="c1"]').exists()).toBe(true)
    expect(w.find('[data-course="c1"] h3').exists()).toBe(true)
  })

  it('makes links only of http and https addresses', async () => {
    const { w } = await mountProvider()
    expect(w.get('[data-test="website"]').attributes('href')).toBe('https://kulup.example.test/')
    expect(w.find('a[href^="javascript"]').exists()).toBe(false)
    expect(w.findAll('a[target="_blank"]').every((a) => a.attributes('rel') === 'noopener noreferrer')).toBe(true)
  })

  it('says a kurum with no courses has none', async () => {
    vi.mocked(searchApi.provider).mockResolvedValue(provider({ courses: [], publishedCourseCount: 0 }))
    const { w } = await mountProvider()
    expect(w.find('[data-test="no-courses"]').exists()).toBe(true)
  })

  it('shows the description as text with the line breaks kept', async () => {
    vi.mocked(searchApi.provider).mockResolvedValue(provider({ description: '<script>x</script>\nsatır' }))
    const { w } = await mountProvider()
    expect(w.text()).toContain('<script>x</script>')
    expect(w.find('article script').exists()).toBe(false)
  })
})

describe('Kaydettiklerim', () => {
  const saved = (id: string, name: string): SavedCourse => ({ savedAt: '2026-12-05T10:00:00Z', card: card({ id, name }) })
  const savedPage = (items: SavedCourse[], over: Partial<Paged<SavedCourse>> = {}): Paged<SavedCourse> => ({
    items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0, ...over,
  })
  const mountSaved = (path = '/saved') => mountAt(SavedView, path, '/saved')

  beforeEach(() => {
    signIn('USER')
    vi.mocked(accountApi.savedCourses).mockResolvedValue(savedPage([saved('c1', 'Kız Voleybol Okulu'), saved('c2', 'Piyano 1')]))
  })

  it('lists the saved courses on the account address, the page from the address', async () => {
    const { w } = await mountSaved('/saved?page=2')
    expect(accountApi.savedCourses).toHaveBeenCalledWith('acc-1', 2)
    expect(w.findAll('[data-course]')).toHaveLength(2)
    expect(w.get('[data-course="c1"] h2 a').attributes('href')).toBe('/courses/c1')
    expect(w.text()).toContain(t.saved.savedCount(2))
  })

  it('removes a course, and the message at the top offers "Geri al" and stays', async () => {
    const { w } = await mountSaved()
    await w.get('[data-course="c1"] [data-test="remove"]').trigger('click')
    await flushPromises()
    expect(accountApi.unsaveCourse).toHaveBeenCalledWith('acc-1', 'c1')
    expect(w.find('[data-course="c1"]').exists()).toBe(false)
    expect(w.find('[data-course="c2"]').exists()).toBe(true)
    expect(w.get('[data-test="removed"]').text()).toBe(t.saved.removed('Kız Voleybol Okulu'))
    expect(w.get('[data-test="undo"]').text()).toBe(t.saved.undo)
    // nothing disappears by itself: still there after more time and more work
    await new Promise((r) => setTimeout(r, 30))
    await flushPromises()
    expect(w.find('[data-test="undo"]').exists()).toBe(true)
  })

  it('"Geri al" saves the course again and brings the row back', async () => {
    const { w } = await mountSaved()
    await w.get('[data-course="c1"] [data-test="remove"]').trigger('click')
    await flushPromises()
    await w.get('[data-test="undo"]').trigger('click')
    await flushPromises()
    expect(accountApi.saveCourse).toHaveBeenCalledWith('acc-1', 'c1')
    expect(accountApi.savedCourses).toHaveBeenCalledTimes(2) // read again after the undo
    expect(w.find('[data-test="undo"]').exists()).toBe(false)
    expect(w.get('.alert.ok').text()).toBe(t.saved.restored('Kız Voleybol Okulu'))
  })

  it('the next removal replaces the message (only the last removal can be undone)', async () => {
    const { w } = await mountSaved()
    await w.get('[data-course="c1"] [data-test="remove"]').trigger('click')
    await flushPromises()
    await w.get('[data-course="c2"] [data-test="remove"]').trigger('click')
    await flushPromises()
    expect(w.get('[data-test="removed"]').text()).toBe(t.saved.removed('Piyano 1'))
  })

  it('says a failed removal in words and keeps the row', async () => {
    vi.mocked(accountApi.unsaveCourse).mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS', 'x'))
    const { w } = await mountSaved()
    await w.get('[data-course="c1"] [data-test="remove"]').trigger('click')
    await flushPromises()
    expect(w.get('.alert.error').text()).toBe(t.errors.byCode.TOO_MANY_REQUESTS)
    expect(w.find('[data-course="c1"]').exists()).toBe(true)
  })

  it('shows the empty state with "Kurs ara"', async () => {
    vi.mocked(accountApi.savedCourses).mockResolvedValue(savedPage([]))
    const { w } = await mountSaved()
    expect(w.text()).toContain(t.saved.emptyTitle)
    expect(w.get('[data-test="find-courses"]').attributes('href')).toBe('/courses')
  })

  it('shows an error with "Tekrar dene"', async () => {
    vi.mocked(accountApi.savedCourses).mockRejectedValueOnce(new ApiError(500, 'X', 'x'))
    const { w } = await mountSaved()
    expect(w.text()).toContain(t.ui.loadFailedTitle)
    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.findAll('[data-course]')).toHaveLength(2)
  })
})
