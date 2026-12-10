import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import { providerApi } from '@/api/providers'
import { ApiError } from '@/api/client'
import { session } from '@/auth/session'
import AdminTransitStops from '@/components/admin/records/AdminTransitStops.vue'
import LocationEditForm from '@/components/admin/records/LocationEditForm.vue'
import ProviderEditForm from '@/components/admin/records/ProviderEditForm.vue'
import { setLang, t } from '@/i18n'
import AdminProviderView from './AdminProviderView.vue'

// Never a real server.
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
window.scrollTo = () => {}

const stub = { template: '<div />' }
const paged = (items: unknown[]) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1 })
const api = adminApi as unknown as Record<string, ReturnType<typeof vi.fn>>
const prov = providerApi as unknown as Record<string, ReturnType<typeof vi.fn>>

beforeEach(() => {
  vi.clearAllMocks()
  for (const k of Object.keys(api)) api[k]!.mockReset()
  for (const k of Object.keys(prov)) prov[k]!.mockReset()
  session.clear()
  session.state.accountId = 'admin1'
})

const provider = (over = {}) => ({
  id: 'p1', version: 4, active: true, monthlySummaryEmail: true, providerType: 'CLUB', name: 'Demo Kulüp', description: null, phone: '+905320000001', email: null,
  website: null, socialLinks: {}, workingHours: null, workingHoursText: null, ageMin: null, ageMax: null, activitiesText: null, activeAthleteCount: null,
  worksWithDisabilities: null, disabilityApproach: null, disabilityTypes: [], disabilityOtherText: null, staffExperienceText: null, disabilityNotes: null,
  keyPeople: [], planCode: 'STARTER', logo: null, cover: null, myRole: null, completeness: { complete: true, missing: [] }, createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z', ...over,
})
const location = (over = {}) => ({
  id: 'l1', version: 2, label: 'Ana salon', addressLine: 'Cadde 1', showExactAddress: false, districtId: 5, districtName: 'Kadıköy', cityId: 34, cityName: 'İstanbul',
  neighborhoodId: 50, neighborhoodName: 'Moda', latitude: null, longitude: null, hasCoordinates: false, primary: true, accessibility: { STEP_FREE_ACCESS: true, LIFT_OR_SINGLE_FLOOR: true, ACCESSIBLE_TOILET: false, ACCESSIBLE_CHANGING_ROOM: false, ACCESSIBLE_PARKING: true }, otherAccessibilityText: null,
  transitStops: [{ id: 's1', stopName: 'Moda İskelesi', mode: 'FERRY', lineRefs: [], distanceM: 200, wheelchair: 'YES', source: 'OSM', confirmedByProvider: true }],
  photos: [], createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z', ...over,
})

async function submitWithNote(w: ReturnType<typeof mount>, note = 'düzeltildi') {
  await w.find('textarea[data-test=note]').setValue(note)
  await w.find('form').trigger('submit')
  await flushPromises()
}

describe('Provider edit: key people and disability answers', () => {
  it('adds a key person for a club and sends only keyPeople as the change', async () => {
    api.editProvider!.mockResolvedValue(provider())
    const w = mount(ProviderEditForm, { props: { provider: provider() as never } })
    await w.find('[data-test=kp-add]').trigger('click')
    await w.find('[data-test=kp-name]').setValue('Ayşe Yılmaz')
    await submitWithNote(w)
    expect(api.editProvider).toHaveBeenCalledWith('p1', {
      note: 'düzeltildi', version: 4, changes: { keyPeople: [{ name: 'Ayşe Yılmaz', title: null, phone: null, email: null }] },
    })
  })

  it('needs a name for a key person and shows no key people for an INDIVIDUAL', async () => {
    const w = mount(ProviderEditForm, { props: { provider: provider() as never } })
    await w.find('[data-test=kp-add]').trigger('click')
    await submitWithNote(w)
    expect(api.editProvider).not.toHaveBeenCalled()
    const solo = mount(ProviderEditForm, { props: { provider: provider({ providerType: 'INDIVIDUAL' }) as never } })
    expect(solo.find('[data-test=kp-add]').exists()).toBe(false)
  })

  it('edits the structured disability answers: yes, approach, types and the other text', async () => {
    api.editProvider!.mockResolvedValue(provider())
    const w = mount(ProviderEditForm, { props: { provider: provider() as never } })
    expect(w.find('[data-test=edit-approach]').exists()).toBe(false)
    await w.find('[data-test=edit-works]').setValue('yes')
    await w.find('[data-test=edit-approach]').setValue('INCLUSIVE')
    await w.find('[data-test=type-PHYSICAL]').setValue(true)
    await w.find('[data-test=type-OTHER]').setValue(true)
    await w.find('[data-test=edit-other]').setValue('Disleksi')
    await submitWithNote(w)
    expect(api.editProvider).toHaveBeenCalledWith('p1', {
      note: 'düzeltildi',
      version: 4,
      changes: { worksWithDisabilities: true, disabilityApproach: 'INCLUSIVE', disabilityTypes: ['PHYSICAL', 'OTHER'], disabilityOtherText: 'Disleksi' },
    })
  })

  it('refuses "yes" without an approach and types', async () => {
    const w = mount(ProviderEditForm, { props: { provider: provider() as never } })
    await w.find('[data-test=edit-works]').setValue('yes')
    await submitWithNote(w)
    expect(api.editProvider).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.validation.disabilityApproachRequired)
  })
})

describe('Location edit: map pin', () => {
  it('sets the pin: latitude and longitude go together as the only changes', async () => {
    api.editLocation!.mockResolvedValue(location())
    const w = mount(LocationEditForm, { props: { providerId: 'p1', location: location() as never } })
    await flushPromises()
    // Without a basemap file the picker is text only; the pin comes from the map, so set it as the map would (v-model of the picker).
    ;(w.vm as unknown as { pin: { lat: number; lng: number } }).pin = { lat: 41.01, lng: 28.97 }
    await vi.waitFor(() => expect(w.find('[data-test=coords]').text()).toContain('41.01'))
    await submitWithNote(w)
    expect(api.editLocation).toHaveBeenCalledWith('p1', 'l1', { note: 'düzeltildi', version: 2, changes: { latitude: 41.01, longitude: 28.97 } })
  })

  it('clears an existing pin: both become null and "show exact address" goes off', async () => {
    api.editLocation!.mockResolvedValue(location())
    const pinned = location({ latitude: 41, longitude: 29, hasCoordinates: true, showExactAddress: true })
    const w = mount(LocationEditForm, { props: { providerId: 'p1', location: pinned as never } })
    await vi.waitFor(() => expect(w.findAll('button').some((b) => b.text() === t.provider.locations.removePin)).toBe(true))
    await w.findAll('button').find((b) => b.text() === t.provider.locations.removePin)!.trigger('click')
    await submitWithNote(w)
    expect(api.editLocation).toHaveBeenCalledWith('p1', 'l1', {
      note: 'düzeltildi', version: 2, changes: { latitude: null, longitude: null, showExactAddress: false },
    })
  })
})

describe('Transit stops (admin)', () => {
  it('needs a note, then sends the whole list with the stop removed and one typed in', async () => {
    api.replaceTransitStops!.mockResolvedValue([])
    const w = mount(AdminTransitStops, { props: { providerId: 'p1', location: location() as never } })
    expect(w.findAll('[data-test=transit-row]')).toHaveLength(1)
    await w.find('[data-test=stop-name]').setValue('Kadıköy Metro')
    await w.find('[data-test=stop-mode]').setValue('METRO')
    await w.find('[data-test=stop-lines]').setValue('M4, M5')
    await w.find('[data-test=stop-distance]').setValue('350')
    await w.find('[data-test=stop-add]').trigger('click')
    await w.findAll('[data-test=transit-remove]')[0]!.trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(api.replaceTransitStops).not.toHaveBeenCalled()
    expect(w.find('[data-test=note-error]').exists()).toBe(true)
    await submitWithNote(w, 'durak düzeltildi')
    expect(api.replaceTransitStops).toHaveBeenCalledWith('p1', 'l1', {
      note: 'durak düzeltildi',
      stops: [{ stopName: 'Kadıköy Metro', mode: 'METRO', lineRefs: ['M4', 'M5'], distanceM: 350, wheelchair: 'UNKNOWN', source: 'MANUAL' }],
    })
    expect(w.emitted('saved')).toBeTruthy()
  })

  it('refuses a stop without a name and says an API error in words', async () => {
    api.replaceTransitStops!.mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'x'))
    const w = mount(AdminTransitStops, { props: { providerId: 'p1', location: location() as never } })
    await w.find('[data-test=stop-add]').trigger('click')
    expect(w.text()).toContain(t.adminRecords.provider.transit.nameRequired)
    await submitWithNote(w)
    expect(w.emitted('saved')).toBeFalsy()
    expect(w.find('.alert.error').exists()).toBe(true)
  })
})

describe('Kurum page: pictures', () => {
  it('shows the pictures with a link to Görseller for this kurum and says the kurum uploads them', async () => {
    api.provider!.mockResolvedValue({
      id: 'p1', name: 'Demo Kulüp', providerType: 'CLUB', active: true, publiclyVisible: true, planCode: 'STARTER', members: [],
      membership: { state: 'ACTIVE', planCode: 'STARTER', freePeriodEndsAt: null, expiresAt: null, source: null, autoRenew: null },
      createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z',
    })
    prov.get!.mockResolvedValue(provider())
    prov.locations!.mockResolvedValue([location()])
    prov.serviceAreas!.mockResolvedValue([])
    api.courses!.mockResolvedValue(paged([]))
    api.images!.mockResolvedValue(
      paged([{ id: 'i1', kind: 'PROVIDER_LOGO', providerId: 'p1', providerName: 'Demo Kulüp', courseId: null, locationId: null, image: { urls: { small: 'https://img.test/a.webp' } }, publiclyVisible: true, createdAt: '2026-12-01T10:00:00Z' }]),
    )
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/admin/providers/:id', component: AdminProviderView },
        { path: '/admin/providers', component: stub },
        { path: '/admin/images', component: stub },
        { path: '/admin/courses', component: stub },
        { path: '/admin/activity', component: stub },
        { path: '/admin/accounts/:id', component: stub },
        { path: '/admin/courses/:id', component: stub },
      ],
    })
    await router.push('/admin/providers/p1')
    await router.isReady()
    const w = mount(AdminProviderView, { global: { plugins: [router] } })
    await flushPromises()
    expect(api.images).toHaveBeenCalledWith({ providerId: 'p1' }, 1, 24)
    const box = w.find('[data-test=pictures]')
    expect(box.text()).toContain(t.adminRecords.provider.picturesHint)
    expect(box.find('img').attributes('src')).toBe('https://img.test/a.webp')
    expect(w.find('[data-test=link-images]').attributes('href')).toBe('/admin/images?providerId=p1')
    expect(w.find('[data-test=edit-stops]').exists()).toBe(true)
  })
})
