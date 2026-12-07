import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from './client'
import { providerApi } from './providers'
import { clearReferenceCache, referenceApi } from './reference'

// Never a real server: only the wrapper's own functions are replaced.
vi.mock('./client', async (original) => ({ ...(await original<typeof import('./client')>()), api: vi.fn() }))

const mockApi = vi.mocked(api)
const P = 'prov-1'

beforeEach(() => {
  mockApi.mockReset()
  mockApi.mockResolvedValue(undefined as never)
  clearReferenceCache()
})

describe('provider endpoints (docs 15, 25, 27)', () => {
  it('reads the kurum of an account without a /me address', async () => {
    await providerApi.forAccount('acc-1')
    expect(mockApi).toHaveBeenCalledWith('/api/v1/accounts/acc-1/provider')
  })

  it('creates and updates with the body as given (update is a full replace with the version)', async () => {
    await providerApi.create({ providerType: 'CLUB', name: 'Demo', email: 'a@b.co' })
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/providers', { method: 'POST', body: { providerType: 'CLUB', name: 'Demo', email: 'a@b.co' } })
    await providerApi.update(P, { version: 3, providerType: 'CLUB', name: 'Demo' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}`, { method: 'PUT', body: { version: 3, providerType: 'CLUB', name: 'Demo' } })
  })

  it('accepts an invitation with the code in the body, never in the address', async () => {
    await providerApi.acceptInvitation('secret-code')
    const [path, opts] = mockApi.mock.calls.at(-1)!
    expect(path).toBe('/api/v1/provider-invitations/accept')
    expect(path).not.toContain('secret-code')
    expect(opts).toEqual({ method: 'POST', body: { token: 'secret-code' } })
  })

  it('deletes the kurum with re-authentication in the body, and asks for the emailed code', async () => {
    await providerApi.sendDeletionCode(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/deletion-code`, { method: 'POST' })
    await providerApi.remove(P, { password: 'pw' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}`, { method: 'DELETE', body: { password: 'pw' } })
    await providerApi.remove(P, { code: '123456' })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}`, { method: 'DELETE', body: { code: '123456' } })
  })

  it('uploads the logo and the cover as multipart with one part named file', async () => {
    const file = new File(['x'], 'logo.png', { type: 'image/png' })
    await providerApi.uploadLogo(P, file)
    const [path, opts] = mockApi.mock.calls.at(-1)!
    expect(path).toBe(`/api/v1/providers/${P}/logo`)
    expect(opts?.method).toBe('PUT')
    expect(opts?.body).toBeInstanceOf(FormData)
    expect((opts?.body as FormData).get('file')).toBeInstanceOf(File)
    await providerApi.uploadCover(P, file)
    expect(mockApi.mock.calls.at(-1)![0]).toBe(`/api/v1/providers/${P}/cover`)
    await providerApi.deleteLogo(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/logo`, { method: 'DELETE' })
    await providerApi.deleteCover(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/cover`, { method: 'DELETE' })
  })

  it('replaces the service areas as a whole list of district ids', async () => {
    await providerApi.serviceAreas(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/service-areas`)
    await providerApi.setServiceAreas(P, [1, 2])
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/service-areas`, { method: 'PUT', body: { districtIds: [1, 2] } })
  })

  it('team: members, role change, removal, invitations', async () => {
    await providerApi.members(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/members`)
    await providerApi.changeRole(P, 'acc-2', 'OWNER')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/members/acc-2`, { method: 'PUT', body: { role: 'OWNER' } })
    await providerApi.removeMember(P, 'acc-2')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/members/acc-2`, { method: 'DELETE' })
    await providerApi.invite(P, 'x@y.co', 'STAFF')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/invitations`, { method: 'POST', body: { email: 'x@y.co', role: 'STAFF' } })
    await providerApi.invitations(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/invitations`)
    await providerApi.revokeInvitation(P, 'inv-1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/invitations/inv-1`, { method: 'DELETE' })
  })

  it('membership is a read', async () => {
    await providerApi.membership(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/membership`)
  })

  it('locations: list, create, update, delete, geocode (suggestion only)', async () => {
    const body = { districtId: 1, neighborhoodId: 2, showExactAddress: false, primary: false, accessibility: {} as never }
    await providerApi.locations(P)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations`)
    await providerApi.createLocation(P, body)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations`, { method: 'POST', body })
    await providerApi.updateLocation(P, 'loc-1', { ...body, version: 4 })
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations/loc-1`, { method: 'PUT', body: { ...body, version: 4 } })
    await providerApi.deleteLocation(P, 'loc-1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations/loc-1`, { method: 'DELETE' })
    await providerApi.geocode(P, '5 Test Sokak', 77)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations/geocode`, { method: 'POST', body: { addressLine: '5 Test Sokak', neighborhoodId: 77 } })
  })

  it('transit stops: suggestions are a GET, only chosen stops are added (with their source)', async () => {
    await providerApi.transitSuggestions(P, 'loc-1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations/loc-1/transit-stops/suggestions`)
    const stop = { stopName: 'Kozyatağı', mode: 'METRO' as const, lineRefs: ['M4'], distanceM: 350, wheelchair: 'YES' as const, source: 'OSM' as const }
    await providerApi.addTransitStop(P, 'loc-1', stop)
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations/loc-1/transit-stops`, { method: 'POST', body: stop })
    await providerApi.deleteTransitStop(P, 'loc-1', 'stop-1')
    expect(mockApi).toHaveBeenLastCalledWith(`/api/v1/providers/${P}/locations/loc-1/transit-stops/stop-1`, { method: 'DELETE' })
  })

  it('never builds a /me address', async () => {
    await providerApi.forAccount('a')
    await providerApi.get(P)
    await providerApi.members(P)
    await providerApi.membership(P)
    for (const [path] of mockApi.mock.calls) expect(path).not.toMatch(/\/me(\/|$)/)
  })

  it('does not put ids of one kurum into the address of another (ids are encoded)', async () => {
    await providerApi.get('a/../b')
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/providers/a%2F..%2Fb')
  })
})

describe('reference lists (doc 14)', () => {
  it('are public (no token) and read once', async () => {
    mockApi.mockResolvedValue([{ id: 34, slug: 'istanbul', name: 'İstanbul', plateCode: 34 }] as never)
    await referenceApi.cities()
    await referenceApi.cities()
    expect(mockApi).toHaveBeenCalledTimes(1)
    expect(mockApi).toHaveBeenCalledWith('/api/v1/reference/cities', { auth: false })
    await referenceApi.districts(34)
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/reference/cities/34/districts', { auth: false })
    await referenceApi.neighborhoods(5)
    expect(mockApi).toHaveBeenLastCalledWith('/api/v1/reference/districts/5/neighborhoods', { auth: false })
  })

  it('a failed read is not kept', async () => {
    mockApi.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce([] as never)
    await expect(referenceApi.cities()).rejects.toThrow()
    await expect(referenceApi.cities()).resolves.toEqual([])
  })
})
