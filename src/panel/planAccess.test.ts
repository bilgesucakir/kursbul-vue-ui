import { describe, expect, it } from 'vitest'
import type { Membership } from '@/api/types'
import { pageHidden, planHides, teamHidden } from './planAccess'

function membership(planCode: string, enforce: boolean, enabled: string[] = []): Membership {
  return {
    state: 'ACTIVE',
    planCode,
    freeTrial: false,
    expiresAt: null,
    source: 'APP_STORE',
    autoRenew: true,
    purchasedByYou: true,
    entitlements: enabled.map((key) => ({ key, enabled: true, limit: null, used: null })),
    enforce,
    purchaseHint: 'app',
  }
}

describe('planAccess', () => {
  it('hides the Pro pages from Başlangıç even while the API does not enforce the rules', () => {
    const m = membership('STARTER', false, ['STUDENT_MANAGEMENT', 'ATTENDANCE', 'DUES', 'EQUIPMENT'])
    for (const page of ['panelStudents', 'panelStudent', 'panelCourseMembers', 'panelCourseAttendance', 'panelDues', 'panelCourseDues', 'panelEquipment', 'panelEquipmentGive', 'panelTeam']) {
      expect(pageHidden(m, page), page).toBe(true)
    }
    expect(planHides(m, 'COURSE_SPACE_EVENTS')).toBe(true)
    expect(planHides(m, 'STATS_FUNNEL')).toBe(true)
    expect(planHides(m, 'STATS_DEMAND_INSIGHTS')).toBe(true)
  })

  it('keeps the pages every plan has for Başlangıç', () => {
    const m = membership('STARTER', true)
    for (const page of ['panelOverview', 'panelCourses', 'panelCourse', 'panelCourseSpace', 'panelApplications', 'panelMessages', 'panelStats', 'panelLocations', 'panelMembership']) {
      expect(pageHidden(m, page), page).toBe(false)
    }
    expect(planHides(m, 'EXPORT_EXCEL')).toBe(false)
  })

  it('treats Başlangıç in its free month like Başlangıç', () => {
    const m = { ...membership('STARTER', true, []), freeTrial: true }
    expect(pageHidden(m, 'panelStudents')).toBe(true)
    expect(teamHidden(m)).toBe(true)
    const pro = { ...membership('PRO', true, ['DUES', 'EQUIPMENT']), freeTrial: true }
    expect(pageHidden(pro, 'panelDues')).toBe(false)
    expect(pageHidden(pro, 'panelEquipment')).toBe(false)
  })

  it('shows everything to Pro (also in its free month) and to anyone before launch', () => {
    expect(pageHidden(membership('PRO', true, ['DUES']), 'panelDues')).toBe(false)
    expect(teamHidden(membership('PRO', true))).toBe(false)
  })

  it('follows the API once the rules are enforced, and hides nothing while the plan is unknown', () => {
    expect(pageHidden(membership('PRO', true, []), 'panelDues')).toBe(true)
    expect(pageHidden(null, 'panelDues')).toBe(false)
    expect(teamHidden(null)).toBe(false)
  })
})
