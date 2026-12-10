import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import { ApiError } from '@/api/client'
import { session } from '@/auth/session'
import DateField from '@/components/ui/DateField.vue'
import { setLang, t } from '@/i18n'
import AdminApplicationsView from './AdminApplicationsView.vue'
import AdminApplicationView from './AdminApplicationView.vue'
import AdminBranchesView from './AdminBranchesView.vue'
import AdminImagesView from './AdminImagesView.vue'
import AdminMembershipsView from './AdminMembershipsView.vue'
import AdminPromotionsView from './AdminPromotionsView.vue'
import AdminPromotionView from './AdminPromotionView.vue'

// Never a real server.
vi.mock('@/api/admin', async (original) => {
  const real = await original<typeof import('@/api/admin')>()
  const fns: Record<string, ReturnType<typeof vi.fn>> = {}
  return { ...real, adminApi: new Proxy({}, { get: (_t, k: string) => (fns[k] ??= vi.fn()) }) }
})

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

async function mountAt(path: string, view: object, routePath: string = path.split('?')[0]!) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: routePath, component: view },
      { path: '/', component: stub },
      { path: '/admin/promotions', component: stub },
      { path: '/admin/promotions/:id', component: stub },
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
  session.clear()
  session.state.accountId = 'admin1'
})

// ---------------------------------------------------------------- Başvurular
const appItem = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  status: 'SUBMITTED',
  courseId: 'c1',
  courseType: 'SPORTS',
  courseName: 'Yüzme',
  providerId: 'p1',
  providerName: 'Mavi Kurs',
  accountId: 'u1',
  applicantFirstName: 'Deniz',
  applicantLastName: 'Kaya',
  submittedAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  ...over,
})

describe('Başvurular list', () => {
  it('takes every filter from the address and sends it, with the page', async () => {
    api.applications!.mockResolvedValue(paged([appItem()], 3))
    await mountAt('/admin/applications?status=ACCEPTED&type=SPORTS&from=2026-12-01&to=2026-12-09&providerId=p1&courseId=c9&page=2', AdminApplicationsView, '/admin/applications')
    expect(api.applications).toHaveBeenCalledWith(
      { status: 'ACCEPTED', type: 'SPORTS', from: '2026-12-01', to: '2026-12-09', providerId: 'p1', courseId: 'c9' },
      2,
    )
  })

  it('ignores an unknown status or a badly written day in the address', async () => {
    api.applications!.mockResolvedValue(paged([]))
    await mountAt('/admin/applications?status=HACK&from=yesterday&providerId=a%20b', AdminApplicationsView, '/admin/applications')
    expect(api.applications).toHaveBeenCalledWith({ status: undefined, type: undefined, from: undefined, to: undefined, providerId: undefined, courseId: undefined }, 1)
  })

  it('shows a row that opens the application page, and no "@" anywhere', async () => {
    api.applications!.mockResolvedValue(paged([appItem()]))
    const { w } = await mountAt('/admin/applications', AdminApplicationsView)
    expect(w.find('table a').attributes('href')).toBe('/admin/applications/a1')
    expect(w.text()).toContain('Deniz Kaya')
    expect(w.text()).toContain(t.adminCatalog.applications.statuses.SUBMITTED)
    expect(w.text()).not.toContain('@')
  })

  it('changing the status filter puts it in the address', async () => {
    api.applications!.mockResolvedValue(paged([]))
    const { w, router } = await mountAt('/admin/applications?page=3', AdminApplicationsView)
    await w.find('[data-test=filter-status]').setValue('REJECTED')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ status: 'REJECTED' })
  })

  it('a provider filter from a link can be cleared', async () => {
    api.applications!.mockResolvedValue(paged([]))
    const { w, router } = await mountAt('/admin/applications?providerId=p1', AdminApplicationsView)
    await w.find('[data-test=for-provider] button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.providerId).toBeUndefined()
  })
})

describe('the application page', () => {
  const detail = () => ({
    id: 'a1',
    status: 'ACCEPTED',
    courseId: 'c1',
    courseType: 'SPORTS',
    courseName: 'Yüzme',
    providerId: 'p1',
    providerName: 'Mavi Kurs',
    accountId: 'u1',
    applicant: { firstName: 'Deniz', lastName: 'Kaya', birthDate: '2014-05-06', age: 12, gender: 'FEMALE', phone: '+905321234567', grade: null },
    relationship: 'CHILD',
    guardian: { firstName: 'Ayşe', lastName: 'Kaya', phone: '+905329876543', relationship: 'MOTHER' },
    notes: 'Haftasonu olabilir mi?',
    healthWarningsAcknowledged: true,
    tryout: { at: '2026-12-05T09:00:00Z', place: 'Havuz', notes: null },
    rejectionReason: null,
    rejectionNote: null,
    removalNote: null,
    submittedAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-06T10:00:00Z',
    firstResponseAt: '2026-12-02T10:00:00Z',
    acceptedAt: '2026-12-06T10:00:00Z',
    finalStatusAt: '2026-12-06T10:00:00Z',
  })

  it('shows every answer, the history, the logged line and links to the course and provider', async () => {
    api.application!.mockResolvedValue(detail())
    const { w } = await mountAt('/admin/applications/a1', AdminApplicationView, '/admin/applications/:id')
    expect(api.application).toHaveBeenCalledWith('a1')
    expect(w.find('[data-test=logged]').text()).toBe('Bu görüntüleme kayda alınır.')
    expect(w.find('[data-test=course-link]').attributes('href')).toBe('/admin/courses/c1')
    expect(w.find('[data-test=provider-link]').attributes('href')).toBe('/admin/providers/p1')
    expect(w.find('[data-test=applicant]').text()).toContain('Deniz Kaya')
    expect(w.find('[data-test=guardian]').text()).toContain('Anne')
    expect(w.find('[data-test=tryout]').text()).toContain('Havuz')
    expect(w.text()).toContain('Haftasonu olabilir mi?')
    expect(w.find('[data-test=history]').text()).toContain(t.adminCatalog.applications.detail.timeline.acceptedAt)
  })

  it('never renders health data, even when the answer carries it', async () => {
    const d = {
      ...detail(),
      heightCm: 171,
      weightKg: 58,
      supportNeeds: true,
      supportNeedsText: 'Astım ilacı kullanıyor',
      health: { heightCm: 171, weightKg: 58, supportNeedsText: 'Astım ilacı kullanıyor' },
      applicant: { ...detail().applicant, heightCm: 171, weightKg: 58, supportNeedsText: 'Astım ilacı kullanıyor' },
    }
    api.application!.mockResolvedValue(d)
    const { w } = await mountAt('/admin/applications/a1', AdminApplicationView, '/admin/applications/:id')
    const text = w.text()
    expect(text).not.toContain('171')
    expect(text).not.toContain('58 ')
    expect(text).not.toContain('Astım')
    expect(text).not.toMatch(/boy|kilo|destek ihtiyac/i)
    expect(w.html()).not.toContain('Astım')
  })

  it('has no action buttons', async () => {
    api.application!.mockResolvedValue(detail())
    const { w } = await mountAt('/admin/applications/a1', AdminApplicationView, '/admin/applications/:id')
    expect(w.findAll('button')).toHaveLength(0)
  })

  it('a 404 shows words, not server text', async () => {
    api.application!.mockRejectedValue(new ApiError(404, 'APPLICATION_NOT_FOUND', 'server text'))
    const { w } = await mountAt('/admin/applications/zz', AdminApplicationView, '/admin/applications/:id')
    expect(w.text()).toContain(t.admin.errors.APPLICATION_NOT_FOUND)
    expect(w.text()).not.toContain('server text')
  })
})

// ---------------------------------------------------------------- Görseller
const imgItem = (over: Record<string, unknown> = {}) => ({
  id: 'i1',
  kind: 'COURSE_PHOTO',
  providerId: 'p1',
  providerName: 'Mavi Kurs',
  courseId: 'c1',
  locationId: null,
  image: { id: 'im1', width: 400, height: 300, urls: { small: 'https://img.example/s.jpg', medium: 'https://img.example/m.jpg', large: 'https://img.example/l.jpg' } },
  publiclyVisible: true,
  createdAt: '2026-12-08T10:00:00Z',
  ...over,
})

describe('Görseller', () => {
  it('shows thumbnails with kind and provider, filters from the address', async () => {
    api.images!.mockResolvedValue(paged([imgItem()]))
    const { w } = await mountAt('/admin/images?kind=PROVIDER_LOGO&providerId=p1', AdminImagesView, '/admin/images')
    expect(api.images).toHaveBeenCalledWith({ kind: 'PROVIDER_LOGO', providerId: 'p1' }, 1)
    expect(w.find('img').attributes('src')).toBe('https://img.example/s.jpg')
    expect(w.find('[data-test=grid]').text()).toContain('Kurs fotoğrafı')
    expect(w.find('[data-test=grid]').text()).toContain('Mavi Kurs')
    expect(w.text()).not.toContain('@')
  })

  it('"Görseli sil" opens the confirm step first and sends nothing before it', async () => {
    api.images!.mockResolvedValue(paged([imgItem()]))
    const { w } = await mountAt('/admin/images', AdminImagesView)
    expect(w.find('dialog').attributes('open')).toBeUndefined()
    await w.find('[data-test=delete]').trigger('click')
    expect(w.find('dialog').attributes('open')).toBeDefined()
    expect(w.find('dialog').text()).toContain(t.adminCatalog.images.dialog.title)
    expect(w.find('dialog').text()).toContain(t.dialog.irreversible)
    expect(api.deleteImage).not.toHaveBeenCalled()

    api.deleteImage!.mockResolvedValue({ id: 'i1', kind: 'COURSE_PHOTO', providerId: 'p1' })
    api.images!.mockResolvedValue(paged([]))
    await w.find('dialog textarea').setValue(' uygunsuz ')
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deleteImage).toHaveBeenCalledWith('i1', 'uygunsuz')
    expect(w.text()).toContain(t.adminCatalog.images.deleted)
  })

  it('cancelling the confirm step sends nothing, and a note over 500 is refused', async () => {
    api.images!.mockResolvedValue(paged([imgItem()]))
    const { w } = await mountAt('/admin/images', AdminImagesView)
    await w.find('[data-test=delete]').trigger('click')
    await w.find('dialog textarea').setValue('x'.repeat(501))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deleteImage).not.toHaveBeenCalled()
    await w.find('dialog .quiet').trigger('click')
    expect(w.find('dialog').attributes('open')).toBeUndefined()
    expect(api.deleteImage).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------- Üyelikler
describe('Üyelikler', () => {
  it('sends the filters, links each row to the provider page, and shows no "@"', async () => {
    api.memberships!.mockResolvedValue(
      paged([
        { providerId: 'p1', providerName: 'Mavi Kurs', state: 'ACTIVE', planCode: 'PRO', source: 'APP_STORE', expiresAt: '2027-01-01T00:00:00Z', autoRenew: true },
        { providerId: 'p2', providerName: 'Yeşil Kurs', state: 'NONE', planCode: null, source: null, expiresAt: null, autoRenew: null },
      ]),
    )
    const { w } = await mountAt('/admin/memberships?state=ACTIVE&plan=PRO&source=APP_STORE', AdminMembershipsView, '/admin/memberships')
    expect(api.memberships).toHaveBeenCalledWith({ state: 'ACTIVE', plan: 'PRO', source: 'APP_STORE' }, 1)
    const links = w.findAll('table a')
    expect(links.map((a) => a.attributes('href'))).toEqual(['/admin/providers/p1', '/admin/providers/p2'])
    expect(w.text()).toContain('Profesyonel')
    expect(w.text()).toContain('App Store')
    expect(w.text()).not.toContain('@')
  })
})

// ---------------------------------------------------------------- Branşlar
const node = (id: number, nameTr: string, over: Record<string, unknown> = {}) => ({ id, slug: nameTr.toLowerCase(), nameTr, nameEn: nameTr, active: true, courseCount: 3, publishedCount: 2, ...over })

describe('Branşlar', () => {
  const tree = () => ({
    types: ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION'].map((type, i) => ({
      type,
      courseCount: 4,
      publishedCount: 3,
      categories:
        i === 0
          ? [node(1, 'Su sporları', { branches: [{ ...node(2, 'Yüzme'), subBranches: [node(3, 'Serbest', { active: false, courseCount: 0, publishedCount: 0 })] }] })]
          : [],
    })),
    uncategorized: [{ ...node(9, 'Yetim branş'), subBranches: [] }],
  })

  it('lists the 5 types with categories, branches and sub-branches, counts and inactive marks', async () => {
    api.branches!.mockResolvedValue(tree())
    const { w } = await mountAt('/admin/branches', AdminBranchesView)
    expect(w.findAll('[data-test^=type-]')).toHaveLength(5)
    const sports = w.find('[data-test=type-SPORTS]')
    expect(sports.text()).toContain('Su sporları')
    expect(sports.text()).toContain('Yüzme')
    expect(sports.text()).toContain('Serbest')
    expect(sports.text()).toContain(t.adminCatalog.branches.inactive)
    expect(sports.text()).toContain(t.adminCatalog.branches.courseCount(3, 2))
    expect(w.find('[data-test=uncategorized]').text()).toContain('Yetim branş')
  })

  it('shows the "Diğer" names per type, paged, with a Listeye ekle button per name', async () => {
    api.customBranches!.mockResolvedValue(paged([{ name: 'Okçuluk', type: 'SPORTS', courseCount: 5, publishedCount: 4 }], 2))
    const { w } = await mountAt('/admin/branches?view=custom&type=SPORTS&page=2', AdminBranchesView, '/admin/branches')
    expect(api.customBranches).toHaveBeenCalledWith('SPORTS', 2)
    expect(w.find('table').text()).toContain('Okçuluk')
    expect(w.find('[data-test=promote]').text()).toBe(t.adminCatalog.branches.promote.open)
  })
})

// ---------------------------------------------------------------- Kampanyalar
const promo = (over: Record<string, unknown> = {}) => ({
  id: 'k1',
  version: 2,
  sponsorName: 'Örnek Spor',
  titleTr: 'Örnek Spor’da fırsat',
  titleEn: 'Offer at Örnek Spor',
  bodyTr: null,
  bodyEn: null,
  code: 'KURSBUL10',
  url: 'https://ornek-spor.example/k',
  startsAt: '2026-12-08T00:00:00Z',
  endsAt: '2026-12-14T20:59:00Z',
  status: 'DRAFT',
  sortOrder: 1,
  shownNow: false,
  createdBy: 'admin1',
  createdAt: '2026-12-07T00:00:00Z',
  updatedAt: '2026-12-07T00:00:00Z',
  ...over,
})

describe('Kampanyalar list', () => {
  it('lists with the status filter and rows that open the form', async () => {
    api.promotions!.mockResolvedValue(paged([promo(), promo({ id: 'k2', status: 'ACTIVE' })]))
    const { w } = await mountAt('/admin/promotions?status=DRAFT', AdminPromotionsView, '/admin/promotions')
    expect(api.promotions).toHaveBeenCalledWith('DRAFT', 1)
    expect(w.findAll('table a').map((a) => a.attributes('href'))).toEqual(['/admin/promotions/k1', '/admin/promotions/k2'])
    expect(w.text()).toContain('Taslak')
    expect(w.text()).toContain('Yayında')
    expect(w.find('[data-test=new]').attributes('href')).toBe('/admin/promotions/new')
    expect(w.text()).not.toContain('@')
  })
})

describe('the promotion form', () => {
  const openNew = () => mountAt('/admin/promotions/new', AdminPromotionView, '/admin/promotions/:id')
  const openOne = async (p: Record<string, unknown>) => {
    api.promotion!.mockResolvedValue(p)
    return mountAt(`/admin/promotions/${p.id}`, AdminPromotionView, '/admin/promotions/:id')
  }
  async function fillValid(w: Awaited<ReturnType<typeof openNew>>['w']) {
    await w.find('[data-test=sponsor]').setValue('Örnek Spor')
    await w.find('[data-test=title-tr]').setValue('Başlık')
    await w.find('[data-test=title-en]').setValue('Title')
    const days = w.findAllComponents(DateField)
    days[0]!.vm.$emit('update:modelValue', '2026-12-10')
    days[1]!.vm.$emit('update:modelValue', '2026-12-12')
    await flushPromises()
  }

  it('asks for the sponsor name and both titles, and sends nothing', async () => {
    const { w } = await openNew()
    await w.find('[data-test=save]').trigger('click')
    await flushPromises()
    expect(api.createPromotion).not.toHaveBeenCalled()
    const text = w.find('[data-test=form]').text()
    expect(text).toContain(t.adminCatalog.promotions.validation.sponsorRequired)
    expect(text).toContain(t.adminCatalog.promotions.validation.titleTrRequired)
    expect(text).toContain(t.adminCatalog.promotions.validation.titleEnRequired)
    expect(text).toContain(t.adminCatalog.promotions.validation.startRequired)
  })

  it('refuses a link that is not https', async () => {
    const { w } = await openNew()
    await fillValid(w)
    for (const bad of ['http://ornek.example', 'javascript:alert(1)', 'ornek.example', 'https://user:pw@ornek.example', 'https://a b.example']) {
      await w.find('[data-test=url]').setValue(bad)
      await w.find('[data-test=save]').trigger('click')
      await flushPromises()
      expect(w.find('[data-test=form]').text()).toContain(t.adminCatalog.promotions.validation.urlHttps)
    }
    expect(api.createPromotion).not.toHaveBeenCalled()
    await w.find('[data-test=url]').setValue('https://ornek-spor.example/kampanya')
    api.createPromotion!.mockResolvedValue(promo())
    await w.find('[data-test=save]').trigger('click')
    await flushPromises()
    expect(api.createPromotion).toHaveBeenCalledTimes(1)
  })

  it('refuses an end that is not after the start', async () => {
    const { w } = await openNew()
    await fillValid(w)
    const days = w.findAllComponents(DateField)
    days[1]!.vm.$emit('update:modelValue', '2026-12-09')
    await flushPromises()
    await w.find('[data-test=save]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test=form]').text()).toContain(t.adminCatalog.promotions.validation.periodOrder)
    expect(api.createPromotion).not.toHaveBeenCalled()
  })

  it('refuses a code with odd characters', async () => {
    const { w } = await openNew()
    await fillValid(w)
    await w.find('[data-test=code]').setValue('KOD 10!')
    await w.find('[data-test=save]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test=form]').text()).toContain(t.adminCatalog.promotions.validation.codeFormat)
    expect(api.createPromotion).not.toHaveBeenCalled()
  })

  it('Kaydet makes a draft; Yayınla makes it live', async () => {
    const { w } = await openNew()
    await fillValid(w)
    api.createPromotion!.mockResolvedValue(promo())
    await w.find('[data-test=save]').trigger('click')
    await flushPromises()
    expect(api.createPromotion!.mock.calls[0]![0]).toMatchObject({ sponsorName: 'Örnek Spor', titleTr: 'Başlık', titleEn: 'Title', status: 'DRAFT', sortOrder: 0, code: null, url: null })
    expect(w.text()).toContain(t.adminCatalog.promotions.done.created)

    const second = await openNew()
    await fillValid(second.w)
    api.createPromotion!.mockResolvedValue(promo({ status: 'ACTIVE' }))
    await second.w.find('[data-test=publish]').trigger('click')
    await flushPromises()
    expect(api.createPromotion!.mock.calls[1]![0]).toMatchObject({ status: 'ACTIVE' })
  })

  it('a draft can be saved, published and deleted; the version goes with a replace', async () => {
    const { w } = await openOne(promo())
    expect(w.find('[data-test=end]').exists()).toBe(false)
    api.replacePromotion!.mockResolvedValue(promo({ version: 3, status: 'ACTIVE' }))
    await w.find('[data-test=publish]').trigger('click')
    await flushPromises()
    expect(api.replacePromotion).toHaveBeenCalledTimes(1)
    expect(api.replacePromotion!.mock.calls[0]![0]).toBe('k1')
    expect(api.replacePromotion!.mock.calls[0]![1]).toMatchObject({ status: 'ACTIVE', version: 2 })
    expect(w.text()).toContain(t.adminCatalog.promotions.done.published)
  })

  it('Sil opens the confirm step first and sends nothing before it, then goes back to the list', async () => {
    const { w, router } = await openOne(promo())
    await w.find('[data-test=delete]').trigger('click')
    expect(w.find('dialog').attributes('open')).toBeDefined()
    expect(w.find('dialog').text()).toContain(t.dialog.irreversible)
    expect(api.deletePromotion).not.toHaveBeenCalled()
    api.deletePromotion!.mockResolvedValue(undefined)
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.deletePromotion).toHaveBeenCalledWith('k1')
    expect(router.currentRoute.value.path).toBe('/admin/promotions')
    expect(router.currentRoute.value.query.done).toBe('deleted')
  })

  it('a live promotion has Bitir (with confirm) and no Sil, and Kaydet keeps it live', async () => {
    const { w } = await openOne(promo({ status: 'ACTIVE', shownNow: true }))
    expect(w.find('[data-test=delete]').exists()).toBe(false)
    expect(w.find('[data-test=publish]').exists()).toBe(false)
    api.replacePromotion!.mockResolvedValue(promo({ status: 'ACTIVE' }))
    await w.find('[data-test=save]').trigger('click')
    await flushPromises()
    expect('status' in (api.replacePromotion!.mock.calls[0]![1] as object)).toBe(false)

    await w.find('[data-test=end]').trigger('click')
    expect(api.endPromotion).not.toHaveBeenCalled()
    api.endPromotion!.mockResolvedValue(promo({ status: 'ENDED' }))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.endPromotion).toHaveBeenCalledWith('k1')
    expect(w.text()).toContain(t.adminCatalog.promotions.done.ended)
    expect(w.find('[data-test=save]').exists()).toBe(false)
    expect(w.find('[data-test=locked]').exists()).toBe(true)
  })

  it('shows PROMOTION_NOT_ACTIVE and PROMOTION_NOT_DRAFT in words and keeps the dialog open', async () => {
    const live = await openOne(promo({ status: 'ACTIVE' }))
    await live.w.find('[data-test=end]').trigger('click')
    api.endPromotion!.mockRejectedValue(new ApiError(409, 'PROMOTION_NOT_ACTIVE', 'server text'))
    await live.w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(live.w.find('dialog').text()).toContain(t.admin.errors.PROMOTION_NOT_ACTIVE)
    expect(live.w.find('dialog').attributes('open')).toBeDefined()
    expect(live.w.text()).not.toContain('server text')

    const draft = await openOne(promo({ id: 'k3' }))
    await draft.w.find('[data-test=delete]').trigger('click')
    api.deletePromotion!.mockRejectedValue(new ApiError(409, 'PROMOTION_NOT_DRAFT', 'server text'))
    await draft.w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(draft.w.find('dialog').text()).toContain(t.admin.errors.PROMOTION_NOT_DRAFT)
  })

  it('shows a stale version in words', async () => {
    const { w } = await openOne(promo())
    api.replacePromotion!.mockRejectedValue(new ApiError(409, 'STALE_VERSION', 'x'))
    await w.find('[data-test=save]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain(t.admin.errors.STALE_VERSION)
  })

  it('has no discount word and no logo field', async () => {
    const { w } = await openNew()
    expect(w.text().toLowerCase()).not.toContain('indirim')
    expect(w.text().toLowerCase()).not.toContain('discount')
    expect(w.find('input[type=file]').exists()).toBe(false)
  })
})

// ---------------------------------------------------------------- Listeye ekle
describe('Branşlar: Listeye ekle', () => {
  const tree = () => ({
    types: ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION'].map((type, i) => ({
      type,
      courseCount: 4,
      publishedCount: 3,
      categories: i === 0 ? [{ ...node(1, 'Su sporları'), branches: [{ ...node(2, 'Yüzme'), subBranches: [] }] }] : [],
    })),
    uncategorized: [],
  })

  async function open() {
    api.customBranches!.mockResolvedValue(paged([{ name: 'Okçuluk', type: 'SPORTS', courseCount: 5, publishedCount: 4 }]))
    api.branches!.mockResolvedValue(tree())
    const m = await mountAt('/admin/branches?view=custom', AdminBranchesView, '/admin/branches')
    await m.w.find('[data-test=promote]').trigger('click')
    await flushPromises()
    return m
  }
  async function fill(w: Awaited<ReturnType<typeof open>>['w'], parent = '') {
    await w.find('[data-test=promote-category]').setValue('1')
    if (parent) await w.find('[data-test=promote-parent]').setValue(parent)
    await w.find('[data-test=promote-form]').trigger('submit')
    await flushPromises()
  }

  it('prefills the names, needs a category, and sends nothing before the confirm step', async () => {
    const { w } = await open()
    expect((w.find('[data-test=promote-name-tr]').element as HTMLInputElement).value).toBe('Okçuluk')
    expect((w.find('[data-test=promote-name-en]').element as HTMLInputElement).value).toBe('Okçuluk')
    await w.find('[data-test=promote-form]').trigger('submit')
    expect(w.find('dialog').attributes('open')).toBeUndefined()
    await fill(w)
    expect(w.find('dialog').attributes('open')).toBeDefined()
    expect(w.find('dialog').text()).toContain('5 kurs')
    expect(api.promoteCustomBranch).not.toHaveBeenCalled()
  })

  it('promotes to a branch, reloads and says how many courses moved', async () => {
    const { w } = await open()
    await fill(w)
    api.promoteCustomBranch!.mockResolvedValue({ branchId: 10, movedCourses: 5 })
    await w.find('dialog textarea').setValue('sık kullanılan ad')
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.promoteCustomBranch).toHaveBeenCalledWith({
      type: 'SPORTS', name: 'Okçuluk', categoryId: 1, nameTr: 'Okçuluk', nameEn: 'Okçuluk', note: 'sık kullanılan ad',
    })
    expect(w.text()).toContain('5 kurs yeni branşa taşındı.')
    expect(api.customBranches!.mock.calls.length).toBeGreaterThan(1)
  })

  it('with a parent branch it is a sub-branch (parentBranchId is sent)', async () => {
    const { w } = await open()
    await fill(w, '2')
    expect(w.find('dialog').text()).toContain(t.adminCatalog.branches.promote.kindSub)
    api.promoteCustomBranch!.mockResolvedValue({ subBranchId: 11, movedCourses: 5 })
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.promoteCustomBranch).toHaveBeenCalledWith(expect.objectContaining({ parentBranchId: 2 }))
    expect(api.promoteCustomBranch!.mock.calls[0]![0]).not.toHaveProperty('categoryId')
  })

  it('sends only targetBranchId when linking to an existing branch', async () => {
    const { w } = await open()
    await w.find('[data-test=mode-map]').trigger('click')
    await w.find('[data-test=promote-form]').trigger('submit')
    expect(w.find('dialog').attributes('open')).toBeUndefined()
    await w.find('[data-test=promote-target]').setValue('2')
    await w.find('[data-test=promote-form]').trigger('submit')
    await flushPromises()
    expect(w.find('dialog').text()).toContain('5 kurs')
    api.promoteCustomBranch!.mockResolvedValue({ branchId: 2, subBranchId: null, movedCourses: 5 })
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.promoteCustomBranch).toHaveBeenCalledWith({ type: 'SPORTS', name: 'Okçuluk', targetBranchId: 2 })
    expect(w.text()).toContain('5 kurs yeni branşa taşındı.')
  })

  it('on BRANCH_EXISTS for a branch offers to link onto it instead', async () => {
    const { w } = await open()
    await fill(w)
    api.promoteCustomBranch!.mockRejectedValue(new ApiError(409, 'BRANCH_EXISTS', 'x', null, { existingId: 2, existingKind: 'BRANCH' }))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    await w.find('[data-test=switch-map]').trigger('click')
    expect((w.find('[data-test=promote-target]').element as HTMLSelectElement).value).toBe('2')
  })

  it('says BRANCH_EXISTS and BRANCH_SLUG_EXISTS in words and keeps the dialog open', async () => {
    const { w } = await open()
    await fill(w)
    api.promoteCustomBranch!.mockRejectedValue(new ApiError(409, 'BRANCH_EXISTS', 'x'))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(w.find('dialog').text()).toContain(t.adminCatalog.branches.promote.errors.BRANCH_EXISTS)
    api.promoteCustomBranch!.mockRejectedValue(new ApiError(409, 'BRANCH_SLUG_EXISTS', 'x'))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(w.find('dialog').text()).toContain(t.adminCatalog.branches.promote.errors.BRANCH_SLUG_EXISTS)
  })
})
