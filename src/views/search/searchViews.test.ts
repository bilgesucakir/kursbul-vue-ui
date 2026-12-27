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
import VenueMap from '@/components/map/VenueMap.vue'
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

// jsdom has no modal dialogs: the sign-in prompt only needs the open attribute
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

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
  staffExperienceText: null, disabilityNotes: null, disabilityOtherText: null, logo: { id: 'l1', width: 200, height: 200, urls: { small: 's', medium: 'https://img.example.test/l1/m.jpg', large: 'l' } },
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
    const b = w.findAll('button.chip:not(.removable)').find((x) => x.text() === label)
    if (!b) throw new Error(`no chip "${label}"`)
    await b.trigger('click')
    await flushPromises()
  }

  it('one "Ders biçimi" group: Yüz yüze, Online, Grup, Birebir; no "Fark etmez", no old texts', async () => {
    const { w } = await mountSearch('/courses')
    const group = w.findAll('fieldset').find((f) => f.find('legend').text() === 'Ders biçimi')
    expect(group).toBeDefined()
    expect(group!.findAll('button.chip').map((b) => b.text())).toEqual(['Yüz yüze', 'Online', 'Grup', 'Birebir'])
    expect(group!.findAll('button.chip').every((b) => b.attributes('aria-pressed') === 'false')).toBe(true)
    expect(w.text()).not.toContain('Yüz yüze ya da çevrimiçi')
    expect(w.text()).not.toContain('Çevrimiçi')
    expect(w.findAll('legend').filter((l) => l.text() === 'Ders biçimi')).toHaveLength(1)
  })

  it('lesson format chips are multi-select: both Grup and Birebir are sent, none is no filter', async () => {
    const { w, router } = await mountSearch('/courses')
    await chip(w, 'Grup')
    expect(router.currentRoute.value.query).toEqual({ lessonFormat: 'GROUP' })
    await chip(w, 'Birebir')
    expect(router.currentRoute.value.query).toEqual({ lessonFormat: 'GROUP,ONE_TO_ONE' })
    expect(searchApi.courses).toHaveBeenLastCalledWith({ lessonFormat: ['GROUP', 'ONE_TO_ONE'] }, 1)
    expect(w.findAll('button.chip:not(.removable)').filter((x) => ['Grup', 'Birebir'].includes(x.text())).every((x) => x.attributes('aria-pressed') === 'true')).toBe(true)
    await chip(w, 'Grup') // only Birebir left
    expect(router.currentRoute.value.query).toEqual({ lessonFormat: 'ONE_TO_ONE' })
    await chip(w, 'Birebir') // none
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('Yüz yüze and Online are multi-select too (deliveryModes), and the address is kept', async () => {
    const { w, router } = await mountSearch('/courses')
    await chip(w, 'Online')
    expect(router.currentRoute.value.query).toEqual({ deliveryModes: 'ONLINE' })
    await chip(w, 'Yüz yüze')
    expect(router.currentRoute.value.query).toEqual({ deliveryModes: 'IN_PERSON,ONLINE' })
    expect(searchApi.courses).toHaveBeenLastCalledWith({ deliveryModes: ['IN_PERSON', 'ONLINE'] }, 1)
    expect(w.findAll('button.chip').find((x) => x.text() === 'Yüz yüze')!.attributes('aria-pressed')).toBe('true')
    await chip(w, 'Online')
    expect(router.currentRoute.value.query).toEqual({ deliveryModes: 'IN_PERSON' })
    await chip(w, 'Yüz yüze')
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('reads deliveryModes and lessonFormat from the address and shows the chips pressed', async () => {
    const { w } = await mountSearch('/courses?deliveryModes=ONLINE&lessonFormat=ONE_TO_ONE')
    expect(searchApi.courses).toHaveBeenLastCalledWith({ deliveryModes: ['ONLINE'], lessonFormat: ['ONE_TO_ONE'] }, 1)
    const pressed = w.findAll('button.chip').filter((x) => x.attributes('aria-pressed') === 'true').map((x) => x.text())
    expect(pressed).toEqual(['Online', 'Birebir'])
  })

  it('the sort select has no "Sırala" label and offers the six sorts', async () => {
    const { w, router } = await mountSearch('/courses')
    expect(w.find('label.sort').exists()).toBe(false)
    expect(w.text()).not.toContain('Sırala')
    const sort = w.get('[data-test="sort"]')
    expect(sort.findAll('option').map((o) => o.text())).toEqual(['Ücret: artan', 'Ücret: azalan', 'En yeni', 'En eski', 'Ad: A–Z', 'Ad: Z–A'])
    await sort.setValue('PRICE_DESC')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sort: 'PRICE_DESC' })
    expect(searchApi.courses).toHaveBeenLastCalledWith({ sort: 'PRICE_DESC' }, 1)
    await w.get('[data-test="sort"]').setValue('NAME_ASC')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sort: 'NAME_ASC' })
  })

  it('Yaş and Sınıf: while one has a value the other is disabled, both ways', async () => {
    const { w } = await mountSearch('/courses?age=9')
    expect(w.get('[data-test="grade"]').attributes('disabled')).toBeDefined()
    expect(w.get('input[inputmode="numeric"]').attributes('disabled')).toBeUndefined()
    const g = await mountSearch('/courses?types=EDUCATION&grade=3')
    const age = g.w.findAll('input').find((i) => i.element.closest('.form-field')?.textContent?.includes('Yaş'))
    expect(age).toBeDefined()
    expect(age!.attributes('disabled')).toBeDefined()
    expect(g.w.get('[data-test="grade"]').attributes('disabled')).toBeUndefined()
  })

  it('Yaş and Sınıf are both free again once the value is cleared', async () => {
    const { w, router } = await mountSearch('/courses?age=9')
    const age = w.get('input[inputmode="numeric"]')
    await age.setValue('')
    await age.trigger('change')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    expect(w.get('[data-test="grade"]').attributes('disabled')).toBeUndefined()
  })

  it('İlçe is only there after a city is chosen, and the location note is gone', async () => {
    const { w } = await mountSearch('/courses')
    expect(w.find('[data-test="district"]').exists()).toBe(false)
    expect(w.text()).not.toContain('Konumunuz kaydedilmez')
    await w.get('[data-test="city"]').setValue('34')
    await flushPromises()
    expect(w.find('[data-test="district"]').exists()).toBe(true)
  })

  it('the filter texts: Mekân erişilebilirliği, no Kaynaştırma chip, Fiziksel / hareket without the parenthesis', async () => {
    const { w } = await mountSearch('/courses')
    expect(w.text()).toContain('Mekân erişilebilirliği')
    expect(w.text()).not.toContain('Mekânda şunların hepsi olsun')
    expect(w.text()).not.toContain('Kaynaştırma')
    expect(w.text()).toContain('Fiziksel / hareket')
    expect(w.text()).not.toContain('tekerlekli sandalye kullanıcıları dahil')
  })

  it('Saat: Başlangıç and Bitiş sit in one row that does not wrap', async () => {
    const { w } = await mountSearch('/courses')
    const row = w.findAll('fieldset').find((f) => f.find('legend').text() === t.search.time)!.get('.pair')
    expect(row.classes()).toContain('one-row')
    expect(row.findAll('.picker-wrap')).toHaveLength(2)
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

  it('shows the filters that are on as removable tags (not the course types: the type pills show those)', async () => {
    const { w, router } = await mountSearch('/courses?types=ART&age=9')
    const tags = w.get('[data-test="active-filters"]')
    expect(tags.text()).not.toContain('Sanat')
    expect(tags.text()).toContain('9 yaş')
    await tags.get('button[aria-label="9 yaş filtresini kaldır"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ types: 'ART' })
  })

  it('each filter group is a tab that shows its current choice; one group is open at a time (Design 3.0 window)', async () => {
    const { w } = await mountSearch('/courses?types=ART&age=9')
    const tabs = w.findAll('#filter-tabs [role="tab"]')
    expect(tabs.length).toBeGreaterThan(6)
    expect(tabs.filter((tab) => tab.attributes('aria-selected') === 'true')).toHaveLength(1)
    const byName = (name: string) => tabs.find((tab) => tab.get('.fg-name').text() === name)!
    expect(byName(t.search.group.typeBranch).get('.fg-value').text()).toContain('Sanat')
    expect(byName(`${t.search.group.age} / ${t.search.group.grade}`).get('.fg-value').text()).toBe('9 yaş')
    expect(byName(t.search.group.format).find('.fg-value').exists()).toBe(false)
    await byName(t.search.group.format).trigger('click')
    expect(byName(t.search.group.format).attributes('aria-selected')).toBe('true')
    expect(w.findAll('.fg-pane').filter((p) => (p.element as HTMLElement).style.display !== 'none')).toHaveLength(1)
  })

  it('clears every filter with the one Temizle button but keeps the text and the place', async () => {
    const { w, router } = await mountSearch('/courses?q=voleybol&cityId=34&types=ART&age=9')
    await w.get('[data-test="clear-filters"]').trigger('click')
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
    const { w } = await mountSearch('/courses?types=ART&age=9')
    const panel = w.get('[data-test="filter-panel"]')
    expect(panel.classes()).not.toContain('open')
    // a funnel icon button named "Filtreler"; painted in (filled) because a filter is set (the age; a course type alone does not fill it)
    const opener = w.get('[data-test="filters-open"]')
    expect(opener.attributes('aria-label')).toBe(t.filterUi.toggle)
    expect(opener.attributes('data-filled')).toBe('true')
    expect(opener.attributes('aria-expanded')).toBe('false')
    await opener.trigger('click')
    expect(opener.attributes('aria-expanded')).toBe('true')
    expect(panel.classes()).toContain('open')
    expect(w.get('[data-test="show-results"]').text()).toBe(t.search.showResultsCount(1))
    await w.get('[data-test="show-results"]').trigger('click')
    expect(panel.classes()).not.toContain('open')
  })

  it('the funnel is an outline while no filter is set', async () => {
    const { w } = await mountSearch('/courses')
    expect(w.get('[data-test="filters-open"]').attributes('data-filled')).toBe('false')
    expect(w.get('[data-test="filters-open"] svg path').attributes('d')).toBeTruthy()
  })
})

describe('Kurs ara: results and states', () => {
  it('shows a row: branch, name link, kurum, one line of facts with icons, price', async () => {
    const { w } = await mountSearch('/courses')
    const row = w.get('[data-course="c1"]')
    expect(row.find('img').exists()).toBe(false)
    expect(row.get('h2 a').attributes('href')).toBe('/courses/c1')
    expect(row.text()).toContain('Kadıköy Voleybol Kulübü')
    expect(row.text()).toContain('Kadıköy')
    expect(row.get('.tag').text()).toBe('Voleybol')
    // Design 3.0 row: the days and times in bold, then the place; the people on their own line
    expect(row.get('[data-test="fact-time"]').text()).toBe('Salı, Perşembe 17:00–18:00')
    expect(row.get('[data-test="fact-place"]').text()).toBe('Kadıköy')
    expect(row.get('[data-test="fact-people"]').text()).toBe('8–12 yaş, Grup')
    expect(row.get('[data-test="now-price"]').text()).toBe('1.200 TL')
  })

  it('the meta rows hold the whole text in a title (a long text ends in an ellipsis)', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(page([card({ districtName: 'Çok uzun bir ilçe adı için deneme', distanceKm: 1.2 })]))
    const { w } = await mountSearch('/courses')
    const place = w.get('[data-test="fact-place"]')
    expect(place.attributes('title')).toBe(place.text())
    expect(place.attributes('title')).toContain('Çok uzun bir ilçe adı için deneme')
    expect(w.get('[data-test="fact-people"]').attributes('title')).toBe('8–12 yaş, Grup')
    expect(w.get('[data-test="fact-time"]').attributes('title')).toBe('Salı, Perşembe 17:00–18:00')
  })

  it('a row has no image and no placeholder box, even when the API sends a thumbnail (courses have no photos)', async () => {
    vi.mocked(searchApi.courses).mockResolvedValue(page([card({ thumbnailUrl: 'https://example.test/x.jpg' })]))
    const { w } = await mountSearch('/courses')
    expect(w.find('[data-course="c1"] img').exists()).toBe(false)
    expect(w.find('[data-course="c1"] .thumb').exists()).toBe(false)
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
    expect(w.get('nav.pager a[rel="next"]').attributes('aria-label')).toBe(t.pager.next)
    expect(w.get('nav.pager a[rel="next"]').attributes('href')).toContain('page=3')
  })
})

describe('the heart on result rows', () => {
  it('signed out: the heart asks to sign in; Vazgeç stays, Giriş yap returns to the search afterwards', async () => {
    const { w, router } = await mountSearch('/courses?types=ART')
    await w.get('[data-test="heart-login"]').trigger('click')
    const prompt = w.get('dialog[open]')
    expect(prompt.text()).toContain(t.signInPrompt.title)
    expect(prompt.text()).toContain(t.signInPrompt.save)
    await prompt.findAll('button').find((b) => b.text() === t.dialog.cancel)!.trigger('click')
    await flushPromises()
    expect(w.find('dialog[open]').exists()).toBe(false)
    expect(router.currentRoute.value.fullPath).toBe('/courses?types=ART')
    await w.get('[data-test="heart-login"]').trigger('click')
    await w.get('dialog[open] [data-test=confirm]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.redirect).toBe('/courses?types=ART')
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

  it('the decision card holds every action; Program has the weekly total under its title; Ekipman is its own section', async () => {
    signIn('USER', true)
    const { w } = await mountCourse()
    const card = w.get('aside.decide')
    expect(card.find('[data-test="apply"]').exists()).toBe(true)
    expect(w.get('header.hero').find('[data-test="heart"]').exists()).toBe(true) // Design 3.0: the heart sits on the band
    expect(card.find('[data-test="message-entry"]').exists()).toBe(true)
    expect(card.find('[data-test="report-open"]').exists()).toBe(true)
    expect(w.findAll('aside.decide')).toHaveLength(1)
    const schedule = w.get('section[aria-labelledby="schedule-title"]')
    expect(schedule.get('.sessions').text()).toBe(t.course.sessions(2, '2'))
    const before = schedule.html().indexOf('sessions')
    expect(before).toBeLessThan(schedule.html().indexOf('lessons'))
    const equipment = w.get('section[aria-labelledby="equipment-title"]')
    expect(equipment.get('h3').text()).toBe('Ekipman')
    // the Ücret part shows only when there is something to say beyond the price (the price is in the price card)
    expect(w.find('section[aria-labelledby="price-title"]').exists() ? w.get('section[aria-labelledby="price-title"]').text() : '').not.toContain('Ekipman')
  })

  it('the health report text is short and kind', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(course({ healthReportRequired: true }))
    const { w } = await mountCourse()
    expect(w.text()).toContain('Sağlık raporu gerekir. Kurum ile iletişime geçiniz.')
    expect(w.text()).not.toContain('Kursbul raporu istemez')
  })

  it('Yakındaki toplu taşıma sits directly under the map in the Yer section, with the mode icon (named by the mode), the name and the distance', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(course({
      exactVenue: { label: 'Ana salon', addressLine: 'Moda Cd. 5', latitude: 40.98, longitude: 29.03 },
      transitStops: [
        { stopName: 'Moda', mode: 'BUS', lineRefs: ['14'], distanceM: 120, wheelchair: 'YES' },
        { stopName: 'Kadıköy', mode: 'FERRY', lineRefs: [], distanceM: 400, wheelchair: 'UNKNOWN' },
      ] as never,
    }))
    const { w } = await mountCourse()
    const side = w.get('section[aria-labelledby="place-title"]')
    const html = side.html()
    expect(html.indexOf('data-test="transit"')).toBeGreaterThan(html.indexOf('class="map'))
    const rows = side.findAll('[data-test="stop"]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.get('svg').attributes('aria-label')).toBe('Otobüs')
    expect(rows[1]!.get('svg').attributes('aria-label')).toBe('Vapur')
    expect(rows[0]!.get('.stop-name').text()).toBe('Moda')
    expect(rows[0]!.get('.stop-dist').text()).toBe('120 m')
    expect(rows[0]!.find('strong').exists()).toBe(false)
  })

  it('the venue map: only for a venue course that shows its exact address, in the Yer section', async () => {
    {
      const none = await mountCourse() // only the district is public: no point, no map (privacy rule)
      expect(none.w.findComponent(VenueMap).exists()).toBe(false)
      vi.mocked(searchApi.course).mockResolvedValue(course({ exactVenue: { label: 'Ana salon', addressLine: 'Moda Cd. 5', latitude: 40.98, longitude: 29.03 } }))
      const { w } = await mountCourse()
      const map = w.findComponent(VenueMap)
      expect(map.exists()).toBe(true)
      expect(map.props('points')).toEqual([{ lat: 40.98, lng: 29.03, label: 'Ana salon' }])
      const place = w.get('section[aria-labelledby="place-title"]')
      expect(place.findComponent(VenueMap).exists()).toBe(true)
      vi.mocked(searchApi.course).mockResolvedValue(course({ locationMode: 'ONLINE', online: true, exactVenue: { label: null, addressLine: null, latitude: 40.98, longitude: 29.03 } }))
      expect((await mountCourse()).w.findComponent(VenueMap).exists()).toBe(false)
    }
  })

  it('shows the discount block: old price struck through, new price, and the end day', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(course({ hasActiveDiscount: true, discountType: 'AMOUNT', discountValue: 150, discountedPriceAmount: 1050, discountEndsAt: '2027-02-10' }))
    const { w } = await mountCourse()
    expect(w.get('[data-test="old-price"]').text()).toBe('1.200 TL')
    expect(w.get('[data-test="now-price"]').text()).toBe('1.050 TL')
    expect(w.get('[data-test="discount"]').text()).toBe('150 TL indirim')
    expect(w.get('[data-test="until"]').text()).toBe("10 Şubat'a kadar")
  })

  it('Başvur: signed out it asks to sign in, then goes on to the application page', async () => {
    const { w, router } = await mountCourse()
    await w.get('[data-test="apply"]').trigger('click')
    const prompt = w.get('dialog[open]')
    expect(prompt.text()).toContain(t.signInPrompt.apply)
    expect(router.currentRoute.value.path).toBe('/courses/c1')
    await prompt.get('[data-test=confirm]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.redirect).toBe('/courses/c1/apply')
  })

  it('Başvur: a user goes to the application page; the start is counted by the form, not by this tap', async () => {
    signIn('USER')
    const { w } = await mountCourse()
    const apply = w.get('[data-test="apply"]')
    expect(apply.attributes('href')).toBe('/courses/c1/apply')
    await apply.trigger('click')
    expect(searchApi.applyStart).not.toHaveBeenCalled()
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
    expect(w.find('[data-test="course-count"]').exists()).toBe(false)
    expect(w.text()).not.toContain('yayında kurs')
    expect(w.find('[data-course="c1"]').exists()).toBe(true)
    expect(w.find('[data-course="c1"] h3').exists()).toBe(true)
  })

  it('Mesaj gönder (paper plane, soft green) and Şikayet et (red flag with its word) sit side by side at the top of the contact card', async () => {
    signIn('USER', true)
    const { w } = await mountProvider()
    const row = w.get('aside.side .btn-row.fill')
    const message = row.get('[data-test="message-entry"]')
    expect(message.find('svg[aria-hidden="true"]').exists()).toBe(true)
    expect(message.classes()).toContain('contact')
    expect(message.classes()).not.toContain('secondary')
    const report = row.get('[data-test="report-open"]')
    expect(report.classes()).toContain('flag')
    expect(report.text()).toBe(t.report.action)
    expect(w.findAll('[data-test="report-open"]')).toHaveLength(1)
    expect(w.get('header.head').find('[data-test="message-entry"]').exists()).toBe(false)
  })

  it('course price card (Design 3.0): the heart (a round icon button, named Kaydet) sits on the band; the price, then Başvur, then Mesaj gönder and Şikayet et side by side', async () => {
    signIn('USER', true)
    const { w } = await mountCourse()
    const card = w.get('aside.decide')
    expect(card.get('.price-row').find('[data-test="now-price"]').exists()).toBe(true)
    const heart = w.get('header.hero [data-test="heart"]')
    expect(heart.attributes('aria-pressed')).toBe('false')
    expect(heart.classes()).toContain('icon')
    expect(heart.text()).toContain(t.saved.save) // the word stays for screen readers
    expect(heart.get('span').classes()).toContain('visually-hidden')
    expect(w.findAll('[data-test="heart"]')).toHaveLength(1)
    expect(w.get('header h1').text()).toBe('Kız Voleybol Okulu')
    expect(card.get('[data-test="apply"]').classes()).toContain('block')
    const row = card.get('.btn-row.fill')
    expect(row.get('[data-test="message-entry"]').classes()).toContain('contact')
    const report = row.get('[data-test="report-open"]')
    expect(report.classes()).toContain('flag')
    expect(report.text()).toBe(t.report.action)
    expect(card.find('[data-test="phone"]').exists()).toBe(true)
    expect(card.find('[data-test="phone"]').attributes('href')).toBe('tel:+902125550000')
  })

  it('Design 3.0: the page wraps itself in .d3-theme, the band carries the back link, the type pill, the blue branch tag and the kurum initials', async () => {
    const { w } = await mountCourse()
    expect(w.classes()).toContain('d3-theme')
    const band = w.get('.band')
    expect(band.get('[data-test="back"]').attributes('href')).toBe('/courses')
    expect(band.get('.typepill').text()).toContain(t.courses.types.SPORTS)
    expect(band.get('header.hero').classes()).toContain('type-sports')
    expect(band.get('.tag').text()).toBe('Voleybol')
    expect(band.get('.logo').text()).not.toBe('')
    expect(band.get('[data-test="provider-link"]').attributes('href')).toBe('/providers/p1')
  })

  it('Design 3.0: Başvur sits in the price card and the days are chips with the times in bold', async () => {
    signIn('USER', true)
    const { w } = await mountCourse()
    expect(w.get('aside.decide [data-test="apply"]').text()).toContain(t.course.apply)
    const lessons = w.get('ul.lessons')
    expect(lessons.find('.day').exists()).toBe(true)
    expect(lessons.get('strong.time').text()).toMatch(/^\d\d:\d\d–\d\d:\d\d$/)
    expect(w.find('article b').exists()).toBe(false)
  })

  it('Design 3.0: the course route opts in with design3 (and Kurs ara still does)', async () => {
    const { router } = await import('@/router')
    const meta = (name: string) => router.getRoutes().find((r) => r.name === name)?.meta
    expect(meta('course')?.design3).toBe(true)
    expect(meta('courses')?.design3).toBe(true)
  })

  it('on phones a bottom bar holds the price and Başvur (CSS shows it below 960px; it is always in the page)', async () => {
    signIn('USER', true)
    const { w } = await mountCourse()
    const bar = w.get('.bar')
    expect(bar.attributes('aria-label')).toBe(t.course.quickApply)
    expect(bar.text()).toContain('1.200 TL')
    expect(bar.get('[data-test="apply-bar"]').attributes('href')).toBe('/courses/c1/apply')
  })

  it('shows the Dönem as a plain word, never the form\'s example', async () => {
    vi.mocked(searchApi.course).mockResolvedValue(course({ periodType: 'SEASONAL' } as never))
    const { w } = await mountCourse()
    expect(w.text()).toContain('Sezonluk')
    expect(w.text()).not.toContain('örneğin')
  })

  it('the Kurslar list is in the main column, with the same edges as the Konumlar card', async () => {
    const { w } = await mountProvider()
    const main = w.get('.layout .main')
    expect(main.find('section[aria-labelledby="courses-title"]').exists()).toBe(true)
    expect(w.findAll('section[aria-labelledby="courses-title"]')).toHaveLength(1)
  })

  it('Çalışma saatleri is in the main column; the map sits inside the Konumlar card', async () => {
    {
      const venue = { place: { cityId: 34, cityName: 'İstanbul', districtId: 2, districtName: 'Kadıköy', neighborhoodName: null }, exact: { label: 'Ana salon', addressLine: 'Moda Cd. 5', latitude: 40.98, longitude: 29.03 }, primary: true, accessibility: {}, otherAccessibilityText: null, transitStops: [], photos: [] }
      const hiddenVenue = { ...venue, exact: null, primary: false }
      vi.mocked(searchApi.provider).mockResolvedValue(provider({
        venues: [venue, hiddenVenue],
        workingHours: { days: [{ day: 'MONDAY', open: true, opensAt: '09:00:00', closesAt: '18:00:00' }], publicHolidaysClosed: false } as never,
      }))
      const { w } = await mountProvider()
      expect(w.get('.main').find('section[aria-labelledby="hours-title"]').exists()).toBe(true)
      expect(w.get('aside.side').find('section[aria-labelledby="hours-title"]').exists()).toBe(false)
      const map = w.get('section[aria-labelledby="loc-title"]').findComponent(VenueMap)
      expect(map.exists()).toBe(true)
      expect(map.props('points')).toEqual([{ lat: 40.98, lng: 29.03, label: 'Ana salon' }]) // the district-only venue has no point
    }
  })

  it('Design 3.0: the provider route opts in with design3, the page wraps itself in .d3-theme and the band has the back link, the logo, the name and the pills', async () => {
    const { router } = await import('@/router')
    expect(router.getRoutes().find((r) => r.name === 'provider')?.meta.design3).toBe(true)
    const { w } = await mountProvider()
    expect(w.classes()).toContain('d3-theme')
    const band = w.get('.band')
    expect(band.get('[data-test="back"]').attributes('href')).toBe('/courses')
    expect(band.find('img.logo').exists()).toBe(true)
    expect(band.get('h1').text()).toBe('Kadıköy Voleybol Kulübü')
    expect(band.get('[data-test="course-count-pill"]').text()).toBe(t.providerPage.courseCount(provider().publishedCourseCount))
  })

  it('Design 3.0: the kurum without a logo gets its initials in the square', async () => {
    vi.mocked(searchApi.provider).mockResolvedValue(provider({ logo: null }))
    const { w } = await mountProvider()
    expect(w.get('.band .logo.initials').text()).toBe('KV')
  })

  it('Design 3.0: the course list uses the Design 3.0 rows', async () => {
    const { w } = await mountProvider()
    const list = w.get('section[aria-labelledby="courses-title"]')
    expect(list.findAll('[data-test="d3-row"]').length).toBeGreaterThan(0)
    expect(list.find('[data-course="c1"]').exists()).toBe(true)
  })

  it('Design 3.0: Mesaj gönder is the green main button of the side card and the email is split before the @', async () => {
    signIn('USER', true)
    const { w } = await mountProvider()
    const side = w.get('aside.decide')
    expect(side.get('[data-test="message-entry"]').classes()).toContain('contact')
    const email = side.get('[data-test="email"]')
    expect(email.get('.addr').findAll('span').length).toBe(2)
    expect(email.get('.addr').text()).toContain('@')
    expect(side.get('[data-test="phone"]').classes()).toContain('tap')
  })

  it('makes links only of http and https addresses', async () => {
    const { w } = await mountProvider()
    expect(w.get('[data-test="website"]').attributes('href')).toBe('https://kulup.example.test/')
    expect(w.find('a[href^="javascript"]').exists()).toBe(false)
    expect(w.findAll('a[target="_blank"]').every((a) => a.attributes('rel') === 'noopener noreferrer')).toBe(true)
  })

  it('shows the courses 10 at a time with page numbers, and no pager for 10 or fewer', async () => {
    const many = Array.from({ length: 23 }, (_, i) => card({ id: `c${i + 1}`, name: `Kurs ${i + 1}` }))
    vi.mocked(searchApi.provider).mockResolvedValue(provider({ courses: many, publishedCourseCount: 23 }))
    const { w } = await mountProvider()
    const names = () => w.findAll('.courses .list [data-course]').map((r) => r.attributes('data-course'))
    expect(names()).toHaveLength(10)
    expect(names()[0]).toBe('c1')
    expect(w.find('[data-test="course-pager"]').exists()).toBe(true)
    await w.get('[data-test="pager-next"]').trigger('click')
    await flushPromises()
    expect(names()[0]).toBe('c11')
    await w.get('[data-test="pager-next"]').trigger('click')
    await flushPromises()
    expect(names()).toHaveLength(3)

    vi.mocked(searchApi.provider).mockResolvedValue(provider({ courses: many.slice(0, 10), publishedCourseCount: 10 }))
    const second = await mountProvider()
    expect(second.w.find('[data-test="course-pager"]').exists()).toBe(false)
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
    await w.get('[data-course="c1"] [data-test="heart"]').trigger('click')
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
    await w.get('[data-course="c1"] [data-test="heart"]').trigger('click')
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
    await w.get('[data-course="c1"] [data-test="heart"]').trigger('click')
    await flushPromises()
    await w.get('[data-course="c2"] [data-test="heart"]').trigger('click')
    await flushPromises()
    expect(w.get('[data-test="removed"]').text()).toBe(t.saved.removed('Piyano 1'))
  })

  it('says a failed removal in words and keeps the row', async () => {
    vi.mocked(accountApi.unsaveCourse).mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS', 'x'))
    const { w } = await mountSaved()
    await w.get('[data-course="c1"] [data-test="heart"]').trigger('click')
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

  it('is a Design 3.0 page: band with the count, rows are CourseRowD3 with filled hearts', async () => {
    const { w } = await mountSaved()
    expect(w.find('.d3-theme.d3-page').exists()).toBe(true)
    expect(w.get('.band h1').text()).toContain(t.saved.title)
    expect(w.get('.band h1 [data-test="count"]').text()).toBe('(' + t.saved.savedCount(2) + ')')
    expect(w.findAll('[data-test="d3-row"]')).toHaveLength(2)
    expect(w.get('[data-course="c1"] [data-test="heart"]').attributes('aria-pressed')).toBe('true')
  })

  it('the real route is marked design3', async () => {
    const { router: real } = await import('@/router')
    expect(real.getRoutes().find((r) => r.name === 'saved')?.meta.design3).toBe(true)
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
