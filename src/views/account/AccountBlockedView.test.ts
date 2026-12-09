import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { Account } from '@/api/types'
import { userChatApi } from '@/api/chat'
import { accountContextKey } from '@/account/context'
import type { AccountContext } from '@/account/context'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import AccountBlockedView from './AccountBlockedView.vue'

// Never a real server.
vi.mock('@/api/chat', () => ({ userChatApi: { blocks: vi.fn(), unblock: vi.fn() } }))

setLang('tr')

const notify = vi.fn()
const row = (n: number) => ({ providerId: `p${n}`, providerName: `Kulüp ${n}`, conversationId: `c${n}`, blockedAt: '2026-12-01T10:00:00Z' })

async function mountView() {
  const ctx: AccountContext = { account: ref({ accountType: 'USER' } as Account), setAccount: vi.fn(), reload: vi.fn(), notify }
  const w = mount(AccountBlockedView, { global: { provide: { [accountContextKey as symbol]: ctx } } })
  await flushPromises()
  return w
}

beforeEach(() => {
  vi.clearAllMocks()
  session.state.accountId = 'acc1'
  session.state.accountType = 'USER'
})

describe('Engellenen kurumlar', () => {
  it('lists the kurums with the date in Turkish', async () => {
    vi.mocked(userChatApi.blocks).mockResolvedValue([row(1), row(2)])
    const w = await mountView()
    expect(userChatApi.blocks).toHaveBeenCalledWith('acc1')
    const rows = w.findAll('[data-test=blocked-row]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('Kulüp 1')
    expect(rows[0]!.text()).toContain('1 Aralık 2026')
  })

  it('says it kindly when nothing is blocked', async () => {
    vi.mocked(userChatApi.blocks).mockResolvedValue([])
    const w = await mountView()
    expect(w.find('[data-test=blocked-empty]').text()).toBe('Engellediğiniz bir kurum yok.')
  })

  it('unblocks through the thread, takes the row off and says so', async () => {
    vi.mocked(userChatApi.blocks).mockResolvedValue([row(1), row(2)])
    vi.mocked(userChatApi.unblock).mockResolvedValue({} as never)
    const w = await mountView()
    await w.findAll('[data-test=unblock]')[0]!.trigger('click')
    await flushPromises()
    expect(userChatApi.unblock).toHaveBeenCalledWith('acc1', 'c1')
    expect(w.findAll('[data-test=blocked-row]')).toHaveLength(1)
    expect(notify).toHaveBeenLastCalledWith({ kind: 'success', text: t.chatEntry.blocked.unblocked('Kulüp 1') })
  })
})
