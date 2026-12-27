import { describe, expect, it } from 'vitest'
import type { ApplicationStatus } from '@/api/types'
import {
  APPLICATION_STATUSES,
  canWithdrawHealth,
  defaultSort,
  hasProviderActions,
  isNarrowed,
  myFilterQuery,
  parseMyFilters,
  parseProviderFilters,
  providerActions,
  providerFilterQuery,
  statusKind,
  steps,
  toMyListParams,
  toProviderListParams,
  userActions,
} from './status'

describe('status words', () => {
  it('every status of doc 19 has a StatusText kind, also COURSE_DELETED', () => {
    expect(APPLICATION_STATUSES).toHaveLength(9)
    for (const s of APPLICATION_STATUSES) expect(statusKind(s), s).toBeTruthy()
    expect(statusKind('COURSE_DELETED')).toBe('courseGone')
    expect(statusKind('ACCEPTED')).toBe('accepted')
  })
})

describe('what the applicant may do', () => {
  it('withdraws while waiting, leaves once accepted, nothing else', () => {
    const w = (s: ApplicationStatus) => userActions(s).withdraw
    expect(['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING'].map((s) => w(s as ApplicationStatus))).toEqual([true, true, true])
    expect(['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED'].map((s) => w(s as ApplicationStatus))).toEqual([false, false, false, false, false, false])
    expect(userActions('ACCEPTED').leave).toBe(true)
    expect(userActions('SUBMITTED').leave).toBe(false)
  })

  it('health consent can be withdrawn only while there is a health block', () => {
    expect(canWithdrawHealth({ health: { heightCm: null, weightKg: null, hasSupportNeeds: true, supportNeedsText: null } })).toBe(true)
    expect(canWithdrawHealth({ health: null })).toBe(false)
  })
})

describe('what the kurum may do (doc 19 status machine)', () => {
  it('SUBMITTED: review, tryout only for tryout courses, accept only without tryouts, reject', () => {
    expect(providerActions('SUBMITTED', false)).toEqual({ review: true, tryout: false, accept: true, reject: true, remove: false })
    expect(providerActions('SUBMITTED', true)).toEqual({ review: true, tryout: true, accept: false, reject: true, remove: false })
  })
  it('IN_REVIEW has no review any more', () => {
    expect(providerActions('IN_REVIEW', false)).toEqual({ review: false, tryout: false, accept: true, reject: true, remove: false })
    expect(providerActions('IN_REVIEW', true)).toEqual({ review: false, tryout: true, accept: false, reject: true, remove: false })
  })
  it('TRYOUT_PENDING: accept and reject only', () => {
    expect(providerActions('TRYOUT_PENDING', true)).toEqual({ review: false, tryout: false, accept: true, reject: true, remove: false })
  })
  it('ACCEPTED: remove only; ended statuses: nothing', () => {
    expect(providerActions('ACCEPTED', false)).toEqual({ review: false, tryout: false, accept: false, reject: false, remove: true })
    for (const s of ['REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED'] as const) expect(hasProviderActions(providerActions(s, false)), s).toBe(false)
  })
})

describe('Başvurularım in the address', () => {
  it('reads the status and page and ignores anything else', () => {
    expect(parseMyFilters({})).toEqual({ status: null, page: 1 })
    expect(parseMyFilters({ status: 'ACCEPTED', page: '3' })).toEqual({ status: 'ACCEPTED', page: 3 })
    expect(parseMyFilters({ status: 'DROP TABLE', page: '-2' })).toEqual({ status: null, page: 1 })
  })
  it('writes only what is not the default, and the API page is 0-based', () => {
    expect(myFilterQuery({ status: null, page: 1 })).toEqual({})
    expect(myFilterQuery({ status: 'IN_REVIEW', page: 2 })).toEqual({ status: 'IN_REVIEW', page: '2' })
    expect(myFilterQuery({ status: 'IN_REVIEW', page: 2 }, false)).toEqual({ status: 'IN_REVIEW' })
    expect(toMyListParams({ status: 'IN_REVIEW', page: 2 })).toEqual({ status: 'IN_REVIEW', page: 1, size: 20 })
  })
})

describe('the kurum list in the address', () => {
  it('defaults to all applications, newest first', () => {
    const f = parseProviderFilters({})
    expect(f).toEqual({ course: '', q: '', status: 'ALL', sort: 'NEWEST', page: 1 })
    expect(toProviderListParams(f)).toMatchObject({ courseId: undefined, status: undefined, sort: 'NEWEST', page: 0, size: 20 })
    expect(toProviderListParams(f).unseen).toBeFalsy()
    const n = parseProviderFilters({ status: 'NEW' })
    expect(n.sort).toBe('OLDEST')
    expect(toProviderListParams(n)).toMatchObject({ unseen: true, sort: 'OLDEST' })
    expect(providerFilterQuery(f)).toEqual({})
    expect(isNarrowed(f)).toBe(false)
  })

  it('every other status starts with the newest', () => {
    expect(defaultSort('ALL')).toBe('NEWEST')
    expect(defaultSort('ACCEPTED')).toBe('NEWEST')
    const f = parseProviderFilters({ status: 'ALL' })
    expect(f.sort).toBe('NEWEST')
    expect(toProviderListParams(f)).toMatchObject({ status: undefined, unseen: undefined, sort: 'NEWEST' })
    expect(providerFilterQuery(f)).toEqual({}) // ALL is the default, the address stays clean
  })

  it('round-trips course, name search, status, sort and page through the address', () => {
    const f = parseProviderFilters({ course: 'c1', q: 'ayşe', status: 'IN_REVIEW', sort: 'NAME_ASC', page: '2' })
    expect(f).toEqual({ course: 'c1', q: 'ayşe', status: 'IN_REVIEW', sort: 'NAME_ASC', page: 2 })
    expect(providerFilterQuery(f)).toEqual({ course: 'c1', q: 'ayşe', status: 'IN_REVIEW', sort: 'NAME_ASC', page: '2' })
    expect(parseProviderFilters(providerFilterQuery(f))).toEqual(f)
    expect(toProviderListParams(f)).toEqual({ courseId: 'c1', status: 'IN_REVIEW', unseen: undefined, q: 'ayşe', sort: 'NAME_ASC', page: 1, size: 20 })
    expect(toProviderListParams(f, false).courseId).toBeUndefined()
    expect(isNarrowed(f)).toBe(true)
  })

  it('an unknown sort or status falls back to the defaults, and a sort equal to the default is left out', () => {
    expect(parseProviderFilters({ status: 'x', sort: 'NAME' })).toEqual({ course: '', q: '', status: 'ALL', sort: 'NEWEST', page: 1 })
    expect(providerFilterQuery({ course: '', q: '', status: 'ALL', sort: 'OLDEST', page: 1 })).toEqual({ sort: 'OLDEST' })
    expect(providerFilterQuery({ course: '', q: '', status: 'NEW', sort: 'OLDEST', page: 1 })).toEqual({ status: 'NEW' })
  })
})

describe('the steps of an application (Süreç)', () => {
  const dates = { status: 'REMOVED' as const, submittedAt: '2026-12-01T10:00:00Z', acceptedAt: '2026-12-03T10:00:00Z', finalStatusAt: '2026-12-10T10:00:00Z' }
  it('uses the API history, newest first', () => {
    const history = [
      { status: 'SUBMITTED' as const, at: '2026-12-01T10:00:00Z' },
      { status: 'REMOVED' as const, at: '2026-12-10T10:00:00Z' },
      { status: 'IN_REVIEW' as const, at: '2026-12-02T10:00:00Z' },
    ]
    expect(steps({ ...dates, history }).map((s) => s.status)).toEqual(['REMOVED', 'IN_REVIEW', 'SUBMITTED'])
  })
  it('without a history (an older API) falls back to sent, accepted and the end, newest first', () => {
    expect(steps(dates).map((s) => s.status)).toEqual(['REMOVED', 'ACCEPTED', 'SUBMITTED'])
    expect(steps({ ...dates, status: 'ACCEPTED', finalStatusAt: null, history: [] }).map((s) => s.status)).toEqual(['ACCEPTED', 'SUBMITTED'])
  })
})
