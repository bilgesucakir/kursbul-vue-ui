import { describe, expect, it } from 'vitest'
import type { Membership } from '@/api/types'
import { ATTENDANCE_FEATURE, featureIncluded, STUDENT_FEATURE, studentFeatureIncluded } from './studentPlan'

const membership = (enforce: boolean, ...enabled: string[]): Membership =>
  ({ enforce, entitlements: [STUDENT_FEATURE, ATTENDANCE_FEATURE].map((key) => ({ key, enabled: enabled.includes(key), limit: null, used: null })) }) as unknown as Membership

describe('the plan gate', () => {
  it('lets everything through while the membership is unknown or limits are not enforced', () => {
    expect(featureIncluded(null, ATTENDANCE_FEATURE)).toBe(true)
    expect(featureIncluded(membership(false), ATTENDANCE_FEATURE)).toBe(true)
  })

  it('looks at the key it is asked for', () => {
    const m = membership(true, ATTENDANCE_FEATURE)
    expect(featureIncluded(m, ATTENDANCE_FEATURE)).toBe(true)
    expect(featureIncluded(m, STUDENT_FEATURE)).toBe(false)
    expect(studentFeatureIncluded(m)).toBe(false)
    expect(studentFeatureIncluded(membership(true, STUDENT_FEATURE))).toBe(true)
  })

  it('refuses a feature the plan does not list', () => {
    expect(featureIncluded(membership(true), 'SOMETHING_ELSE')).toBe(false)
  })
})
