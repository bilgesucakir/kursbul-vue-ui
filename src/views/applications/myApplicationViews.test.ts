import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { applicationApi } from '@/api/applications'
import { session } from '@/auth/session'
import { setFlash } from '@/auth/flash'
import { setLang, t } from '@/i18n'
import MyApplicationsView from './MyApplicationsView.vue'
import MyApplicationView from './MyApplicationView.vue'

vi.mock('@/api/applications', () => ({
  applicationApi: { submit: vi.fn(), list: vi.fn(), get: vi.fn(), withdraw: vi.fn(), leave: vi.fn(), withdrawHealthConsent: vi.fn() },
}))

setLang('tr')

HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const page = { template: '<div />' }
const paged = (items: unknown[]) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0 })
const row = (over: Record<string, unknown> = {}) => ({
  id: 'a1', version: 0, status: 'SUBMITTED', courseId: 'c1', courseType: 'SPORTS', courseName: 'Voleybol', providerName: 'Demo Kulüp',
  applicantFirstName: 'Elif', applicantLastName: 'Kaya', applicantAge: 11, applicantGrade: null, relationship: 'CHILD',
  submittedAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', ...over,
})
const detail = (over: Record<string, unknown> = {}) => ({
  id: 'a1', version: 3, status: 'SUBMITTED', courseId: 'c1', courseType: 'SPORTS', courseName: 'Voleybol', providerName: 'Demo Kulüp',
  applicant: { firstName: 'Elif', lastName: 'Kaya', birthDate: '2015-03-04', age: 11, gender: 'FEMALE', phone: null, grade: null },
  relationship: 'CHILD', guardian: null, notes: null, healthWarningsAcknowledged: false, health: null, tryout: null,
  rejectionReason: null, rejectionNote: null, removalNote: null, submittedAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  firstResponseAt: null, acceptedAt: null, finalStatusAt: null, ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  session.state.accountId = 'a1'
  session.state.accountType = 'USER'
})

async function mountList(path = '/applications') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/applications', component: MyApplicationsView }, { path: '/applications/:id', component: page }, { path: '/courses', component: page }] })
  await router.push(path)
  await router.isReady()
  const w = mount(MyApplicationsView, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

describe('Başvurularım', () => {
  it('asks for the newest first and shows course, for whom, provider and status', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([row(), row({ id: 'a2', relationship: 'SELF' })]) as never)
    const { w } = await mountList()
    expect(applicationApi.list).toHaveBeenCalledWith('a1', expect.any(Object))
    const rows = w.findAll('[data-test=row]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('Voleybol')
    expect(rows[0]!.text()).toContain('Elif Kaya')
    expect(rows[0]!.text()).toContain('Demo Kulüp')
    expect(rows[0]!.find('[data-test=row-status]').text()).toContain(t.status.submitted)
    expect(rows[1]!.text()).toContain(t.myApps.forSelf)
  })

  it('shows the empty state with a way to search courses', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountList()
    expect(w.find('[data-test=empty]').text()).toContain('Henüz başvurunuz yok.')
    expect(w.find('[data-test=empty] a').text()).toBe('Kurs ara')
  })

  it('takes the status from the address: the pills are links, the rows are the ones with that status', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([row({ status: 'WITHDRAWN' }), row({ id: 'a2', courseName: 'Gitar' })]) as never)
    const { w } = await mountList('/applications?status=WITHDRAWN')
    expect(w.findAll('[data-test=row]').map((r) => r.find('[data-test=row-link]').text())).toEqual(['Voleybol'])
    const link = w.findAll('a').find((a) => a.text().includes(t.status.left))
    expect(link?.attributes('href')).toContain('status=LEFT')
  })

  it('phones: the status is a select that writes the address; a status without rows says so', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([row({ status: 'WITHDRAWN' })]) as never)
    const { w, router } = await mountList()
    await w.get('[data-test=own-status]').setValue('LEFT')
    await flushPromises()
    expect(router.currentRoute.value.query.status).toBe('LEFT')
    expect(w.find('[data-test=empty-filter]').text()).toContain('Bu durumda başvurunuz yok.')
    await w.get('[data-test=clear-filters]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.status).toBeUndefined()
    expect(w.findAll('[data-test=row]')).toHaveLength(1)
  })

  it('searches, filters and sorts over every row; nothing of it goes into the address', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([
      row(), row({ id: 'a2', courseName: 'Gitar', courseType: 'MUSIC', applicantFirstName: 'Can' }), row({ id: 'a3', courseName: 'Yüzme', providerName: 'Işık Spor' }),
    ]) as never)
    const { w, router } = await mountList()
    const names = () => w.findAll('[data-test=row-link]').map((r) => r.text())
    await w.get('[data-test=own-sort]').setValue('NAME_ASC')
    expect(names()).toEqual(['Gitar', 'Voleybol', 'Yüzme'])
    await w.get('[data-test=own-student]').setValue('Elif Kaya')
    expect(names()).toEqual(['Voleybol', 'Yüzme'])
    await w.get('[data-test=q]').setValue('isik yuzme')
    await w.get('[data-test=search]').trigger('submit')
    expect(names()).toEqual(['Yüzme'])
    expect(router.currentRoute.value.fullPath).toBe('/applications')
    expect(applicationApi.list).toHaveBeenCalledTimes(1)
  })

  it('has no tools and no status pills while there is no application at all', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([]) as never)
    const { w } = await mountList()
    expect(w.find('[data-test=own-sort]').exists()).toBe(false)
    expect(w.find('.pills').exists()).toBe(false)
  })

  it('reads the tryout date and place for a row that waits for one', async () => {
    vi.mocked(applicationApi.list).mockResolvedValue(paged([row({ status: 'TRYOUT_PENDING' })]) as never)
    vi.mocked(applicationApi.get).mockResolvedValue(detail({ status: 'TRYOUT_PENDING', tryout: { at: '2026-12-20T14:00:00Z', place: 'Spor salonu', notes: null } }) as never)
    const { w } = await mountList()
    expect(w.find('[data-test=row-tryout]').text()).toContain('Spor salonu')
    expect(w.find('[data-test=row-tryout]').text()).toContain('17:00')
  })
})

async function mountDetail(d: Record<string, unknown> = detail()) {
  vi.mocked(applicationApi.get).mockResolvedValue(d as never)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/applications/:id', component: MyApplicationView }, { path: '/applications', component: page }, { path: '/courses/:id', component: page }] })
  await router.push('/applications/a1')
  await router.isReady()
  const w = mount(MyApplicationView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return w
}
const has = (w: ReturnType<typeof mount>, k: string) => w.find(`[data-test=${k}]`).exists()

describe('Başvurum', () => {
  it('shows "Başvurunuz gönderildi." once after sending', async () => {
    setFlash('applicationSent')
    const w = await mountDetail()
    // Design 3.0: a green card with a title and what happens next
    expect(w.get('[data-test="sent"]').text()).toContain('Başvurunuz gönderildi')
    await w.get('[data-test="sent-close"]').trigger('click')
    expect(w.find('[data-test="sent"]').exists()).toBe(false)
  })

  it('withdraws after the question', async () => {
    const w = await mountDetail()
    expect([has(w, 'withdraw'), has(w, 'leave'), has(w, 'health-withdraw')]).toEqual([true, false, false])
    vi.mocked(applicationApi.withdraw).mockResolvedValue(detail({ status: 'WITHDRAWN' }) as never)
    await w.find('[data-test=withdraw]').trigger('click')
    expect(applicationApi.withdraw).not.toHaveBeenCalled()
    await w.find('dialog[open] button.danger').trigger('click')
    await flushPromises()
    expect(applicationApi.withdraw).toHaveBeenCalledWith('a1', 'a1')
    expect(w.text()).toContain(t.myApps.withdrawn)
    expect(has(w, 'withdraw')).toBe(false)
  })

  it('leaves the course only when accepted', async () => {
    const w = await mountDetail(detail({ status: 'ACCEPTED' }))
    expect([has(w, 'withdraw'), has(w, 'leave')]).toEqual([false, true])
    vi.mocked(applicationApi.leave).mockResolvedValue(detail({ status: 'LEFT' }) as never)
    await w.find('[data-test=leave]').trigger('click')
    await w.find('dialog[open] button.danger').trigger('click')
    await flushPromises()
    expect(applicationApi.leave).toHaveBeenCalledWith('a1', 'a1')
    expect(w.text()).toContain(t.myApps.left)
  })

  it('withdraws the health consent, then reads the application again without the health block', async () => {
    const health = { heightCm: 150, weightKg: 40, hasSupportNeeds: false, supportNeedsText: null }
    const w = await mountDetail(detail({ health }))
    expect(w.text()).toContain(t.appView.health)
    vi.mocked(applicationApi.withdrawHealthConsent).mockResolvedValue(undefined as never)
    vi.mocked(applicationApi.get).mockResolvedValue(detail({ health: null }) as never)
    await w.find('[data-test=health-withdraw]').trigger('click')
    await w.find('dialog[open] button.danger').trigger('click')
    await flushPromises()
    expect(applicationApi.withdrawHealthConsent).toHaveBeenCalledWith('a1', 'a1')
    expect(w.text()).toContain(t.myApps.healthWithdrawn)
    expect(has(w, 'health-withdraw')).toBe(false)
  })

  it('links to the conversation the application opened', async () => {
    const w = await mountDetail(detail({ conversationId: 't1' }))
    expect(w.find('[data-test=thread-link]').attributes('href')).toBe('/messages/t1')
    expect(w.find('[data-test=thread-link]').text()).toBe('Konuşmayı aç')
  })

  it('has no "Mesaj gönder"', async () => {
    const w = await mountDetail(detail({ status: 'ACCEPTED' }))
    expect(w.text()).not.toContain('Mesaj gönder')
  })

  it('the course and the kurum names are links; no separate "Kursa bak"', async () => {
    const w = await mountDetail(detail({ providerId: 'p9' }))
    expect(w.find('[data-test=course-link]').attributes('href')).toBe('/courses/c1')
    expect(w.find('[data-test=provider-link]').attributes('href')).toBe('/providers/p9')
    expect(w.text()).not.toContain('Kursa bak')
    const gone = await mountDetail(detail({ providerId: null }))
    expect(gone.find('[data-test=provider-link]').exists()).toBe(false)
    expect(gone.text()).toContain('Demo Kulüp')
  })

  const labels = (w: ReturnType<typeof mount>) => w.findAll('[data-test=details] dt').map((d) => d.text())

  it('"Başvuru detayları" shows only the filled fields of the applicant', async () => {
    const w = await mountDetail()
    expect(w.find('#ans-applicant').text()).toBe('Başvuru detayları')
    // name, birth date + age, gender and who applied; no phone, grade, guardian or note
    expect(labels(w)).toEqual([t.appView.name, t.appView.birthDate, t.appView.gender, t.appView.madeBy])
    expect(w.find('[data-test=details]').text()).toContain('11 yaşında')
  })

  it('"Başvuru detayları" shows every filled field: phone, grade, guardian block and note', async () => {
    const w = await mountDetail(
      detail({
        applicant: { firstName: 'Elif', lastName: 'Kaya', birthDate: '2015-03-04', age: 11, gender: 'FEMALE', phone: '05321234567', grade: 5 },
        guardian: { firstName: 'Ayşe', lastName: 'Kaya', phone: '05551112233', relationship: 'MOTHER' },
        notes: 'Sol elini kullanıyor.',
      }),
    )
    expect(labels(w)).toEqual([
      t.appView.name, t.appView.birthDate, t.appView.gender, t.appView.phone, t.appView.grade, t.appView.madeBy,
      t.appView.guardianName, t.appView.guardianPhone, t.appView.guardianRelationship, t.appView.notes,
    ])
    expect(w.find('[data-test=guardian-name]').text()).toBe('Ayşe Kaya')
    expect(w.find('[data-test=notes]').text()).toBe('Sol elini kullanıyor.')
  })

  it('says a missing application in words', async () => {
    vi.mocked(applicationApi.get).mockRejectedValue(new ApiError(404, 'APPLICATION_NOT_FOUND', 'x'))
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/applications/:id', component: MyApplicationView }, { path: '/applications', component: page }] })
    await router.push('/applications/zz')
    await router.isReady()
    const w = mount(MyApplicationView, { global: { plugins: [router] } })
    await flushPromises()
    expect(has(w, 'notfound')).toBe(true)
  })
})
