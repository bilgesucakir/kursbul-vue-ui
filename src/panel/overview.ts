/**
 * The lines of Genel bakış (docs/tabs/panel-overview.md): what is waiting, as a fact in words and one link each.
 * Pure functions over what the API returned, so the page only has to show them.
 */
import type { CourseSummary, Membership, ProviderLocation } from '@/api/types'
import { formatDate } from '@/format'
import { t } from '@/i18n'

export interface OverviewLine {
  key: string
  text: string
  action: string
  /** An address inside the panel. */
  to: string
}

/** Up to this many courses or locations get a line each; more are counted in one line. */
export const MAX_SINGLE_LINES = 3
/** The first page of threads read for the unread count (the API has no unread count). */
export const THREAD_PAGE = 100
/** The free period and a running plan are mentioned this long before they end. */
export const MEMBERSHIP_NOTICE_DAYS = 30
const DAY_MS = 86_400_000

export function applicationsLine(unseen: number): OverviewLine[] {
  return unseen > 0 ? [{ key: 'new', text: t.panelHome.newApplications(unseen), action: t.panelHome.toApplications, to: '/panel/applications' }] : []
}

export function tryoutsLine(waiting: number): OverviewLine[] {
  return waiting > 0
    ? [{ key: 'tryouts', text: t.panelHome.tryouts(waiting), action: t.panelHome.toApplications, to: '/panel/applications?status=TRYOUT_PENDING' }]
    : []
}

/** Threads with unread messages among the first page; `more` when the kurum has more threads than the page held. */
export function unreadThreads(items: { unreadCount: number }[], totalElements: number): { count: number; more: boolean } {
  return { count: items.filter((c) => c.unreadCount > 0).length, more: totalElements > items.length }
}

export function messagesLine(items: { unreadCount: number }[], totalElements: number): OverviewLine[] {
  const { count, more } = unreadThreads(items, totalElements)
  if (count === 0) return []
  const shown = more ? `${count}+` : String(count)
  return [{ key: 'unread', text: t.panelHome.unreadThreads(shown), action: t.panelHome.toMessages, to: '/panel/messages' }]
}

const coursePath = (id: string) => `/panel/courses/${encodeURIComponent(id)}`

/** Drafts, then published courses that do not accept applications. */
export function courseLines(courses: CourseSummary[]): OverviewLine[] {
  const drafts = courses.filter((c) => c.status === 'DRAFT')
  const closed = courses.filter((c) => c.status === 'PUBLISHED' && !c.acceptingApplications)
  const lines: OverviewLine[] = []
  if (drafts.length > 0 && drafts.length <= MAX_SINGLE_LINES) {
    for (const c of drafts) lines.push({ key: `draft-${c.id}`, text: t.panelHome.draftOne(c.name), action: t.panelHome.finish, to: coursePath(c.id) })
  } else if (drafts.length > MAX_SINGLE_LINES) {
    lines.push({ key: 'drafts', text: t.panelHome.draftMany(drafts.length), action: t.panelHome.toCourses, to: '/panel/courses' })
  }
  if (closed.length > 0 && closed.length <= MAX_SINGLE_LINES) {
    for (const c of closed) lines.push({ key: `closed-${c.id}`, text: t.panelHome.notAcceptingOne(c.name), action: t.panelHome.open, to: coursePath(c.id) })
  } else if (closed.length > MAX_SINGLE_LINES) {
    lines.push({ key: 'closed', text: t.panelHome.notAcceptingMany(closed.length), action: t.panelHome.toCourses, to: '/panel/courses' })
  }
  return lines
}

const locationName = (l: ProviderLocation): string => l.label || l.addressLine || l.districtName

/** Locations without a pin on the map. */
export function locationLines(locations: ProviderLocation[]): OverviewLine[] {
  const missing = locations.filter((l) => !l.hasCoordinates)
  if (missing.length === 0) return []
  if (missing.length <= MAX_SINGLE_LINES) {
    return missing.map((l) => ({ key: `pin-${l.id}`, text: t.panelHome.noPinOne(locationName(l)), action: t.panelHome.fix, to: '/panel/provider/locations' }))
  }
  return [{ key: 'pins', text: t.panelHome.noPinMany(missing.length), action: t.panelHome.toLocations, to: '/panel/provider/locations' }]
}

/**
 * Only while plans are enforced (`enforce`) and only when something needs an answer: the free period or a plan that
 * ends soon without renewing, a grace period, or no membership. Before launch nothing is said about the plan.
 */
export function membershipLines(m: Membership, now: Date = new Date()): OverviewLine[] {
  if (!m.enforce) return []
  const to = '/panel/provider/membership'
  const action = t.panelHome.toMembership
  const soon = (iso: string | null): boolean => {
    if (!iso) return false
    const ms = new Date(iso).getTime() - now.getTime()
    return Number.isFinite(ms) && ms <= MEMBERSHIP_NOTICE_DAYS * DAY_MS
  }
  if (m.state === 'FREE_PERIOD' && m.freePeriodEndsAt && soon(m.freePeriodEndsAt)) {
    return [{ key: 'membership', text: t.panelHome.freeEnds(formatDate(m.freePeriodEndsAt)), action, to }]
  }
  if (m.state === 'ACTIVE' && m.expiresAt && m.autoRenew !== true && soon(m.expiresAt)) {
    return [{ key: 'membership', text: t.panelHome.endsSoon(formatDate(m.expiresAt)), action, to }]
  }
  if (m.state === 'GRACE') return [{ key: 'membership', text: t.panelHome.grace, action, to }]
  if (m.state === 'NONE') return [{ key: 'membership', text: t.panelHome.noMembership, action, to }]
  return []
}
