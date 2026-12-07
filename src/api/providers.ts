/**
 * Provider endpoints (API docs 15, 25, 27). Ids always come from the caller, in the path; never a `/me` address.
 * Roles are checked by the API (403 FORBIDDEN / OWNER_ONLY); the UI only hides what would fail.
 */
import { api } from './client'
import type {
  DeleteProviderRequest,
  GeocodeResult,
  ImageResponse,
  Invitation,
  LocationRequest,
  Member,
  Membership,
  Provider,
  ProviderLocation,
  ProviderRequest,
  ProviderRole,
  ProviderSummary,
  ServiceArea,
  TransitStop,
  TransitStopRequest,
  TransitSuggestions,
} from './types'

const enc = encodeURIComponent
const base = (providerId: string) => `/api/v1/providers/${enc(providerId)}`

/** The one multipart part the images API reads is named `file`. */
function oneFile(file: File): FormData {
  const form = new FormData()
  form.append('file', file)
  return form
}

export const providerApi = {
  /** The provider this account manages (the full answer, `myRole` included). 404 NO_PROVIDER when there is none. */
  forAccount: (accountId: string) => api<ProviderSummary>(`/api/v1/accounts/${enc(accountId)}/provider`),

  /** 201. The caller becomes OWNER. At least one of phone / email is required (400 CONTACT_REQUIRED). */
  create: (body: ProviderRequest) => api<Provider>('/api/v1/providers', { method: 'POST', body }),
  get: (providerId: string) => api<Provider>(base(providerId)),
  /** A full replace: what is left out is cleared (except `monthlySummaryEmail`). 409 STALE_VERSION on an old `version`. */
  update: (providerId: string, body: ProviderRequest) => api<Provider>(base(providerId), { method: 'PUT', body }),
  /** Accept an invitation: the code from the email. 200 the provider. */
  acceptInvitation: (token: string) =>
    api<Provider>('/api/v1/provider-invitations/accept', { method: 'POST', body: { token } }),

  /** Owner, accounts without a password only (409 PASSWORD_REAUTH_REQUIRED otherwise). 202. */
  sendDeletionCode: (providerId: string) => api(`${base(providerId)}/deletion-code`, { method: 'POST' }),
  /** Owner, with re-authentication. 204. */
  remove: (providerId: string, body: DeleteProviderRequest) => api(base(providerId), { method: 'DELETE', body }),

  // Logo and cover (doc 25): multipart field `file`, replaces the old one. 10 MB, JPEG or PNG.
  uploadLogo: (providerId: string, file: File) => api<ImageResponse>(`${base(providerId)}/logo`, { method: 'PUT', body: oneFile(file) }),
  deleteLogo: (providerId: string) => api(`${base(providerId)}/logo`, { method: 'DELETE' }),
  uploadCover: (providerId: string, file: File) => api<ImageResponse>(`${base(providerId)}/cover`, { method: 'PUT', body: oneFile(file) }),
  deleteCover: (providerId: string) => api(`${base(providerId)}/cover`, { method: 'DELETE' }),

  serviceAreas: (providerId: string) => api<ServiceArea[]>(`${base(providerId)}/service-areas`),
  /** Replaces the whole list (at most 50, an empty list clears it). */
  setServiceAreas: (providerId: string, districtIds: number[]) =>
    api<ServiceArea[]>(`${base(providerId)}/service-areas`, { method: 'PUT', body: { districtIds } }),

  // Team: owner only (403 OWNER_ONLY for staff)
  members: (providerId: string) => api<Member[]>(`${base(providerId)}/members`),
  changeRole: (providerId: string, accountId: string, role: ProviderRole) =>
    api<Member>(`${base(providerId)}/members/${enc(accountId)}`, { method: 'PUT', body: { role } }),
  removeMember: (providerId: string, accountId: string) =>
    api(`${base(providerId)}/members/${enc(accountId)}`, { method: 'DELETE' }),
  invitations: (providerId: string) => api<Invitation[]>(`${base(providerId)}/invitations`),
  /** 201. The code goes to the invitee by email; the answer never has it. */
  invite: (providerId: string, email: string, role: ProviderRole) =>
    api<Invitation>(`${base(providerId)}/invitations`, { method: 'POST', body: { email, role } }),
  revokeInvitation: (providerId: string, invitationId: string) =>
    api(`${base(providerId)}/invitations/${enc(invitationId)}`, { method: 'DELETE' }),

  membership: (providerId: string) => api<Membership>(`${base(providerId)}/membership`),

  // Locations and transit stops
  locations: (providerId: string) => api<ProviderLocation[]>(`${base(providerId)}/locations`),
  createLocation: (providerId: string, body: LocationRequest) =>
    api<ProviderLocation>(`${base(providerId)}/locations`, { method: 'POST', body }),
  updateLocation: (providerId: string, locationId: string, body: LocationRequest) =>
    api<ProviderLocation>(`${base(providerId)}/locations/${enc(locationId)}`, { method: 'PUT', body }),
  /** 409 LOCATION_IN_USE while a course that is not archived uses it. */
  deleteLocation: (providerId: string, locationId: string) =>
    api(`${base(providerId)}/locations/${enc(locationId)}`, { method: 'DELETE' }),
  /** Suggestions only, nothing is saved. 502 GEOCODER_UNAVAILABLE / 503 GEOCODER_BUSY: place the pin by hand. */
  geocode: (providerId: string, addressLine: string, neighborhoodId: number) =>
    api<GeocodeResult>(`${base(providerId)}/locations/geocode`, { method: 'POST', body: { addressLine, neighborhoodId } }),
  /** 409 COORDINATES_REQUIRED for a venue without a pin. Nothing is saved. */
  transitSuggestions: (providerId: string, locationId: string) =>
    api<TransitSuggestions>(`${base(providerId)}/locations/${enc(locationId)}/transit-stops/suggestions`),
  addTransitStop: (providerId: string, locationId: string, body: TransitStopRequest) =>
    api<TransitStop>(`${base(providerId)}/locations/${enc(locationId)}/transit-stops`, { method: 'POST', body }),
  deleteTransitStop: (providerId: string, locationId: string, stopId: string) =>
    api(`${base(providerId)}/locations/${enc(locationId)}/transit-stops/${enc(stopId)}`, { method: 'DELETE' }),
}
