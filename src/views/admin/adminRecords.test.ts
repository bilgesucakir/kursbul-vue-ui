import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import { ApiError } from '@/api/client'
import { providerApi } from '@/api/providers'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import AdminAccountsView from './AdminAccountsView.vue'
import AdminAccountView from './AdminAccountView.vue'
import AdminCoursesView from './AdminCoursesView.vue'
import AdminCourseView from './AdminCourseView.vue'
import AdminProvidersView from './AdminProvidersView.vue'
import AdminProviderView from './AdminProviderView.vue'

// Never a real server.
vi.mock('@/api/auth', () => ({ authApi: { login: vi.fn(), refresh: vi.fn(), logout: vi.fn() }, accountApi: { get: vi.fn() } }))
vi.mock('@/api/admin', async (original) => {
  const real = await original<typeof import('@/api/admin')>()
  const fns: Record<string, ReturnType<typeof vi.fn>> = {}
  return { ...real, adminApi: new Proxy({}, { get: (_t, k: string) => (fns[k] ??= vi.fn()) }) }
})
vi.mock('@/api/providers', () => {
  const fns: Record<string, ReturnType<typeof vi.fn>> = {}
  return { providerApi: new Proxy({}, { get: (_t, k: string) => (fns[k] ??= vi.fn()) }) }
})
vi.mock('@/api/reference', () => ({
  referenceApi: {
    cities: vi.fn(async () => []),
    districts: vi.fn(async () => []),
    neighborhoods: vi.fn(async () => []),
    branchCategories: vi.fn(async () => []),
    branches: vi.fn(async () => []),
  },
}))

setLang('tr')
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}
window.scrollTo = () => {}

const stub = { template: '<div />' }
const paged = (items: unknown[], totalPages = 1) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages })
const api = adminApi as unknown as Record<string, ReturnType<typeof vi.fn>>
const prov = providerApi as unknown as Record<string, ReturnType<typeof vi.fn>>

async function mountAt(path: string, view: object, routePath: string = path.split('?')[0]!) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: routePath, component: view },
      { path: '/admin/accounts', component: stub },
      { path: '/admin/accounts/:id', component: stub },
      { path: '/admin/providers', component: stub },
      { path: '/admin/providers/:id', component: stub },
      { path: '/admin/courses', component: stub },
      { path: '/admin/courses/:id', component: stub },
      { path: '/admin/activity', component: stub },
      { path: '/admin/applications', component: stub },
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
  for (const k of Object.keys(api)) api[k]!.mockReset()
  for (const k of Object.keys(prov)) prov[k]!.mockReset()
  session.clear()
  session.state.accountId = 'admin1'
})

// ---------------------------------------------------------------- fixtures
const accountItem = (over = {}) => ({ id: 'a1', accountType: 'USER', status: 'ACTIVE', firstName: 'Kişi', lastName: 'Bir', emailVerified: true, createdAt: '2026-12-01T10:00:00Z', ...over })
const accountView = (over = {}) => ({
  account: {
    id: 'a1', accountType: 'USER', email: 'kisi.bir@example.test', emailVerified: true, firstName: 'Kişi', lastName: 'Bir', phone: '+905320000000',
    birthDate: '2010-05-01', status: 'ACTIVE', hasPassword: true, homeCityId: null, homeDistrictId: null, homeNeighborhoodId: null, language: 'TR', createdAt: '2026-12-01T10:00:00Z',
  },
  memberships: [],
  counts: { applications: 3, savedCourses: 2, conversations: 1, reportsMade: 0 },
  ...over,
})
const providerView = (over = {}) => ({
  id: 'p1', name: 'Demo Kulüp', providerType: 'CLUB', active: true, publiclyVisible: true, planCode: 'STARTER',
  members: [{ accountId: 'a9', firstName: 'Yönetici', lastName: 'Bir', role: 'OWNER', accountStatus: 'ACTIVE', joinedAt: '2026-11-01T10:00:00Z' }],
  membership: { state: 'ACTIVE', planCode: 'STARTER', freePeriodEndsAt: null, expiresAt: '2027-01-01T00:00:00Z', source: 'APP_STORE', autoRenew: true },
  createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z', ...over,
})
const provider = (over = {}) => ({
  id: 'p1', version: 4, active: true, monthlySummaryEmail: true, providerType: 'CLUB', name: 'Demo Kulüp', description: 'Eski açıklama', phone: '+905320000001', email: null,
  website: null, socialLinks: {}, workingHours: null, workingHoursText: null, ageMin: null, ageMax: null, activitiesText: null, activeAthleteCount: null,
  worksWithDisabilities: null, disabilityApproach: null, disabilityTypes: [], disabilityOtherText: null, staffExperienceText: null, disabilityNotes: null,
  keyPeople: [], planCode: 'STARTER', logo: null, cover: null, myRole: null, completeness: { complete: true, missing: [] }, createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z', ...over,
})
const courseItem = (over = {}) => ({
  id: 'c1', name: 'Kız Voleybol Okulu', providerId: 'p1', providerName: 'Demo Kulüp', type: 'SPORTS', status: 'PUBLISHED', onAdminHold: false,
  acceptingApplications: true, publiclyVisible: true, updatedAt: '2026-12-02T10:00:00Z', ...over,
})
const course = (over = {}) => ({
  id: 'c1', version: 7, providerId: 'p1', status: 'PUBLISHED', type: 'SPORTS', lessonFormat: 'GROUP', name: 'Kız Voleybol Okulu', description: null,
  branch: { id: 1, slug: 'v', nameTr: 'Voleybol', nameEn: 'Volleyball' }, customBranchName: null, subBranches: [], para: false, locationMode: 'ONLINE', locationId: null,
  gender: 'ALL', ageMin: 8, ageMax: 12, gradeMin: null, gradeMax: null, allGradeLevels: false, level: null, tryoutRequired: false, freeTrial: false,
  disabilityApproach: 'STANDARD', disabilityTypes: [], disabilityOtherText: null, adaptationsText: null, companionAllowed: null, healthWarnings: null,
  healthReportRequired: false, periodType: 'ALL_YEAR', startDate: null, endDate: null, scheduleSlots: [{ dayOfWeek: 1, startTime: '17:00:00', endTime: '18:00:00' }],
  sessionsPerWeek: 1, hoursPerWeek: 1, free: false, priceAmount: 1200, currency: 'TRY', billingPeriod: 'MONTHLY', priceNotes: null, discountType: null, discountValue: null,
  discountEndsAt: null, discountedPriceAmount: null, hasActiveDiscount: false, equipmentNeeded: false, equipmentProvided: false, equipmentBuy: false, equipmentRent: false,
  equipmentDescription: null, equipmentCostNote: null, hasOtherFees: false, otherFees: [], capacity: null, acceptingApplications: true, instructorCount: null,
  instructorNames: null, onAdminHold: false, adminHoldNote: null, publishedAt: '2026-12-01T10:00:00Z', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z', ...over,
})
const courseDetail = (over = {}) => ({
  course: course(), providerId: 'p1', providerName: 'Demo Kulüp', providerActive: true, publiclyVisible: true,
  counts: { applications: { ACCEPTED: 2, SUBMITTED: 1 }, applicationsTotal: 3, savedBy: 5, conversations: 2 }, ...over,
})

const dialog = (w: { find: (s: string) => { attributes: (n: string) => string | undefined; text: () => string } }) => w.find('dialog')

// ================================================================ Hesaplar
describe('Hesaplar list', () => {
  it('shows names and no email, phone or birth date, and keeps the filters in the address', async () => {
    api.accounts.mockResolvedValue(paged([accountItem(), accountItem({ id: 'a2', firstName: 'Yönetici', lastName: 'İki', accountType: 'PROVIDER_MANAGER', status: 'DISABLED' })]))
    const { w, router } = await mountAt('/admin/accounts?type=USER&status=ACTIVE&q=Ki%C5%9Fi&page=2', AdminAccountsView)
    expect(api.accounts).toHaveBeenCalledWith({ type: 'USER', status: 'ACTIVE', q: 'Kişi' }, 2)
    expect(w.text()).toContain('Kişi Bir')
    expect(w.text()).not.toContain('@')
    expect(w.text()).not.toContain('+90')
    expect(w.find('table a').attributes('href')).toBe('/admin/accounts/a1')

    await w.find('[data-test=filter-type]').setValue('PROVIDER_MANAGER')
    await flushPromises()
    expect(router.currentRoute.value.query.type).toBe('PROVIDER_MANAGER')
    expect(router.currentRoute.value.query.page).toBeUndefined()
    expect(api.accounts).toHaveBeenLastCalledWith({ type: 'PROVIDER_MANAGER', status: 'ACTIVE', q: 'Kişi' }, 1)
  })

  it('searches by name through the address', async () => {
    api.accounts.mockResolvedValue(paged([]))
    const { w, router } = await mountAt('/admin/accounts', AdminAccountsView)
    await w.find('[data-test=filter-q]').setValue('Ayşe')
    await w.find('[data-test=search-submit]').trigger('submit')
    await w.find('form[role=search]').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query.q).toBe('Ayşe')
  })

  it('finds by exact email: the email goes in the body only, never in the address, then opens the account page', async () => {
    api.accounts.mockResolvedValue(paged([]))
    api.lookupAccount.mockResolvedValue(accountView())
    const { w, router } = await mountAt('/admin/accounts', AdminAccountsView)
    await w.find('[data-test=lookup-email]').setValue('Kisi.Bir@example.test')
    await w.find('form:not([role=search])').trigger('submit')
    await flushPromises()
    expect(api.lookupAccount).toHaveBeenCalledWith('Kisi.Bir@example.test')
    expect(router.currentRoute.value.fullPath).toBe('/admin/accounts/a1')
    expect(router.currentRoute.value.fullPath).not.toContain('@')
    expect(router.currentRoute.value.fullPath).not.toContain('example')
  })

  it('does not send a lookup for something that is not an email, and says a missing account in words', async () => {
    api.accounts.mockResolvedValue(paged([]))
    const { w } = await mountAt('/admin/accounts', AdminAccountsView)
    await w.find('[data-test=lookup-email]').setValue('kisi')
    await w.find('form:not([role=search])').trigger('submit')
    await flushPromises()
    expect(api.lookupAccount).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.adminRecords.accounts.lookupInvalid)

    api.lookupAccount.mockRejectedValue(new ApiError(404, 'ACCOUNT_NOT_FOUND', 'x'))
    await w.find('[data-test=lookup-email]').setValue('yok@example.test')
    await w.find('form:not([role=search])').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.admin.errors.ACCOUNT_NOT_FOUND)
  })
})

describe('Hesap page', () => {
  const open = () => {
    api.account.mockResolvedValue(accountView())
    return mountAt('/admin/accounts/a1', AdminAccountView, '/admin/accounts/:id')
  }

  it('shows every field, the logged line, the counts and a link to the activity log of the account', async () => {
    const { w } = await open()
    expect(w.text()).toContain('kisi.bir@example.test')
    expect(w.text()).toContain(t.admin.logged)
    expect(w.text()).toContain(t.adminRecords.account.countsNote)
    expect(w.find('[data-test=link-activity]').attributes('href')).toContain('subjectAccountId=a1')
  })

  it('shows empty fields as a dash', async () => {
    api.account.mockResolvedValue(accountView({ account: { ...accountView().account, phone: null } }))
    const { w } = await mountAt('/admin/accounts/a1', AdminAccountView, '/admin/accounts/:id')
    const row = w.findAll('.facts div').find((d) => d.find('dt').text() === t.adminRecords.account.phone)
    expect(row?.find('dd').text()).toBe(t.admin.none)
  })

  it('suspending opens the confirm step and sends nothing before confirming; the note goes along', async () => {
    const { w } = await open()
    await w.find('[data-test=suspend]').trigger('click')
    expect(dialog(w).attributes('open')).toBeDefined()
    expect(api.suspendAccount).not.toHaveBeenCalled()
    api.suspendAccount.mockResolvedValue(accountView({ account: { ...accountView().account, status: 'DISABLED' } }))
    await w.find('dialog textarea').setValue(' tekrar eden ihlal ')
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.suspendAccount).toHaveBeenCalledWith('a1', 'tekrar eden ihlal')
    expect(w.find('[data-test=reactivate]').exists()).toBe(true)
  })

  it('delete is red and last, the confirm says it cannot be undone, nothing is sent before, and a refusal is said in words', async () => {
    const { w } = await open()
    const buttons = w.findAll('[data-test=edit], [data-test=suspend], [data-test=reactivate], [data-test=delete]')
    expect(buttons[buttons.length - 1]!.attributes('data-test')).toBe('delete')
    expect(buttons[buttons.length - 1]!.classes()).toContain('danger')
    await w.find('[data-test=delete]').trigger('click')
    expect(dialog(w).text()).toContain(t.dialog.irreversible)
    expect(dialog(w).text()).toContain('3')
    expect(api.deleteAccount).not.toHaveBeenCalled()
    api.deleteAccount.mockRejectedValue(new ApiError(409, 'SOLE_PROVIDER_OWNER', 'x'))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deleteAccount).toHaveBeenCalledTimes(1)
    expect(dialog(w).text()).toContain(t.admin.errors.SOLE_PROVIDER_OWNER)
  })

  it('refuses a note over 500 characters in the confirm step', async () => {
    const { w } = await open()
    await w.find('[data-test=delete]').trigger('click')
    await w.find('dialog textarea').setValue('x'.repeat(501))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deleteAccount).not.toHaveBeenCalled()
    expect(dialog(w).text()).toContain(t.admin.note.tooLong(500))
  })

  it('has no suspend or delete for an admin account', async () => {
    api.account.mockResolvedValue(accountView({ account: { ...accountView().account, accountType: 'ADMIN' } }))
    const { w } = await mountAt('/admin/accounts/a1', AdminAccountView, '/admin/accounts/:id')
    expect(w.find('[data-test=suspend]').exists()).toBe(false)
    expect(w.find('[data-test=delete]').exists()).toBe(false)
  })

  it('edits with {note, changes} and only the fields that changed; no note or no change sends nothing', async () => {
    const { w } = await open()
    await w.find('[data-test=edit]').trigger('click')
    await w.find('[data-test=edit-save]').trigger('click')
    await w.find('form[aria-label]').trigger('submit')
    await flushPromises()
    expect(api.editAccount).not.toHaveBeenCalled()
    expect(w.find('[data-test=note-error]').exists()).toBe(true)

    await w.find('[data-test=edit-firstName]').setValue('Yeni Ad')
    await w.find('form[aria-label]').trigger('submit')
    await flushPromises()
    expect(api.editAccount).not.toHaveBeenCalled() // still no note

    await w.find('textarea[data-test=note]').setValue('yazım düzeltmesi')
    api.editAccount.mockResolvedValue(accountView({ account: { ...accountView().account, firstName: 'Yeni Ad' } }))
    await w.find('form[aria-label]').trigger('submit')
    await flushPromises()
    expect(api.editAccount).toHaveBeenCalledWith('a1', { note: 'yazım düzeltmesi', changes: { firstName: 'Yeni Ad' } })
  })
})

// ================================================================ Kurumlar
describe('Kurumlar list', () => {
  it('has no email, filters in the address, and sends the switches as booleans', async () => {
    api.providers.mockResolvedValue(paged([{ id: 'p1', name: 'Demo Kulüp', providerType: 'CLUB', city: 'İstanbul', active: false, publiclyVisible: false, planCode: 'PRO', courseCount: 4, createdAt: '2026-11-01T10:00:00Z' }]))
    const { w, router } = await mountAt('/admin/providers?q=demo&active=false&visible=false&type=CLUB', AdminProvidersView)
    expect(api.providers).toHaveBeenCalledWith({ q: 'demo', active: false, visible: false, type: 'CLUB' }, 1)
    expect(w.text()).toContain('Demo Kulüp')
    expect(w.text()).not.toContain('@')
    expect(w.find('table a').attributes('href')).toBe('/admin/providers/p1')
    await w.find('[data-test=filter-active]').setValue('true')
    await flushPromises()
    expect(router.currentRoute.value.query.active).toBe('true')
    expect(api.providers).toHaveBeenLastCalledWith({ q: 'demo', active: true, visible: false, type: 'CLUB' }, 1)
  })
})

describe('Kurum page', () => {
  async function open() {
    api.provider.mockResolvedValue(providerView())
    prov.get.mockResolvedValue(provider())
    prov.locations.mockResolvedValue([])
    prov.serviceAreas.mockResolvedValue([])
    api.courses.mockResolvedValue(paged([courseItem()]))
    api.images.mockResolvedValue(paged([]))
    return mountAt('/admin/providers/p1', AdminProviderView, '/admin/providers/:id')
  }

  it('shows members without emails, the membership and the courses with a link to the admin course page', async () => {
    const { w } = await open()
    expect(w.text()).toContain('Yönetici Bir')
    expect(w.text()).not.toContain('@')
    expect(w.text()).toContain(t.admin.logged)
    expect(w.find('a[href="/admin/courses/c1"]').exists()).toBe(true)
    expect(api.courses).toHaveBeenCalledWith({ providerId: 'p1' }, 1, 50)
    expect(w.text()).not.toContain('Mesajlar:')
  })

  it('deactivating says the team reads the note, and sends nothing before confirming', async () => {
    const { w } = await open()
    await w.find('[data-test=deactivate]').trigger('click')
    expect(dialog(w).attributes('open')).toBeDefined()
    expect(dialog(w).text()).toContain(t.admin.note.hintTeam)
    expect(api.deactivateProvider).not.toHaveBeenCalled()
    api.deactivateProvider.mockResolvedValue(providerView({ active: false }))
    await w.find('dialog textarea').setValue('şikayet üzerine')
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deactivateProvider).toHaveBeenCalledWith('p1', 'şikayet üzerine')
  })

  it('delete lists the counts, says it cannot be undone, and sends nothing before confirming', async () => {
    const { w } = await open()
    await w.find('[data-test=delete]').trigger('click')
    expect(dialog(w).text()).toContain(t.dialog.irreversible)
    expect(dialog(w).text()).toContain('1 kurs')
    expect(api.deleteProvider).not.toHaveBeenCalled()
    api.deleteProvider.mockResolvedValue({ id: 'p1', targetType: 'PROVIDER', removed: {} })
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deleteProvider).toHaveBeenCalledWith('p1', '')
  })

  it('refuses a note over 500 characters in the confirm step', async () => {
    const { w } = await open()
    await w.find('[data-test=deactivate]').trigger('click')
    await w.find('dialog textarea').setValue('x'.repeat(501))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deactivateProvider).not.toHaveBeenCalled()
  })

  it('changing the plan needs a note', async () => {
    const { w } = await open()
    await w.find('[data-test=plan]').trigger('click')
    await w.find('[data-test=plan-save]').trigger('click')
    await w.find('form.plan').trigger('submit')
    await flushPromises()
    expect(api.changePlan).not.toHaveBeenCalled()
    api.changePlan.mockResolvedValue(providerView())
    await w.find('form.plan textarea').setValue('mağaza satın alması ulaşmadı')
    await w.find('form.plan').trigger('submit')
    await flushPromises()
    expect(api.changePlan).toHaveBeenCalledWith('p1', 'PRO', 'mağaza satın alması ulaşmadı')
  })

  it('edits the profile with {note, version, changes} holding only what changed', async () => {
    const { w } = await open()
    await w.find('[data-test=edit]').trigger('click')
    await w.find('[data-test=edit-description]').setValue('Yeni açıklama')
    await w.find('form[aria-label] textarea[data-test=note]').setValue('açıklama güncellendi')
    api.editProvider.mockResolvedValue(provider({ description: 'Yeni açıklama' }))
    await w.find('form[aria-label]').trigger('submit')
    await flushPromises()
    expect(api.editProvider).toHaveBeenCalledWith('p1', { note: 'açıklama güncellendi', version: 4, changes: { description: 'Yeni açıklama' } })
  })

  it('does not send a profile edit without a note', async () => {
    const { w } = await open()
    await w.find('[data-test=edit]').trigger('click')
    await w.find('[data-test=edit-description]').setValue('Yeni açıklama')
    await w.find('form[aria-label]').trigger('submit')
    await flushPromises()
    expect(api.editProvider).not.toHaveBeenCalled()
    expect(w.find('[data-test=note-error]').exists()).toBe(true)
  })
})

// ================================================================ Kurslar
describe('Kurslar list', () => {
  it('keeps the filters in the address and sends them', async () => {
    api.courses.mockResolvedValue(paged([courseItem({ onAdminHold: true })]))
    const { w, router } = await mountAt('/admin/courses?q=voley&status=DRAFT&type=SPORTS&providerId=p1&onHold=true', AdminCoursesView)
    expect(api.courses).toHaveBeenCalledWith({ q: 'voley', status: 'DRAFT', type: 'SPORTS', providerId: 'p1', onHold: true }, 1)
    expect(w.text()).not.toContain('@')
    expect(w.find('table a[href="/admin/courses/c1"]').exists()).toBe(true)
    await w.find('[data-test=filter-status]').setValue('ARCHIVED')
    await flushPromises()
    expect(router.currentRoute.value.query.status).toBe('ARCHIVED')
  })
})

describe('Kurs page', () => {
  async function open(detail = courseDetail()) {
    api.course.mockResolvedValue(detail)
    prov.get.mockResolvedValue(provider())
    prov.locations.mockResolvedValue([])
    return mountAt('/admin/courses/c1', AdminCourseView, '/admin/courses/:id')
  }

  it('shows the hold note and the counts', async () => {
    const { w } = await open(courseDetail({ course: course({ onAdminHold: true, adminHoldNote: 'Uygunsuz içerik', status: 'DRAFT' }) }))
    expect(w.find('[data-test=hold]').text()).toContain('Uygunsuz içerik')
    expect(w.text()).toContain('Kız Voleybol Okulu')
    expect(w.find('[data-test=unpublish]').exists()).toBe(false)
    expect(w.find('[data-test=release]').exists()).toBe(true)
  })

  it('unpublishing opens the confirm (the team reads the note) and sends nothing before confirming', async () => {
    const { w } = await open()
    await w.find('[data-test=unpublish]').trigger('click')
    expect(dialog(w).attributes('open')).toBeDefined()
    expect(dialog(w).text()).toContain(t.admin.note.hintTeam)
    expect(api.unpublishCourse).not.toHaveBeenCalled()
    api.unpublishCourse.mockResolvedValue({})
    await w.find('dialog textarea').setValue('yanıltıcı fiyat')
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.unpublishCourse).toHaveBeenCalledWith('c1', 'yanıltıcı fiyat')
  })

  it('deleting a course with applications says the refusal in words; nothing is sent before confirming', async () => {
    const { w } = await open()
    await w.find('[data-test=delete]').trigger('click')
    expect(dialog(w).text()).toContain(t.dialog.irreversible)
    expect(api.deleteCourse).not.toHaveBeenCalled()
    api.deleteCourse.mockRejectedValue(new ApiError(409, 'COURSE_HAS_APPLICATIONS', 'x'))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(dialog(w).text()).toContain(t.admin.errors.COURSE_HAS_APPLICATIONS)
  })

  it('refuses a note over 500 characters in the confirm step', async () => {
    const { w } = await open()
    await w.find('[data-test=delete]').trigger('click')
    await w.find('dialog textarea').setValue('x'.repeat(501))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deleteCourse).not.toHaveBeenCalled()
  })

  it('edits through the kurum course form: {note, version, changes} with only the changed fields, and a note is required', async () => {
    const { w } = await open()
    await w.find('[data-test=edit]').trigger('click')
    const name = w.find('#course-form input[type=text]')
    await name.setValue('Yeni Kurs Adı')
    await w.find('form.note').trigger('submit')
    await flushPromises()
    expect(api.editCourse).not.toHaveBeenCalled()
    expect(w.find('[data-test=note-error]').exists()).toBe(true)

    await w.find('form.note textarea').setValue('ad düzeltildi')
    api.editCourse.mockResolvedValue(course({ name: 'Yeni Kurs Adı' }))
    await w.find('form.note').trigger('submit')
    await flushPromises()
    expect(api.editCourse).toHaveBeenCalledWith('c1', { note: 'ad düzeltildi', version: 7, changes: { name: 'Yeni Kurs Adı' } })
  })
})
