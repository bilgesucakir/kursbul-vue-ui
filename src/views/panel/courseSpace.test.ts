import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { spaceStaffApi } from '@/api/courseSpace'
import { providerApi } from '@/api/providers'
import { setLang } from '@/i18n'
import { COURSE_EDITOR } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import CourseSpaceTab from './course/CourseSpaceTab.vue'
import { picker } from './pickerTest'

vi.mock('@/api/providers', () => ({ providerApi: { membership: vi.fn() } }))
vi.mock('@/api/courseSpace', () => ({
  spaceStaffApi: {
    announcements: vi.fn(), createAnnouncement: vi.fn(), updateAnnouncement: vi.fn(), deleteAnnouncement: vi.fn(),
    events: vi.fn(), createEvent: vi.fn(), updateEvent: vi.fn(), deleteEvent: vi.fn(),
  },
}))

setLang('tr')

HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const BASE = '/panel/courses/c1/space'
const page = { template: '<div />' }
const paged = <T>(items: T[], totalPages = 1, p = 0) => ({ items, page: p, size: 20, totalElements: items.length, totalPages })

const ann = (over: Record<string, unknown> = {}) => ({
  id: 'a1', courseId: 'c1', title: 'Cumartesi dersi', body: 'Satır bir\nSatır iki', pinned: false,
  createdAt: '2026-12-08T09:00:00Z', updatedAt: '2026-12-08T09:00:00Z', readCount: 3, audienceCount: 12, ...over,
})
const ev = (over: Record<string, unknown> = {}) => ({
  id: 'e1', courseId: 'c1', courseName: 'Voleybol', title: 'Gösteri maçı', startsAt: '2026-12-20T15:30:00Z', endsAt: '2026-12-20T17:00:00Z',
  place: 'Spor salonu', description: 'Aileler gelebilir', linkUrl: 'https://example.com/mac', createdAt: '2026-12-08T09:00:00Z',
  updatedAt: '2026-12-08T09:00:00Z', readCount: 0, audienceCount: 0, ...over,
})

function plan(included: boolean) {
  vi.mocked(providerApi.membership).mockResolvedValue({ enforce: true, entitlements: [{ key: 'COURSE_SPACE_EVENTS', enabled: included, limit: null, used: null }] } as never)
}

async function mountTab(path = BASE, status = 'PUBLISHED') {
  const editor = { course: ref({ id: 'c1', name: 'Voleybol', status }) }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: BASE, component: page }] })
  await router.push(path)
  await router.isReady()
  const w = mount(CourseSpaceTab, { global: { plugins: [router], provide: { [COURSE_EDITOR as symbol]: editor } }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  currentProvider.state.providers = [{ id: 'p1', name: 'Demo', myRole: 'OWNER' }]
  currentProvider.state.selectedId = 'p1'
  plan(true)
  vi.mocked(spaceStaffApi.announcements).mockResolvedValue(paged([ann({ id: 'a0', title: 'Önemli', pinned: true }), ann(), ann({ id: 'a2', title: 'Boş', readCount: 0, audienceCount: 0 })]) as never)
  vi.mocked(spaceStaffApi.events).mockResolvedValue(paged([ev()]) as never)
})

describe('the Kurs alanı tab: announcements', () => {
  it('lists announcements as the API ordered them, with the pinned pill, the day and the read counts', async () => {
    const { w } = await mountTab()
    expect(spaceStaffApi.announcements).toHaveBeenCalledWith('p1', 'c1', { page: 0, size: 20 })
    const first = w.find('[data-test=announcement-a0]')
    expect(first.text()).toContain('Önemli')
    expect(first.find('[data-test=pinned]').text()).toBe('Sabitlendi')
    const second = w.find('[data-test=announcement-a1]')
    expect(second.find('[data-test=pinned]').exists()).toBe(false)
    expect(second.text()).toContain('8 Aralık 2026')
    expect(second.find('[data-test=read-count]').text()).toBe('3 / 12 kişi okudu')
    expect(w.find('[data-test=announcement-a2] [data-test=read-count]').text()).toBe('Henüz üye yok')
    expect(w.find('[data-test=announcement-a1] .text').text()).toContain('Satır bir')
  })

  it('has the title alone, then a row with the filter first and the add button last, above one card; there is only one segmented control', async () => {
    const { w } = await mountTab()
    const parts = () => [...w.get('.tools').element.children].filter((e) => e.tagName !== 'LABEL').map((e) => e.getAttribute('data-test'))
    expect(w.get('h3.title').text()).toBe('Duyurular')
    expect(w.get('h3.title').element.nextElementSibling).toBe(w.get('.tools').element)
    expect(parts()).toEqual(['seen-filter', 'new-announcement'])
    expect(w.get('[data-test=new-announcement]').text()).toBe('Duyuru ekle')
    expect(w.get('[data-test=space-card]').find('[data-test=empty], [data-test=announcement-a1]').exists()).toBe(true)
    await w.get('[data-test=view-events]').trigger('click')
    await flushPromises()
    const card = w.get('[data-test=space-card]')
    expect(w.get('h3.title').text()).toBe('Etkinlikler')
    expect(parts()).toEqual(['when-filter', 'new-event'])
    const when = w.get('.tools').get('select[data-test=when-filter]')
    expect((when.element as HTMLSelectElement).value).toBe('all')
    expect(when.findAll('option').map((o) => o.text())).toEqual(['Tümü', 'Yaklaşan', 'Geçmiş'])
    expect(card.find('[data-test=when-filter]').exists()).toBe(false)
    expect(w.findAll('.seg')).toHaveLength(1)
    expect(card.find('[data-test=new-event]').exists()).toBe(false)
  })

  it('filters by who has seen it: reads every page, leaves out the ones without a member, keeps the choice in the address', async () => {
    const { w, router } = await mountTab()
    const filter = w.get('select[data-test=seen-filter]')
    expect(filter.findAll('option').map((o) => o.text())).toEqual(['Tümü', 'Herkes gördü', 'Görmeyen var'])
    vi.mocked(spaceStaffApi.announcements).mockImplementation((async (_p: string, _c: string, q: { page: number }) =>
      q.page === 0 ? paged([ann(), ann({ id: 'a2', readCount: 0, audienceCount: 0 })], 2, 0) : paged([ann({ id: 'a3', readCount: 12 })], 2, 1)) as never)
    const ids = () => w.findAll('.items > li').map((li) => li.attributes('data-test'))
    await filter.setValue('everyone')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ seen: '1' })
    expect(spaceStaffApi.announcements).toHaveBeenCalledWith('p1', 'c1', { page: 0, size: 100 })
    expect(spaceStaffApi.announcements).toHaveBeenLastCalledWith('p1', 'c1', { page: 1, size: 100 })
    expect(ids()).toEqual(['announcement-a3'])
    await w.get('[data-test=seen-filter]').setValue('missing')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ seen: '0' })
    expect(ids()).toEqual(['announcement-a1'])
    await w.get('[data-test=seen-filter]').setValue('all')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    expect(spaceStaffApi.announcements).toHaveBeenLastCalledWith('p1', 'c1', { page: 0, size: 20 })
  })

  it('pages the filtered announcements in the browser', async () => {
    vi.mocked(spaceStaffApi.announcements).mockResolvedValue(paged(Array.from({ length: 25 }, (_, i) => ann({ id: `n${i}` }))) as never)
    const { w } = await mountTab(`${BASE}?seen=0`)
    expect(w.findAll('.items > li')).toHaveLength(20)
    await w.get('[data-test=more]').trigger('click')
    await flushPromises()
    expect(w.findAll('.items > li')).toHaveLength(25)
    expect(w.find('[data-test=more]').exists()).toBe(false)
    expect(spaceStaffApi.announcements).toHaveBeenCalledTimes(1)
  })

  it('keeps the filter with a short text when nothing matches, and has none without any announcement', async () => {
    const { w } = await mountTab(`${BASE}?seen=1`)
    expect(w.get('[data-test=empty-filter]').text()).toBe('Bu filtreye uyan duyuru yok.')
    expect(w.find('[data-test=seen-filter]').exists()).toBe(true)
    w.unmount()
    vi.mocked(spaceStaffApi.announcements).mockResolvedValue(paged([]) as never)
    for (const path of [BASE, `${BASE}?seen=1`]) {
      const { w: none } = await mountTab(path)
      expect(none.find('[data-test=seen-filter]').exists()).toBe(false)
      expect(none.find('[data-test=empty]').exists()).toBe(true)
      expect(none.find('[data-test=new-announcement]').exists()).toBe(true)
      none.unmount()
    }
  })

  it('sends title, body and pinned when a new announcement is written', async () => {
    vi.mocked(spaceStaffApi.createAnnouncement).mockResolvedValue(ann() as never)
    const { w } = await mountTab()
    await w.find('[data-test=new-announcement]').trigger('click')
    await w.find('[data-test=a-title]').setValue('  Yeni duyuru ')
    await w.find('[data-test=a-body]').setValue('Metin\nikinci satır')
    await w.find('[data-test=a-pinned]').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(spaceStaffApi.createAnnouncement).toHaveBeenCalledWith('p1', 'c1', { title: 'Yeni duyuru', body: 'Metin\nikinci satır', pinned: true })
    expect(w.text()).toContain('Duyuru yayınlandı.')
  })

  it('does not call the API with an empty title or text', async () => {
    const { w } = await mountTab()
    await w.find('[data-test=new-announcement]').trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(spaceStaffApi.createAnnouncement).not.toHaveBeenCalled()
    expect(w.text()).toContain('Başlığı yazın.')
  })

  it('opens the form filled in, in place, and saves with update', async () => {
    vi.mocked(spaceStaffApi.updateAnnouncement).mockResolvedValue(ann() as never)
    const { w } = await mountTab()
    await w.find('[data-test=announcement-a1] [data-test=edit]').trigger('click')
    expect((w.find('[data-test=announcement-a1] [data-test=a-title]').element as HTMLInputElement).value).toBe('Cumartesi dersi')
    await w.find('[data-test=a-title]').setValue('Değişti')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(spaceStaffApi.updateAnnouncement).toHaveBeenCalledWith('p1', 'c1', 'a1', { title: 'Değişti', body: 'Satır bir\nSatır iki', pinned: false })
  })

  it('asks before it deletes, and deletes only after the answer', async () => {
    vi.mocked(spaceStaffApi.deleteAnnouncement).mockResolvedValue(undefined as never)
    const { w } = await mountTab()
    await w.find('[data-test=announcement-a1] [data-test=delete]').trigger('click')
    expect(spaceStaffApi.deleteAnnouncement).not.toHaveBeenCalled()
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(true)
    await w.find('dialog .btn.danger').trigger('click')
    await flushPromises()
    expect(spaceStaffApi.deleteAnnouncement).toHaveBeenCalledWith('p1', 'c1', 'a1')
  })

  it('says 429 in words and loads the next page on "Daha fazla göster"', async () => {
    vi.mocked(spaceStaffApi.announcements).mockResolvedValueOnce(paged([ann()], 2, 0) as never).mockResolvedValueOnce(paged([ann({ id: 'a9', title: 'Eski' })], 2, 1) as never)
    vi.mocked(spaceStaffApi.createAnnouncement).mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS', 'x'))
    const { w } = await mountTab()
    await w.find('[data-test=more]').trigger('click')
    await flushPromises()
    expect(spaceStaffApi.announcements).toHaveBeenLastCalledWith('p1', 'c1', { page: 1, size: 20 })
    expect(w.text()).toContain('Eski')
    expect(w.find('[data-test=more]').exists()).toBe(false)
    await w.find('[data-test=new-announcement]').trigger('click')
    await w.find('[data-test=a-title]').setValue('a')
    await w.find('[data-test=a-body]').setValue('b')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[data-test=form-error]').text()).toContain('60 duyuru ve etkinlik')
  })
})

describe('the Kurs alanı tab: events', () => {
  const EVENTS = `${BASE}?view=events`

  it('lists upcoming events in Turkish time with place, description, a safe link and counts', async () => {
    const { w } = await mountTab(EVENTS)
    // Tümü: every upcoming one, then the past ones a page at a time
    expect(spaceStaffApi.events).toHaveBeenCalledWith('p1', 'c1', false, { page: 0, size: 100 })
    expect(spaceStaffApi.events).toHaveBeenCalledWith('p1', 'c1', true, { page: 0, size: 20 })
    const item = w.find('[data-test=event-e1]')
    expect(item.find('[data-test=when]').text()).toBe('20 Aralık 2026 18:30 – 20:00')
    expect(item.text()).toContain('Spor salonu')
    const link = item.find('[data-test=link]')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')
    expect(item.find('[data-test=read-count]').text()).toBe('Henüz üye yok')
  })

  it('shows no link for an address that is not http or https', async () => {
    vi.mocked(spaceStaffApi.events).mockResolvedValue(paged([ev({ linkUrl: 'javascript:alert(1)' })]) as never)
    const { w } = await mountTab(EVENTS)
    expect(w.find('[data-test=link]').exists()).toBe(false)
  })

  it('asks for the past ones with past=true and keeps it in the address', async () => {
    const { w, router } = await mountTab(EVENTS)
    await w.find('[data-test=when-filter]').setValue('past')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ view: 'events', past: '1' })
    expect(spaceStaffApi.events).toHaveBeenLastCalledWith('p1', 'c1', true, { page: 0, size: 20 })
  })

  it('refuses an end before the start without calling the API', async () => {
    const { w } = await mountTab(EVENTS)
    await w.find('[data-test=new-event]').trigger('click')
    await w.find('[data-test=e-title]').setValue('Gösteri')
    picker(w, '[data-test=e-start-date]').set('2026-12-20')
    picker(w, '[data-test=e-start-time]').set('18:00')
    picker(w, '[data-test=e-end-date]').set('2026-12-20')
    picker(w, '[data-test=e-end-time]').set('17:00')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(spaceStaffApi.createEvent).not.toHaveBeenCalled()
    expect(w.text()).toContain('Bitiş, başlangıçtan önce olamaz.')
  })

  it('sends the Istanbul time as an instant', async () => {
    vi.mocked(spaceStaffApi.createEvent).mockResolvedValue(ev() as never)
    const { w } = await mountTab(EVENTS)
    await w.find('[data-test=new-event]').trigger('click')
    await w.find('[data-test=e-title]').setValue('Gösteri')
    picker(w, '[data-test=e-start-date]').set('2026-12-20')
    picker(w, '[data-test=e-start-time]').set('18:00')
    await w.find('[data-test=e-link]').setValue('https://example.com/a')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(spaceStaffApi.createEvent).toHaveBeenCalledWith('p1', 'c1', {
      title: 'Gösteri', startsAt: '2026-12-20T15:00:00Z', endsAt: null, place: null, description: null, linkUrl: 'https://example.com/a',
    })
  })

  it('hides event writes without the plan feature, and says why; announcements stay writable', async () => {
    plan(false)
    const { w } = await mountTab(EVENTS)
    expect(w.find('[data-test=new-event]').exists()).toBe(false)
    expect(w.find('[data-test=event-e1] [data-test=edit]').exists()).toBe(false)
    expect(w.find('[data-test=event-e1] [data-test=delete]').exists()).toBe(false)
    expect(w.find('[data-test=plan-note]').exists()).toBe(true)
    await w.find('[data-test=view-announcements]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test=new-announcement]').exists()).toBe(true)
  })
})

describe('the Kurs alanı tab: archived course', () => {
  it('is read only: a note and no write buttons in either view', async () => {
    const { w } = await mountTab(BASE, 'ARCHIVED')
    expect(w.find('[data-test=archived-note]').exists()).toBe(true)
    expect(w.find('[data-test=new-announcement]').exists()).toBe(false)
    expect(w.find('[data-test=edit]').exists()).toBe(false)
    expect(w.find('[data-test=delete]').exists()).toBe(false)
    await w.find('[data-test=view-events]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test=new-event]').exists()).toBe(false)
    expect(w.find('[data-test=edit]').exists()).toBe(false)
  })
})
