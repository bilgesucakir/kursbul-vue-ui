import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { errorMessage, planLimitMessage } from './index'

describe('plan limit messages (owner 2026-12-23)', () => {
  it('names the Başlangıç limit and points to Profesyonel', () => {
    const e = new ApiError(403, 'PLAN_LIMIT_REACHED', 'x', null, { feature: 'MAX_COURSES', limit: 10, planCode: 'STARTER' })
    expect(errorMessage(e)).toBe(
      'Başlangıç planınızın sınırına ulaştığınız için yeni kurs yayınlayamazsınız (10 kurs). Daha fazlası için Profesyonel plana geçmeyi düşünebilirsiniz. Taslak hazırlamaya devam edebilirsiniz.',
    )
    expect(planLimitMessage({ feature: 'MAX_LOCATIONS', limit: 2, planCode: 'STARTER' })).toContain('konum ekleyemezsiniz (2 konum)')
    expect(planLimitMessage({ feature: 'MAX_MANAGERS', limit: 1, planCode: 'STARTER' })).toContain('ekip üyesi ekleyemezsiniz (yalnızca kurum sahibi)')
  })

  it('tells other plans only that the limit for this is reached, without naming the plan', () => {
    expect(planLimitMessage({ feature: 'MAX_MANAGERS', limit: 10, planCode: 'PRO' })).toBe('Bunun için sınıra ulaştınız.')
    expect(errorMessage(new ApiError(403, 'PLAN_LIMIT_REACHED', 'x'))).toBe('Bunun için sınıra ulaştınız.')
  })
})
