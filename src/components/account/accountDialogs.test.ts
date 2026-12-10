import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Account } from '@/api/types'
import { ApiError } from '@/api/client'
import { accountContextKey } from '@/account/context'
import type { AccountContext } from '@/account/context'
import { setLang, t } from '@/i18n'
import { accountApi } from '@/api/auth'
import { session } from '@/auth/session'
import { takeFlash } from '@/auth/flash'
import DeleteAccountSection from './DeleteAccountSection.vue'
import EmailChangeForm from './EmailChangeForm.vue'

vi.mock('@/api/auth', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), login: vi.fn() },
  accountApi: {
    get: vi.fn(),
    sendEmailChangeCode: vi.fn(),
    requestEmailChange: vi.fn(),
    confirmEmailChange: vi.fn(),
    sendDeletionCode: vi.fn(),
    deleteAccount: vi.fn(),
  },
}))

setLang('tr')

// jsdom has no modal dialog: a minimal stand-in
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}

const notify = vi.fn()
const account = ref<Account | null>({ accountType: 'USER' } as Account)
const ctx: AccountContext = { account, setAccount: vi.fn(), reload: vi.fn(), notify }
const page = { template: '<div />' }

function makeRouter() {
  return createRouter({ history: createMemoryHistory(), routes: ['/', '/login'].map((path) => ({ path, component: page })) })
}

beforeEach(() => {
  vi.clearAllMocks()
  session.state.accountId = 'acc-1'
  account.value = { accountType: 'USER' } as Account
  takeFlash()
})

/** A password field that is on the page itself, not inside a dialog. */
const pagePassword = (w: ReturnType<typeof mount>) => w.findAll('input[type=password]').filter((i) => !i.element.closest('dialog'))

describe('EmailChangeForm', () => {
  async function mountForm(hasPassword: boolean) {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    return mount(EmailChangeForm, {
      props: { hasPassword, email: 'eski@ornek.com' },
      global: { plugins: [router], provide: { [accountContextKey as symbol]: ctx } },
      attachTo: document.body,
    })
  }

  it('shows only an empty new-address field and "Kod gönder"; no password on the page, no autofill', async () => {
    const w = await mountForm(true)
    const field = w.find('[data-test=new-email]')
    expect((field.element as HTMLInputElement).value).toBe('')
    expect(field.attributes('autocomplete')).toBe('off')
    expect(field.attributes('name')).not.toBe('email')
    expect(pagePassword(w)).toHaveLength(0)
    expect(w.find('[data-test=send-code]').text()).toBe('Kod gönder')
    expect(w.find('dialog[open]').exists()).toBe(false)
    w.unmount()
  })

  it('checks the address before asking anything', async () => {
    const w = await mountForm(true)
    await w.find('[data-test=new-email]').setValue('yanlis')
    await w.find('form').trigger('submit')
    expect(w.text()).toContain(t.validation.emailInvalid)
    expect(w.find('dialog[open]').exists()).toBe(false)
    expect(accountApi.requestEmailChange).not.toHaveBeenCalled()
    w.unmount()
  })

  it('an account with a password: "Kod gönder" opens a dialog that asks the current password, then sends it with the address', async () => {
    vi.mocked(accountApi.requestEmailChange).mockResolvedValue(undefined)
    const w = await mountForm(true)
    await w.find('[data-test=new-email]').setValue('yeni@ornek.com')
    await w.find('form').trigger('submit')
    await flushPromises()
    const dialog = w.find('dialog[open]')
    expect(dialog.exists()).toBe(true)
    const input = dialog.find('[data-test=reauth-input]')
    expect(input.attributes('type')).toBe('password')
    expect(input.attributes('autocomplete')).toBe('current-password')
    expect((input.element as HTMLInputElement).value).toBe('')

    // an empty password is refused in the dialog, nothing is sent
    await dialog.find('[data-test=confirm]').trigger('click')
    expect(dialog.text()).toContain(t.account.password.currentRequired)
    expect(accountApi.requestEmailChange).not.toHaveBeenCalled()

    await input.setValue('gizli-sifre-1')
    await dialog.find('[data-test=confirm]').trigger('click')
    await flushPromises()
    expect(accountApi.requestEmailChange).toHaveBeenCalledWith('acc-1', { newEmail: 'yeni@ornek.com', currentPassword: 'gizli-sifre-1' })
    expect(w.find('dialog[open]').exists()).toBe(false)
    // the page moved on to the code from the new address
    expect(w.find('[data-test=new-code]').exists()).toBe(true)
    expect(pagePassword(w)).toHaveLength(0)
    w.unmount()
  })

  it('cancelling the dialog sends nothing and keeps the address', async () => {
    const w = await mountForm(true)
    await w.find('[data-test=new-email]').setValue('yeni@ornek.com')
    await w.find('form').trigger('submit')
    await flushPromises()
    await w.find('dialog[open] button.quiet').trigger('click')
    expect(w.find('dialog[open]').exists()).toBe(false)
    expect(accountApi.requestEmailChange).not.toHaveBeenCalled()
    expect((w.find('[data-test=new-email]').element as HTMLInputElement).value).toBe('yeni@ornek.com')
    w.unmount()
  })

  it('a wrong password closes the dialog and says it at the top', async () => {
    vi.mocked(accountApi.requestEmailChange).mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'x'))
    const w = await mountForm(true)
    await w.find('[data-test=new-email]').setValue('yeni@ornek.com')
    await w.find('form').trigger('submit')
    await flushPromises()
    await w.find('dialog[open] [data-test=reauth-input]').setValue('yanlis-sifre-1')
    await w.find('dialog[open] [data-test=confirm]').trigger('click')
    await flushPromises()
    expect(w.find('dialog[open]').exists()).toBe(false)
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ kind: 'error' }))
    w.unmount()
  })

  it('an account without a password: a code goes to the current address first, and the dialog asks for it', async () => {
    vi.mocked(accountApi.sendEmailChangeCode).mockResolvedValue(undefined)
    vi.mocked(accountApi.requestEmailChange).mockResolvedValue(undefined)
    const w = await mountForm(false)
    await w.find('[data-test=new-email]').setValue('yeni@ornek.com')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(accountApi.sendEmailChangeCode).toHaveBeenCalledWith('acc-1')
    const dialog = w.find('dialog[open]')
    const input = dialog.find('[data-test=reauth-input]')
    expect(input.attributes('inputmode')).toBe('numeric')

    await input.setValue('12')
    await dialog.find('[data-test=confirm]').trigger('click')
    expect(dialog.text()).toContain(t.account.delete.codeRequired)
    expect(accountApi.requestEmailChange).not.toHaveBeenCalled()

    await input.setValue('123456')
    await dialog.find('[data-test=confirm]').trigger('click')
    await flushPromises()
    expect(accountApi.requestEmailChange).toHaveBeenCalledWith('acc-1', { newEmail: 'yeni@ornek.com', code: '123456' })
    w.unmount()
  })
})

describe('DeleteAccountSection', () => {
  async function mountSection(hasPassword: boolean) {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const w = mount(DeleteAccountSection, {
      props: { hasPassword },
      global: { plugins: [router], provide: { [accountContextKey as symbol]: ctx } },
      attachTo: document.body,
    })
    return { w, router }
  }

  it('has no password box on the page, only "Hesabı sil"', async () => {
    const { w } = await mountSection(true)
    expect(w.findAll('input').filter((i) => !i.element.closest('dialog'))).toHaveLength(0)
    expect(w.find('[data-test=delete-open]').text()).toBe('Hesabı sil')
    expect(w.find('dialog[open]').exists()).toBe(false)
    w.unmount()
  })

  it('the sole-owner note shows for kurum accounts only', async () => {
    const user = await mountSection(true)
    expect(user.w.text()).not.toContain(t.account.delete.soleOwnerNote)
    user.w.unmount()
    account.value = { accountType: 'PROVIDER_MANAGER' } as Account
    const manager = await mountSection(true)
    expect(manager.w.find('[data-test=sole-owner-note]').text()).toBe(t.account.delete.soleOwnerNote)
    manager.w.unmount()
  })

  it('"Hesabı sil" opens a dialog that asks the password, then deletes', async () => {
    vi.mocked(accountApi.deleteAccount).mockResolvedValue(undefined)
    const { w, router } = await mountSection(true)
    await w.find('[data-test=delete-open]').trigger('click')
    await flushPromises()
    const dialog = w.find('dialog[open]')
    expect(dialog.exists()).toBe(true)
    expect(dialog.find('[data-test=reauth-input]').attributes('autocomplete')).toBe('current-password')

    await dialog.find('[data-test=confirm]').trigger('click')
    expect(dialog.text()).toContain(t.account.password.currentRequired)
    expect(accountApi.deleteAccount).not.toHaveBeenCalled()

    await dialog.find('[data-test=reauth-input]').setValue('gizli-sifre-1')
    await dialog.find('[data-test=confirm]').trigger('click')
    await flushPromises()
    expect(accountApi.deleteAccount).toHaveBeenCalledWith('acc-1', { password: 'gizli-sifre-1' })
    expect(router.currentRoute.value.path).toBe('/')
    expect(takeFlash()).toBe('accountDeleted')
    expect(session.state.accountId).toBeNull()
    w.unmount()
  })

  it('an account without a password gets a code first, and types it in the dialog', async () => {
    vi.mocked(accountApi.sendDeletionCode).mockResolvedValue(undefined)
    vi.mocked(accountApi.deleteAccount).mockResolvedValue(undefined)
    const { w } = await mountSection(false)
    await w.find('[data-test=delete-open]').trigger('click')
    await flushPromises()
    expect(accountApi.sendDeletionCode).toHaveBeenCalledWith('acc-1')
    const dialog = w.find('dialog[open]')
    await dialog.find('[data-test=reauth-input]').setValue('654321')
    await dialog.find('[data-test=confirm]').trigger('click')
    await flushPromises()
    expect(accountApi.deleteAccount).toHaveBeenCalledWith('acc-1', { code: '654321' })
    w.unmount()
  })

  it('the API refusing (a sole owner) closes the dialog and says why at the top', async () => {
    vi.mocked(accountApi.deleteAccount).mockRejectedValue(new ApiError(409, 'SOLE_PROVIDER_OWNER', 'x'))
    const { w } = await mountSection(true)
    await w.find('[data-test=delete-open]').trigger('click')
    await flushPromises()
    await w.find('dialog[open] [data-test=reauth-input]').setValue('gizli-sifre-1')
    await w.find('dialog[open] [data-test=confirm]').trigger('click')
    await flushPromises()
    expect(w.find('dialog[open]').exists()).toBe(false)
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ kind: 'error' }))
    w.unmount()
  })
})
