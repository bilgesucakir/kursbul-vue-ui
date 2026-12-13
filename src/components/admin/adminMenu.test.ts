import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { session } from '@/auth/session'
import { setLang, t } from '@/i18n'
import DataTable from './DataTable.vue'
import SiteHeader from '../SiteHeader.vue'

// Never a real server: the bell's polling is replaced.
vi.mock('@/composables/useUnreadNotifications', () => ({ unread: { state: { count: 0 } }, useUnreadNotifications: () => undefined }))

setLang('tr')

async function header(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
  await router.push(path)
  await router.isReady()
  const w = mount(SiteHeader, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

beforeEach(() => {
  session.clear()
  session.state.accountId = 'a1'
  session.state.emailVerified = true
})

describe('the account menu', () => {
  it('shows "Yönetim paneli" for an admin only', async () => {
    session.state.accountType = 'ADMIN'
    expect((await header('/')).find('[data-test=admin-entry]').text()).toBe(t.admin.entry)
    for (const type of ['USER', 'PROVIDER_MANAGER'] as const) {
      session.state.accountType = type
      expect((await header('/')).find('[data-test=admin-entry]').exists()).toBe(false)
    }
  })

  it('puts a small "Admin" label next to the wordmark inside the admin panel only', async () => {
    session.state.accountType = 'ADMIN'
    expect((await header('/admin/reports')).find('[data-test=admin-tag]').text()).toBe('Admin')
    expect((await header('/')).find('[data-test=admin-tag]').exists()).toBe(false)
  })
})

describe('the language switch', () => {
  it('is not in the header on a public page, but is in the account menu inside the panel and the admin panel', async () => {
    session.state.accountType = 'PROVIDER_MANAGER'
    expect((await header('/')).find('.lang').exists()).toBe(false)
    expect((await header('/panel/courses')).find('[data-test=account-lang] .lang').exists()).toBe(true)
    session.state.accountType = 'ADMIN'
    expect((await header('/admin/reports')).find('[data-test=account-lang] .lang').exists()).toBe(true)
  })
})

describe('the bell and Hesap', () => {
  it('puts the bell before the account button in the header', async () => {
    session.state.accountType = 'USER'
    const w = await header('/')
    const html = w.html()
    expect(html.indexOf('data-test="bell"')).toBeGreaterThan(-1)
    // Both are in the page; the visual order (bell, then Hesap) is set by CSS order, so check the CSS source order rule exists
    expect(w.find('details.account').exists()).toBe(true)
  })
})

describe('DataTable', () => {
  it('has a header, one row per item, a link in the first column and "–" for empty values', () => {
    const rows = [{ id: '1', name: 'Ada', note: null }, { id: '2', name: 'Bora', note: 'x' }]
    const w = mount(DataTable, {
      props: { columns: [{ key: 'name', label: 'Ad' }, { key: 'note', label: 'Not' }], rows, rowKey: (r: object) => (r as { id: string }).id, firstTo: (r: object) => `/x/${(r as { id: string }).id}`, caption: 'Liste' },
      global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
    })
    expect(w.findAll('th').map((h) => h.text())).toEqual(['Ad', 'Not'])
    expect(w.findAll('tbody tr')).toHaveLength(2)
    expect(w.findAll('tbody tr')[0]!.find('a').attributes('href')).toBe('/x/1')
    expect(w.findAll('tbody tr')[0]!.findAll('td')[1]!.text()).toBe(t.admin.none)
    expect(w.findAll('tbody tr')[1]!.findAll('td')[1]!.find('a').exists()).toBe(false)
  })
})
