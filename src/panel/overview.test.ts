import { describe, expect, it } from 'vitest'
import type { CourseSummary, Membership, ProviderLocation } from '@/api/types'
import { setLang } from '@/i18n'
import { applicationsLine, courseLines, locationLines, membershipLines, messagesLine, tryoutsLine } from './overview'

setLang('tr')

const course = (o: Partial<CourseSummary>): CourseSummary => ({ id: 'c1', name: 'Yüzme', status: 'PUBLISHED', acceptingApplications: true, ...o }) as CourseSummary
const location = (o: Partial<ProviderLocation>): ProviderLocation => ({ id: 'l1', label: 'Moda havuzu', hasCoordinates: false, districtName: 'Kadıköy', addressLine: null, ...o }) as ProviderLocation
const membership = (o: Partial<Membership>): Membership => ({ state: 'ACTIVE', enforce: true, autoRenew: null, expiresAt: null, freeTrial: false, ...o }) as Membership

describe('overview lines', () => {
  it('has no line for zero', () => {
    expect(applicationsLine(0)).toEqual([])
    expect(tryoutsLine(0)).toEqual([])
    expect(messagesLine([{ unreadCount: 0 }], 1)).toEqual([])
  })
  it('names the fact and links to the list', () => {
    expect(applicationsLine(5)[0]).toMatchObject({ text: '5 yeni başvuru', to: '/panel/applications' })
    expect(tryoutsLine(2)[0]!.to).toBe('/panel/applications?status=TRYOUT_PENDING')
  })
  it('counts threads, and says "+" when the page did not hold all of them', () => {
    expect(messagesLine([{ unreadCount: 2 }, { unreadCount: 0 }, { unreadCount: 1 }], 3)[0]!.text).toContain('2 yazışmada')
    expect(messagesLine([{ unreadCount: 1 }], 250)[0]!.text).toContain('1+ yazışmada')
  })
  it('lists drafts and closed courses, one line each up to three, then one count', () => {
    const lines = courseLines([course({ id: 'd', status: 'DRAFT', name: 'Taslak A' }), course({ id: 'p', acceptingApplications: false, name: 'Kız Okulu' }), course({ id: 'ok' })])
    expect(lines.map((l) => l.text)).toEqual(['Taslak kurs: Taslak A', 'Kız Okulu başvuru almıyor'])
    expect(lines[0]!.to).toBe('/panel/courses/d')
    const many = courseLines([1, 2, 3, 4].map((i) => course({ id: `d${i}`, status: 'DRAFT' })))
    expect(many).toHaveLength(1)
    expect(many[0]!.text).toBe('4 taslak kurs')
  })
  it('an archived course is not a pending thing', () => {
    expect(courseLines([course({ status: 'ARCHIVED', acceptingApplications: false })])).toEqual([])
  })
  it('mentions locations without a pin', () => {
    expect(locationLines([location({}), location({ id: 'l2', hasCoordinates: true })])).toHaveLength(1)
    expect(locationLines([location({})])[0]!.to).toBe('/panel/provider/locations')
  })
  it('says nothing about the plan while it is not enforced', () => {
    expect(membershipLines(membership({ enforce: false, state: 'NONE' }))).toEqual([])
  })
  it('mentions a free month that ends soon, a grace period and no plan', () => {
    const now = new Date('2026-12-09T10:00:00Z')
    expect(membershipLines(membership({ state: 'ACTIVE', freeTrial: true, autoRenew: true, expiresAt: '2026-12-31T00:00:00Z' }), now)).toHaveLength(1)
    expect(membershipLines(membership({ state: 'ACTIVE', freeTrial: true, autoRenew: true, expiresAt: '2027-06-30T00:00:00Z' }), now)).toEqual([])
    expect(membershipLines(membership({ state: 'GRACE' }), now)).toHaveLength(1)
    expect(membershipLines(membership({ state: 'NONE' }), now)).toHaveLength(1)
    expect(membershipLines(membership({ state: 'ACTIVE', autoRenew: true, expiresAt: '2026-12-20T00:00:00Z' }), now)).toEqual([])
  })
})
