import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { legalApi } from '@/api/legal'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import { router } from '@/router'
import LegalUpdateView from './LegalUpdateView.vue'

vi.mock('@/api/auth', () => ({ authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() }, accountApi: { get: vi.fn(), acceptLegal: vi.fn() } }))
vi.mock('@/api/legal', () => ({ legalApi: { versions: vi.fn() } }))

setLang('tr')
window.scrollTo = () => {}

beforeEach(async () => {
  vi.clearAllMocks()
  session.clear()
  await router.push('/courses')
  session.state.accountId = 'acc1'
  session.state.emailVerified = true
  session.state.accountType = 'USER'
  session.state.legalUpdateRequired = true
  vi.mocked(legalApi.versions).mockResolvedValue({ terms: { version: 'T2' }, privacy: { version: 'P2' } } as never)
})

async function open(path = '/courses?q=gitar') {
  await router.push(path)
  const w = mount(LegalUpdateView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

describe('new legal texts', () => {
  it('come before every page, the texts and Destek stay open', async () => {
    for (const path of ['/', '/courses', '/account', '/my-courses']) {
      await router.push(path)
      expect(router.currentRoute.value.name, path).toBe('legalUpdate')
    }
    await router.push('/destek')
    expect(router.currentRoute.value.name).toBe('support')
  })

  it('are accepted with both boxes; then the person goes on to the page they asked for', async () => {
    const w = await open()
    expect(w.get('[data-test=text-terms]').attributes()).toMatchObject({ href: '/yasal/kullanim-kosullari', target: '_blank' })
    expect(w.get('[data-test=text-privacy]').text()).toBe('Aydınlatma metnini')
    const accept = w.get('[data-test=accept]')
    expect(accept.attributes('disabled')).toBeDefined()
    for (const box of w.findAll('input[type=checkbox]')) await box.setValue(true)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(accountApi.acceptLegal).toHaveBeenCalledWith('acc1', { termsVersion: 'T2', privacyVersion: 'P2' })
    expect(router.currentRoute.value.fullPath).toBe('/courses?q=gitar')
  })

  it('that changed again are read again and unticked', async () => {
    vi.mocked(accountApi.acceptLegal).mockRejectedValue(new ApiError(409, 'LEGAL_VERSION_OUTDATED', ''))
    const w = await open()
    for (const box of w.findAll('input[type=checkbox]')) await box.setValue(true)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(legalApi.versions).toHaveBeenCalledTimes(2)
    expect(w.findAll('input[type=checkbox]').every((b) => !(b.element as HTMLInputElement).checked)).toBe(true)
    expect(w.text()).toContain(t.errors.byCode.LEGAL_VERSION_OUTDATED)
  })

  it('page is not there for someone with nothing to accept', async () => {
    session.state.legalUpdateRequired = false
    await router.push('/legal-update')
    expect(router.currentRoute.value.path).toBe('/')
  })
})
