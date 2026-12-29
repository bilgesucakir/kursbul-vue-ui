import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { providerApplicationApi } from '@/api/applications'
import { courseApi } from '@/api/courses'
import { currentProvider } from '@/panel/currentProvider'
import { applicationCount } from '@/panel/applicationCount'
import { setLang, t } from '@/i18n'
import { providerChatApi } from '@/api/chat'
import ApplicationList from '@/components/panel/ApplicationList.vue'
import ApplicationsView from './ApplicationsView.vue'
import ApplicationView from './ApplicationView.vue'
import { picker } from './pickerTest'

vi.mock('@/api/applications', () => ({
  providerApplicationApi: {
    list: vi.fn(), listForCourse: vi.fn(), get: vi.fn(), review: vi.fn(), tryoutInvitation: vi.fn(), accept: vi.fn(), reject: vi.fn(), remove: vi.fn(), exportCourse: vi.fn(),
  },
}))
vi.mock('@/api/chat', async (orig) => ({ ...(await orig<typeof import('@/api/chat')>()), providerChatApi: { startFromApplication: vi.fn() } }))
vi.mock('@/api/courses', () => ({ courseApi: { list: vi.fn(), get: vi.fn() } }))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in so ConfirmDialog can open
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }
const paged = (items: unknown[]) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0 })
const row = (over: Record<string, unknown> = {}) => ({
  id: 'a1', version: 0, status: 'SUBMITTED', courseId: 'c1', courseType: 'SPORTS', courseName: 'Voleybol', providerName: 'Demo',
  applicantFirstName: 'Elif', applicantLastName: 'Kaya', applicantAge: 11, applicantGrade: null, relationship: 'CHILD',
  submittedAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', providerSeenAt: null, unseen: true, ...over,
})
const detail = (over: Record<string, unknown> = {}) => ({
  id: 'a1', version: 3, status: 'SUBMITTED', courseId: 'c1', courseType: 'SPORTS', courseName: 'Voleybol', providerName: 'Demo',
  applicant: { firstName: 'Elif', lastName: 'Kaya', birthDate: '2015-03-04', age: 11, gender: 'FEMALE', phone: null, grade: null },
  relationship: 'CHILD', guardian: { firstName: 'Ayşe', lastName: 'Kaya', phone: '+905551112233', relationship: 'MOTHER' }, notes: null,
  healthWarningsAcknowledged: false, health: null, tryout: null, rejectionReason: null, rejectionNote: null, removalNote: null,
  submittedAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', firstResponseAt: null, acceptedAt: null, finalStatusAt: null, ...over,
})

function setProvider(role: 'OWNER' | 'STAFF' = 'OWNER') {
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: role }]
  currentProvider.state.selectedId = 'p1'
}

beforeEach(() => {
  vi.clearAllMocks()
  setProvider()
  vi.mocked(courseApi.list).mockResolvedValue(paged([{ id: 'c1', name: 'Voleybol' }]) as never)
  vi.mocked(courseApi.get).mockResolvedValue({ id: 'c1', tryoutRequired: false } as never)
  vi.spyOn(applicationCount, 'refresh').mockResolvedValue(undefined as never)
})

async function mountList(path = '/panel/applications') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/panel/applications', component: ApplicationsView }, { path: '/panel/applications/:id', component: page }],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(ApplicationsView, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

describe('Başvurular: Excel', () => {
  it('asks for the course first, and leaves drafts out of the choice', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row()]) as never)
    vi.mocked(providerApplicationApi.exportCourse).mockResolvedValue('b.xlsx')
    vi.mocked(courseApi.list).mockResolvedValue(paged([{ id: 'c1', name: 'Voleybol', status: 'PUBLISHED' }, { id: 'c2', name: 'Taslak', status: 'DRAFT' }]) as never)
    const { w } = await mountList()
    await w.find('[data-test=export-toggle]').trigger('click')
    expect(w.find('[data-test=export] button[type=submit]').attributes('disabled')).toBeDefined()
    expect(w.findAll('[data-test=export-course] option').map((o) => o.text())).toEqual([t.panelApps.export.chooseCourse, 'Voleybol'])
    await w.find('[data-test=export-course]').setValue('c1')
    await w.find('[data-test=export] input[type=checkbox]').setValue(true)
    await w.find('[data-test=export] form').trigger('submit')
    await flushPromises()
    expect(providerApplicationApi.exportCourse).toHaveBeenCalledWith('p1', 'c1')
  })

  it('is off without any application, but not when only a filter finds nothing', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountList()
    expect(w.find('[data-test=export-toggle]').attributes('disabled')).toBeDefined()
    const { w: filtered } = await mountList('/panel/applications?course=c1')
    expect(filtered.find('[data-test=export-toggle]').attributes('disabled')).toBeUndefined()
  })

  it('starts with the course the list is filtered by', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row()]) as never)
    const { w } = await mountList('/panel/applications?course=c1')
    await w.find('[data-test=export-toggle]').trigger('click')
    expect(w.find('[data-test=export] button[type=submit]').attributes('disabled')).toBeUndefined()
  })
})

describe('course tab list: Mesaj gönder per row', () => {
  async function mountTab() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/panel/courses/c1/applications', component: page }, { path: '/panel/applications/:id', component: page }, { path: '/panel/messages/:id', component: page }],
    })
    await router.push('/panel/courses/c1/applications')
    await router.isReady()
    const w = mount(ApplicationList, { props: { providerId: 'p1', courseId: 'c1' }, global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    return { w, router }
  }

  it('shows the action only for open statuses', async () => {
    const statuses = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'REMOVED']
    vi.mocked(providerApplicationApi.listForCourse).mockResolvedValue(paged(statuses.map((status, i) => row({ id: 'a' + i, status }))) as never)
    const { w } = await mountTab()
    const shown = w.findAll('[data-test=row]').map((r) => r.find('[data-test=row-message]').exists())
    expect(shown).toEqual([true, true, true, true, false, false, false])
    expect(w.find('[data-test=row-message]').text()).toBe(t.chatEntry.message)
    w.unmount()
  })

  it('exports this course without asking which one, only after the KVKK tick', async () => {
    vi.mocked(providerApplicationApi.listForCourse).mockResolvedValue(paged([row()]) as never)
    vi.mocked(providerApplicationApi.exportCourse).mockResolvedValue('basvurular-voleybol-26-12-2026.xlsx')
    const { w } = await mountTab()
    await w.find('[data-test=export-toggle]').trigger('click')
    expect(w.find('[data-test=export-course]').exists()).toBe(false)
    await w.find('[data-test=export] form').trigger('submit')
    expect(providerApplicationApi.exportCourse).not.toHaveBeenCalled()
    await w.find('[data-test=export] input[type=checkbox]').setValue(true)
    await w.find('[data-test=export] form').trigger('submit')
    await flushPromises()
    expect(providerApplicationApi.exportCourse).toHaveBeenCalledWith('p1', 'c1')
    expect(w.text()).toContain(t.panelApps.export.done('basvurular-voleybol-26-12-2026.xlsx'))
    w.unmount()
  })

  it('opens the dialog for that row, sends, and goes to the thread', async () => {
    vi.mocked(providerApplicationApi.listForCourse).mockResolvedValue(paged([row({ id: 'a1' }), row({ id: 'a2' })]) as never)
    vi.mocked(providerChatApi.startFromApplication).mockResolvedValue({ id: 'cv9' } as never)
    const { w, router } = await mountTab()
    await w.findAll('[data-test=row-message]')[1]!.trigger('click')
    await flushPromises()
    await w.find('[data-test=compose-body]').setValue('Merhaba')
    await w.find('dialog form').trigger('submit')
    await flushPromises()
    expect(providerChatApi.startFromApplication).toHaveBeenCalledWith('p1', 'a2', 'Merhaba')
    expect(router.currentRoute.value.path).toBe('/panel/messages/cv9')
    w.unmount()
  })
})

describe('panel list of applications', () => {
  it('opens on all applications, newest first (owner 2026-12-23)', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row()]) as never)
    const { w } = await mountList()
    expect(providerApplicationApi.list).toHaveBeenCalledWith('p1', expect.objectContaining({ sort: 'NEWEST', page: 0 }))
    expect((w.find('[data-test=status-filter]').element as HTMLSelectElement).value).toBe('') // Tüm durumlar
    expect((w.find('[data-test=sort]').element as HTMLSelectElement).value).toBe('NEWEST')
  })

  it('searches by the applicant name and clears every filter at once', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row()]) as never)
    const { w } = await mountList()
    expect(w.find('[data-test=clear-filters]').exists()).toBe(false)
    await w.get('#app-q').setValue('ayşe')
    await w.get('form[role=search]').trigger('submit')
    await flushPromises()
    expect(providerApplicationApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ q: 'ayşe', page: 0 }))
    await w.get('[data-test=clear-filters]').trigger('click')
    await flushPromises()
    expect(providerApplicationApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ q: undefined, status: undefined }))
  })

  it('marks a row nobody opened with a dot before the name, no tinted row', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row(), row({ id: 'a2', unseen: false })]) as never)
    const { w } = await mountList()
    const rows = w.findAll('[data-test=row]')
    expect(rows[0]!.find('[data-test=unseen-dot]').exists()).toBe(true)
    expect(rows[0]!.classes()).not.toContain('unseen')
    expect(rows[0]!.find('td.name').text()).toContain('Görülmedi')
    expect(rows[1]!.find('[data-test=unseen-dot]').exists()).toBe(false)
    expect(rows[1]!.find('td.name').text()).not.toContain('Görülmedi')
  })

  it('shows name, the bare age, course and only the status word (no extra "Yeni")', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row(), row({ id: 'a2', unseen: false })]) as never)
    const { w } = await mountList()
    const rows = w.findAll('[data-test=row]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('Elif Kaya')
    expect(rows[0]!.text()).toContain('Voleybol')
    expect(rows[0]!.find('[data-test=row-new]').exists()).toBe(false)
    expect(rows[0]!.findAll('[data-test=row-status]')).toHaveLength(1)
    expect(rows[0]!.find('td.age').text()).toMatch(/^\d+$/)
    expect(rows[0]!.find('[data-test=row-link]').attributes('href')).toBe('/panel/applications/a1')
  })

  it('keeps the filters in the address', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row()]) as never)
    const { w, router } = await mountList()
    await w.find('[data-test=status-filter]').setValue('IN_REVIEW')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ status: 'IN_REVIEW' })
    expect(providerApplicationApi.list).toHaveBeenLastCalledWith('p1', expect.objectContaining({ status: 'IN_REVIEW', unseen: undefined, sort: 'NEWEST' }))
    await w.find('[data-test=course-filter]').setValue('c1')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ status: 'IN_REVIEW', course: 'c1' })
  })

  it('reads the filters from the address', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([row()]) as never)
    await mountList('/panel/applications?course=c1&status=ALL&sort=OLDEST&page=2')
    expect(providerApplicationApi.list).toHaveBeenCalledWith('p1', expect.objectContaining({ courseId: 'c1', status: undefined, unseen: undefined, sort: 'OLDEST', page: 1 }))
  })

  it('says only that nothing matches the filter when there is nothing new (no extra text, no button)', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountList('/panel/applications?status=NEW')
    expect(w.find('[data-test=empty-new]').exists()).toBe(true)
    expect(w.find('[data-test=empty-new]').text()).toBe('Filtreye uyan başvuru yok.')
    expect(w.find('[data-test=empty-new] button').exists()).toBe(false)
  })

  it('says so when there are no applications at all', async () => {
    vi.mocked(providerApplicationApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountList()
    expect(w.find('[data-test=empty]').exists()).toBe(true)
  })
})

async function mountDetail(d: Record<string, unknown> = detail(), tryoutRequired = false) {
  vi.mocked(providerApplicationApi.get).mockResolvedValue(d as never)
  vi.mocked(courseApi.get).mockResolvedValue({ id: 'c1', tryoutRequired } as never)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/panel/applications/:id', component: ApplicationView }, { path: '/panel/applications', component: page }, { path: '/panel/courses/:id/applications', component: page }],
  })
  await router.push('/panel/applications/a1')
  await router.isReady()
  const w = mount(ApplicationView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return w
}

const has = (w: ReturnType<typeof mount>, k: string) => w.find(`[data-test=${k}]`).exists()

describe('panel application page', () => {
  it('opens the conversation instead of a new message when the application has one', async () => {
    const w = await mountDetail(detail({ conversationId: 't1' }))
    expect(w.find('[data-test=thread-link]').attributes('href')).toBe('/panel/messages/t1')
    expect(has(w, 'message-open')).toBe(false)
  })

  it('SUBMITTED, no tryout: İncelemeye al, Kabul et, Kabul etme', async () => {
    const w = await mountDetail()
    expect([has(w, 'review'), has(w, 'accept'), has(w, 'reject-open'), has(w, 'tryout-open'), has(w, 'remove-open')]).toEqual([true, true, true, false, false])
  })

  it('offers Seçmeye çağır only when the course has tryouts, and then no direct Kabul et before it', async () => {
    const w = await mountDetail(detail({ status: 'IN_REVIEW' }), true)
    expect([has(w, 'tryout-open'), has(w, 'accept'), has(w, 'reject-open')]).toEqual([true, false, true])
  })

  it('TRYOUT_PENDING can be accepted; ACCEPTED can be removed; the rest has no actions', async () => {
    expect(has(await mountDetail(detail({ status: 'TRYOUT_PENDING' }), true), 'accept')).toBe(true)
    const accepted = await mountDetail(detail({ status: 'ACCEPTED' }))
    expect([has(accepted, 'remove-open'), has(accepted, 'accept')]).toEqual([true, false])
    const rejected = await mountDetail(detail({ status: 'REJECTED' }))
    expect(has(rejected, 'no-actions')).toBe(true)
  })

  it('shows the health block only when there is health data', async () => {
    expect((await mountDetail()).text()).not.toContain(t.appView.health)
    const w = await mountDetail(detail({ health: { heightCm: 150, weightKg: 40, hasSupportNeeds: false, supportNeedsText: null } }))
    expect(w.text()).toContain(t.appView.health)
  })

  it('sends the version with an action and shows the new state', async () => {
    const w = await mountDetail()
    vi.mocked(providerApplicationApi.review).mockResolvedValue(detail({ status: 'IN_REVIEW', version: 4 }) as never)
    await w.find('[data-test=review]').trigger('click')
    await flushPromises()
    expect(providerApplicationApi.review).toHaveBeenCalledWith('p1', 'a1', 3)
    expect(w.text()).toContain(t.panelApps.reviewed)
  })

  it('Kabul et sends the version and says the person is now a student', async () => {
    const w = await mountDetail()
    vi.mocked(providerApplicationApi.accept).mockResolvedValue(detail({ status: 'ACCEPTED', version: 4 }) as never)
    await w.find('[data-test=accept]').trigger('click')
    await flushPromises()
    expect(providerApplicationApi.accept).toHaveBeenCalledWith('p1', 'a1', 3)
    expect(w.text()).toContain(t.panelApps.accepted)
  })

  it('Kabul etme says the applicant sees the reason and note, and sends them', async () => {
    const w = await mountDetail()
    await w.find('[data-test=reject-open]').trigger('click')
    expect(w.find('[data-test=reject-seen]').text()).toBe(t.panelApps.seenByApplicant)
    expect(t.panelApps.seenByApplicant).toBe('Başvuran bu nedeni ve notu görür.')
    await w.find('[data-test=reject-reason]').setValue('COURSE_FULL')
    await w.find('[data-test=reject-note]').setValue('Yer kalmadı')
    vi.mocked(providerApplicationApi.reject).mockResolvedValue(detail({ status: 'REJECTED', version: 4 }) as never)
    await w.find('[data-test=reject-form]').trigger('submit')
    await flushPromises()
    expect(providerApplicationApi.reject).toHaveBeenCalledWith('p1', 'a1', { version: 3, reason: 'COURSE_FULL', note: 'Yer kalmadı' })
  })

  it('Seçmeye çağır needs a future time and sends an instant', async () => {
    const w = await mountDetail(detail({ status: 'IN_REVIEW' }), true)
    await w.find('[data-test=tryout-open]').trigger('click')
    await w.find('[data-test=tryout-form]').trigger('submit')
    await flushPromises()
    expect(providerApplicationApi.tryoutInvitation).not.toHaveBeenCalled()
    picker(w, '[data-test=tryout-date]').set('2099-01-10')
    picker(w, '[data-test=tryout-time]').set('17:30')
    await w.find('[data-test=tryout-place]').setValue('Spor salonu')
    vi.mocked(providerApplicationApi.tryoutInvitation).mockResolvedValue(detail({ status: 'TRYOUT_PENDING', version: 4 }) as never)
    await w.find('[data-test=tryout-form]').trigger('submit')
    await flushPromises()
    expect(providerApplicationApi.tryoutInvitation).toHaveBeenCalledWith('p1', 'a1', expect.objectContaining({
      version: 3, tryoutAt: '2099-01-10T14:30:00Z', tryoutPlace: 'Spor salonu',
    }))
  })

  it('Kurstan çıkar warns, asks once more, then sends', async () => {
    const w = await mountDetail(detail({ status: 'ACCEPTED' }))
    await w.find('[data-test=remove-open]').trigger('click')
    expect(w.find('[data-test=remove-seen]').text()).toBe(t.panelApps.removeSeen)
    await w.find('[data-test=remove-form]').trigger('submit')
    const dialog = w.find('dialog[open]')
    expect(dialog.exists()).toBe(true)
    vi.mocked(providerApplicationApi.remove).mockResolvedValue(detail({ status: 'REMOVED', version: 4 }) as never)
    await dialog.find('button.danger').trigger('click')
    await flushPromises()
    expect(providerApplicationApi.remove).toHaveBeenCalledWith('p1', 'a1', expect.objectContaining({ version: 3 }))
  })

  it('STALE_VERSION reloads the application and says a colleague changed it', async () => {
    const w = await mountDetail()
    vi.mocked(providerApplicationApi.accept).mockRejectedValue(new ApiError(409, 'STALE_VERSION', 'x'))
    vi.mocked(providerApplicationApi.get).mockResolvedValue(detail({ status: 'REJECTED', version: 5 }) as never)
    await w.find('[data-test=accept]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Bu başvuru başka bir yönetici tarafından güncellendi.')
    expect(providerApplicationApi.get).toHaveBeenCalledTimes(2)
    expect(has(w, 'accept')).toBe(false)
  })

  it('says a missing application in words', async () => {
    vi.mocked(providerApplicationApi.get).mockRejectedValue(new ApiError(404, 'APPLICATION_NOT_FOUND', 'x'))
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/panel/applications/:id', component: ApplicationView }, { path: '/panel/applications', component: page }] })
    await router.push('/panel/applications/zz')
    await router.isReady()
    const w = mount(ApplicationView, { global: { plugins: [router] } })
    await flushPromises()
    expect(has(w, 'notfound')).toBe(true)
  })
})
