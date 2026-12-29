import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { authApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { setLang, t } from '@/i18n'
import ForgotPasswordView from './ForgotPasswordView.vue'

vi.mock('@/api/auth', () => ({ authApi: { requestPasswordReset: vi.fn(), confirmPasswordReset: vi.fn() }, accountApi: {} }))
setLang('tr')
beforeEach(() => vi.clearAllMocks())

describe('Şifremi unuttum: Kodu tekrar gönder', () => {
  it('waits 60 seconds after a code, then sends another; the API can ask for a longer wait', async () => {
    vi.useFakeTimers()
    try {
      const w = mount(ForgotPasswordView, { global: { stubs: { RouterLink: true, AuthFrame: { template: '<div><slot /></div>' } } } })
      expect(w.findAll('button')).toHaveLength(1) // only Kod gönder until a code is sent (owner 2026-12-29)
      await w.get('input[type=email]').setValue('a@b.co')
      await w.get('form').trigger('submit')
      await flushPromises()
      const again = () => w.get('[data-test=resend]')
      expect(again().attributes('disabled')).toBeDefined()
      expect(again().text()).toBe(t.forgot.resendIn(60))
      await vi.advanceTimersByTimeAsync(60_000)
      expect(again().text()).toBe('Kodu tekrar gönder')
      vi.mocked(authApi.requestPasswordReset).mockRejectedValueOnce(new ApiError(429, 'CODE_COOLDOWN', '', 25))
      await again().trigger('click')
      await flushPromises()
      expect(authApi.requestPasswordReset).toHaveBeenCalledTimes(2)
      expect(again().attributes('disabled')).toBeDefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
