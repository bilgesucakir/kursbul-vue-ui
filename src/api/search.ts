/**
 * Public endpoints (API doc 18): course search, the map, the course page, the provider page and the two funnel beacons.
 * They need no token and ignore one, so every call is made without it (`auth: false`): a stale token is never a problem here.
 * Ids come from the caller and are encoded into the path.
 */
import { api } from './client'
import type { ContactTapKind, CourseClusterResult, CourseMapResult, Paged, CourseCard, PublicCourse, PublicProvider } from './types'
import { searchParams } from '@/search/filters'
import type { SearchFilters } from '@/search/filters'
import { clusterParams, mapParams } from '@/search/mapArea'
import type { Bounds } from '@/search/mapArea'

const enc = encodeURIComponent

export const searchApi = {
  /** `page` is 1-based, as the address shows it; the API counts from 0. */
  courses: (filters: SearchFilters, page: number, size?: number) =>
    api<Paged<CourseCard>>(`/api/v1/courses/search?${searchParams(filters, page, size).toString()}`, { auth: false }),
  /** The same filters (without place and sort) and the visible area. */
  map: (filters: SearchFilters, bounds: Bounds) =>
    api<CourseMapResult>(`/api/v1/courses/map?${mapParams(filters, bounds).toString()}`, { auth: false }),
  /** Count bubbles for a wide view (any size of area; none means everywhere): counts and places only, no course names. Same rate-limit bucket as the map. */
  clusters: (filters: SearchFilters, bounds: Bounds | null, zoom: number) =>
    api<CourseClusterResult>(`/api/v1/courses/map/clusters?${clusterParams(filters, bounds, zoom).toString()}`, { auth: false }),
  /** 404 COURSE_NOT_FOUND for anything that is not public. */
  course: (courseId: string) => api<PublicCourse>(`/api/v1/courses/${enc(courseId)}/public`, { auth: false }),
  /** 404 PROVIDER_NOT_FOUND for a provider that is not public. */
  provider: (providerId: string) => api<PublicProvider>(`/api/v1/providers/${enc(providerId)}/public`, { auth: false }),
  /** Counts one tap on "Başvur" (anonymous, 204, no body). The caller does not wait for it and ignores a failure. */
  applyStart: (courseId: string) => api(`/api/v1/courses/${enc(courseId)}/events/apply-start`, { method: 'POST', auth: false }),
  /** Counts one tap on a contact detail (anonymous, 204). The kind is checked by the API and not stored. */
  contactTap: (courseId: string, kind: ContactTapKind) =>
    api(`/api/v1/courses/${enc(courseId)}/events/contact-tap`, { method: 'POST', body: { kind }, auth: false }),
}
