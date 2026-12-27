import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { adminApi, twoFactorApi } from '@/api/admin'
import { ApiError } from '@/api/client'
import { session } from '@/auth/session'
import { twoFactorChallenge } from '@/auth/twoFactor'
import { setLang, t } from '@/i18n'
import AdminLayout from '@/layouts/AdminLayout.vue'
import TwoFactorLoginView from '../TwoFactorLoginView.vue'
import AdminActivityView from './AdminActivityView.vue'
import AdminOverviewView from './AdminOverviewView.vue'
import AdminReportsView from './AdminReportsView.vue'
import AdminReportView from './AdminReportView.vue'
import AdminTwoFactorView from './AdminTwoFactorView.vue'

// Never a real server.
vi.mock('@/api/auth', () => ({ authApi: { login: vi.fn(), refresh: vi.fn(), logout: vi.fn() }, accountApi: { get: vi.fn(async () => ({ accountType: 'ADMIN' })) } }))
vi.mock('@/api/admin', async (original) => {
  const real = await original<typeof import('@/api/admin')>()
  const fns: Record<string, ReturnType<typeof vi.fn>> = {}
  return {
    ...real,
    adminApi: new Proxy({}, { get: (_t, k: string) => (fns[k] ??= vi.fn()) }),
    twoFactorApi: { status: vi.fn(), startEnrolment: vi.fn(), confirm: vi.fn(), verify: vi.fn() },
  }
})

setLang('tr')
// jsdom has no modal dialog: a minimal stand-in so ConfirmDialog can open
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
}
window.scrollTo = () => {}

const page = { template: '<div />' }
const paged = (items: unknown[], totalPages = 1) => ({ items, page: 0, size: 20, totalElements: items.length, totalPages })
const api = adminApi as unknown as Record<string, ReturnType<typeof vi.fn>>
const tf = vi.mocked(twoFactorApi)

async function mountAt(path: string, view: object, routePath: string = path.split('?')[0]!) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: routePath, component: view },
      { path: '/', component: page },
      { path: '/login', component: page },
      { path: '/admin', component: page },
      { path: '/admin/reports', component: page },
      { path: '/admin/two-factor', component: page },
    ],
  })
  await router.push(path)
  await router.isReady()
  const w = mount(view, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  for (const k of Object.keys(api)) api[k]!.mockReset()
  session.clear()
  twoFactorChallenge.clear()
  session.state.accountId = 'admin1'
})

// ---------------------------------------------------------------- two-factor code page
describe('the two-factor code page', () => {
  const hold = (seconds = 300) => twoFactorChallenge.hold({ result: 'TWO_FACTOR_REQUIRED', challengeToken: 'chal-1', challengeExpiresIn: seconds })

  it('refuses a code that is not 6 digits without sending anything', async () => {
    session.clear()
    hold()
    const { w } = await mountAt('/login/two-factor', TwoFactorLoginView)
    await w.find('[data-test=code]').setValue('12ab')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(tf.verify).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.twoFactor.login.badFormat)
  })

  it('verifies the code, starts the session and continues to the page the admin came from', async () => {
    session.clear()
    hold()
    tf.verify.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', accessTokenExpiresIn: 900, accountId: 'admin1', emailVerified: true })
    const { w, router } = await mountAt('/login/two-factor?redirect=/admin/reports', TwoFactorLoginView, '/login/two-factor')
    await w.find('[data-test=code]').setValue('123456')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(tf.verify).toHaveBeenCalledWith('chal-1', '123456')
    expect(session.isAuthenticated.value).toBe(true)
    expect(router.currentRoute.value.path).toBe('/admin/reports')
    expect(twoFactorChallenge.has()).toBe(false)
  })

  it('toggles to a recovery code and sends it as typed', async () => {
    session.clear()
    hold()
    tf.verify.mockResolvedValue({ accessToken: 'a', refreshToken: 'r', accessTokenExpiresIn: 900, accountId: 'admin1', emailVerified: true })
    const { w } = await mountAt('/login/two-factor', TwoFactorLoginView)
    await w.find('[data-test=toggle]').trigger('click')
    expect(w.text()).toContain(t.twoFactor.login.recoveryLabel)
    await w.find('[data-test=code]').setValue('ABCDE-FGHJK')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(tf.verify).toHaveBeenCalledWith('chal-1', 'ABCDE-FGHJK')
  })

  it('says a wrong code in words and keeps the form', async () => {
    session.clear()
    hold()
    tf.verify.mockRejectedValue(new ApiError(401, 'INVALID_TWO_FACTOR_CODE', 'server text'))
    const { w } = await mountAt('/login/two-factor', TwoFactorLoginView)
    await w.find('[data-test=code]').setValue('123456')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.twoFactor.errors.INVALID_TWO_FACTOR_CODE)
    expect(w.text()).not.toContain('server text')
    expect(w.find('[data-test=code]').exists()).toBe(true)
  })

  it('says too many tries in words (429)', async () => {
    session.clear()
    hold()
    tf.verify.mockRejectedValue(new ApiError(429, 'TOO_MANY_REQUESTS', 'x', 60))
    const { w } = await mountAt('/login/two-factor', TwoFactorLoginView)
    await w.find('[data-test=code]').setValue('123456')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain(t.twoFactor.errors.TOO_MANY_REQUESTS)
  })

  it('an expired challenge shows "süre doldu, yeniden giriş yapın" and a link to sign-in, no form', async () => {
    session.clear()
    hold(-1)
    const { w } = await mountAt('/login/two-factor', TwoFactorLoginView)
    expect(w.text()).toContain(t.twoFactor.login.expired)
    expect(w.find('[data-test=back-to-login]').exists()).toBe(true)
    expect(w.find('form').exists()).toBe(false)
  })

  it('the challenge running out while the page is open switches to the expired message', async () => {
    vi.useFakeTimers()
    try {
      session.clear()
      hold(5)
      const { w } = await mountAt('/login/two-factor', TwoFactorLoginView)
      expect(w.find('form').exists()).toBe(true)
      await vi.advanceTimersByTimeAsync(6000)
      await flushPromises()
      expect(w.text()).toContain(t.twoFactor.login.expired)
      expect(w.find('form').exists()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})

// ---------------------------------------------------------------- enrolment
describe('the two-factor setup page', () => {
  const clip = vi.fn(async () => undefined)
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: clip }, configurable: true })
    clip.mockClear()
  })

  it('walks start, key as text with a copy button, confirm, and shows the recovery codes once with a warning', async () => {
    tf.status.mockResolvedValue({ enabled: false, enrolmentPending: false, recoveryCodesRemaining: 0 })
    tf.startEnrolment.mockResolvedValue({ otpauthUri: 'otpauth://totp/Kursbul:x?secret=ABCDEFGH', secret: 'ABCDEFGH' })
    tf.confirm.mockResolvedValue({ recoveryCodes: ['AAAAA-BBBBB', 'CCCCC-DDDDD'] })
    const { w, router } = await mountAt('/admin/two-factor', AdminTwoFactorView)

    await w.find('[data-test=start]').trigger('click')
    await flushPromises()
    expect(tf.startEnrolment).toHaveBeenCalledWith('admin1')
    expect(w.find('[data-test=secret]').text()).toBe('ABCDEFGH')
    expect(w.find('[data-test=uri]').text()).toContain('otpauth://')
    expect(w.text()).toContain(t.twoFactor.setup.keyText)
    // the key can be copied, as text (no QR code, no image)
    expect(w.find('img, canvas, svg').exists()).toBe(false)
    await w.find('[data-test=copy-secret]').trigger('click')
    await flushPromises()
    expect(clip).toHaveBeenCalledWith('ABCDEFGH')

    // a bad code is refused before anything is sent
    await w.find('[data-test=code]').setValue('12')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(tf.confirm).not.toHaveBeenCalled()

    await w.find('[data-test=code]').setValue('123456')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(tf.confirm).toHaveBeenCalledWith('admin1', '123456')
    const codes = w.find('[data-test=recovery-codes]')
    expect(codes.text()).toContain('AAAAA-BBBBB')
    expect(codes.text()).toContain('CCCCC-DDDDD')
    expect(w.text()).toContain(t.twoFactor.setup.recoveryWarning)
    // the key is gone from the page now
    expect(w.text()).not.toContain('ABCDEFGH')
    await w.find('[data-test=copy-codes]').trigger('click')
    expect(clip).toHaveBeenLastCalledWith('AAAAA-BBBBB\nCCCCC-DDDDD')

    // leaving the step drops the codes: they are shown only once
    await w.find('[data-test=done]').trigger('click')
    await flushPromises()
    expect(w.text()).not.toContain('AAAAA-BBBBB')
    expect(router.currentRoute.value.path).toBe('/admin')
  })

  it('an admin who already has two-factor sees that, not a second setup', async () => {
    tf.status.mockResolvedValue({ enabled: true, enrolmentPending: false, recoveryCodesRemaining: 7 })
    const { w } = await mountAt('/admin/two-factor', AdminTwoFactorView)
    expect(w.text()).toContain(t.twoFactor.setup.enabledTitle)
    expect(w.text()).toContain(t.twoFactor.setup.recoveryLeft(7))
    expect(w.find('[data-test=start]').exists()).toBe(false)
  })
})

// ---------------------------------------------------------------- ADMIN_2FA_REQUIRED
describe('403 ADMIN_2FA_REQUIRED', () => {
  it('the admin frame sends the admin to the setup page', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/admin', component: AdminOverviewView }, { path: '/admin/two-factor', component: page }],
    })
    await router.push('/admin')
    await router.isReady()
    // the real wrapper (not the mocked proxy) triggers the handler
    const real = await vi.importActual<typeof import('@/api/admin')>('@/api/admin')
    const w = mount(AdminLayout, { global: { plugins: [router], stubs: { SiteHeader: true } }, slots: { default: '<p>x</p>' } })
    await flushPromises()
    const client = await import('@/api/client')
    vi.spyOn(client, 'api').mockRejectedValue(new ApiError(403, 'ADMIN_2FA_REQUIRED', 'x'))
    await expect(real.adminApi.overview()).rejects.toBeInstanceOf(ApiError)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/admin/two-factor')
    w.unmount()
  })
})

// ---------------------------------------------------------------- layout and overview
describe('the admin frame', () => {
  it('has every menu tab and a menu button for phones', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin', component: page }] })
    await router.push('/admin')
    await router.isReady()
    const w = mount(AdminLayout, { global: { plugins: [router], stubs: { SiteHeader: true } }, slots: { default: '<p>x</p>' } })
    const labels = w.findAll('nav a').map((a) => a.text())
    expect(labels).toEqual(Object.values(t.admin.menu))
    const toggle = w.find('button.menu-toggle')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
  })
})

describe('Genel bakış', () => {
  it('shows counts in tables and links the open reports to Şikayetler', async () => {
    api.overview!.mockResolvedValue({
      accountsByType: { USER: 10, PROVIDER_MANAGER: 4, ADMIN: 1 },
      accountsByStatus: { ACTIVE: 14, DISABLED: 1 },
      providers: { active: 3, inactive: 1, noActiveManager: 0 },
      coursesByStatus: { DRAFT: 2, PUBLISHED: 5, ARCHIVED: 1 },
      coursesOnAdminHold: 1,
      applicationsLast30Days: 22,
      openReports: 3,
    })
    const { w } = await mountAt('/admin', AdminOverviewView)
    const link = w.find('[data-test=open-reports] a')
    expect(link.text()).toBe(t.admin.overview.openReportsLink(3))
    expect(link.attributes('href')).toContain('/admin/reports')
    expect(w.findAll('table').length).toBeGreaterThanOrEqual(4)
    expect(w.text()).toContain(t.admin.overview.applicationsLast30)
    expect(w.text()).toContain('22')
  })
})

// ---------------------------------------------------------------- reports
const reportItem = (over: Record<string, unknown> = {}) => ({
  id: 'r1', targetType: 'MESSAGE', targetId: 'm1', status: 'OPEN', reason: 'Küfür içeriyor', reporter: { accountId: 'u1', name: 'Ayşe Demir' },
  createdAt: '2026-12-05T09:00:00Z', resolvedAt: null, ...over,
})
const msg = (id: string, body: string, side = 'USER') => ({ id, side, senderAccountId: `s-${id}`, senderName: `Kişi ${id}`, body, createdAt: '2026-12-05T08:00:00Z' })
const messageReport = (over: Record<string, unknown> = {}) => ({
  ...reportItem(),
  resolvedBy: null,
  resolutionNote: null,
  target: {
    exists: true,
    message: { conversationId: 'cv1', providerId: 'p1', providerName: 'Demo Kulüp', user: { accountId: 'u1', name: 'Ayşe Demir' }, reported: msg('m1', 'şikayet edilen metin'), before: [msg('b1', 'önceki mesaj')], after: [msg('a1', 'sonraki mesaj', 'PROVIDER')] },
    course: null, provider: null, image: null,
  },
  ...over,
})

describe('Şikayetler list', () => {
  it('reads the filters and the page from the address and asks for them (page 0-based on the wire is the API wrapper\'s job)', async () => {
    api.reports!.mockResolvedValue(paged([reportItem()], 3))
    await mountAt('/admin/reports?status=OPEN&targetType=COURSE&page=2', AdminReportsView, '/admin/reports')
    expect(api.reports).toHaveBeenCalledWith({ status: 'OPEN', targetType: 'COURSE' }, 2)
  })

  it('ignores a filter value it does not know', async () => {
    api.reports!.mockResolvedValue(paged([]))
    await mountAt('/admin/reports?status=EVIL&targetType=%3Cb%3E', AdminReportsView, '/admin/reports')
    expect(api.reports).toHaveBeenCalledWith({ status: undefined, targetType: undefined }, 1)
  })

  it('lists date (a link to the report), target type, reason, reporter name and status; no email', async () => {
    api.reports!.mockResolvedValue(paged([reportItem()]))
    const { w } = await mountAt('/admin/reports', AdminReportsView)
    const row = w.find('tbody tr')
    expect(row.find('a').attributes('href')).toBe('/admin/reports/r1')
    expect(row.text()).toContain(t.admin.reports.targetTypes.MESSAGE)
    expect(row.text()).toContain('Küfür içeriyor')
    expect(row.text()).toContain('Ayşe Demir')
    expect(row.text()).toContain(t.admin.reports.statuses.OPEN)
    expect(w.html()).not.toMatch(/@/)
  })

  it('changing a filter puts it in the address and goes back to page 1', async () => {
    api.reports!.mockResolvedValue(paged([reportItem()]))
    const { w, router } = await mountAt('/admin/reports?page=3', AdminReportsView)
    await w.find('[data-test=filter-status]').setValue('RESOLVED')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ status: 'RESOLVED' })
  })

  it('says it kindly when nothing matches', async () => {
    api.reports!.mockResolvedValue(paged([]))
    const { w } = await mountAt('/admin/reports', AdminReportsView)
    expect(w.text()).toContain(t.admin.reports.emptyTitle)
  })
})

describe('Şikayet detail', () => {
  async function open(report: object = messageReport()) {
    api.report!.mockResolvedValue(report)
    return mountAt('/admin/reports/r1', AdminReportView, '/admin/reports/:id')
  }

  it('shows the logged-view line, the reported message and the messages around it', async () => {
    const { w } = await open()
    expect(w.find('[data-test=logged]').text()).toBe('Bu görüntüleme kayda alınır.')
    expect(w.find('[data-test=reported-message]').text()).toContain('şikayet edilen metin')
    expect(w.find('[data-test=target]').text()).toContain('önceki mesaj')
    expect(w.find('[data-test=target]').text()).toContain('sonraki mesaj')
    expect(w.html()).not.toMatch(/<[^>]*v-html/)
  })

  it('shows a course card for a course report', async () => {
    const { w } = await open({
      ...messageReport(),
      targetType: 'COURSE',
      target: { exists: true, message: null, provider: null, image: null, course: { id: 'c1', name: 'Voleybol', type: 'SPORTS', lessonFormat: 'GROUP', status: 'PUBLISHED', acceptingApplications: true, publiclyVisible: true, providerId: 'p1', providerName: 'Demo Kulüp', providerActive: true } },
    })
    expect(w.find('[data-test=target]').text()).toContain('Voleybol')
    expect(w.find('[data-test=target]').text()).toContain(t.courses.types.SPORTS)
    expect(w.find('[data-test=act-unpublishCourse]').exists()).toBe(true)
    expect(w.find('[data-test=act-deactivateProvider]').exists()).toBe(true)
    expect(w.find('[data-test=act-removeMessage]').exists()).toBe(false)
  })

  it('shows the picture for a picture report', async () => {
    const { w } = await open({
      ...messageReport(),
      targetType: 'IMAGE',
      target: { exists: true, message: null, course: null, provider: null, image: { id: 'i1', kind: 'COURSE_PHOTO', providerId: 'p1', providerName: 'Demo Kulüp', courseId: 'c1', locationId: null, publiclyVisible: true, image: { id: 'im', width: 400, height: 300, urls: { small: 's', medium: 'https://img.example.test/m.webp', large: 'l' } } } },
    })
    expect(w.find('[data-test=target] img').attributes('src')).toBe('https://img.example.test/m.webp')
    expect(w.find('[data-test=act-deleteImage]').exists()).toBe(true)
  })

  it('says so when the target is gone, and offers no action on it', async () => {
    const { w } = await open({ ...messageReport(), target: { exists: false, message: null, course: null, provider: null, image: null } })
    expect(w.find('[data-test=target]').text()).toContain(t.admin.reports.gone)
    expect(w.find('[data-test=actions]').exists()).toBe(false)
  })

  it('an action on the target opens the confirm step and sends nothing before confirming', async () => {
    const { w } = await open()
    const dialog = () => w.find('dialog')
    expect(dialog().attributes('open')).toBeUndefined()
    await w.find('[data-test=act-removeMessage]').trigger('click')
    expect(dialog().attributes('open')).toBeDefined()
    expect(dialog().text()).toContain(t.admin.reports.dialog.removeMessageTitle)
    expect(dialog().text()).toContain(t.dialog.irreversible)
    expect(api.removeMessage).not.toHaveBeenCalled()

    api.removeMessage!.mockResolvedValue({ id: 'm1', conversationId: 'cv1', body: '[removed by admin]' })
    await w.find('dialog textarea').setValue('  hakaret  ')
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.removeMessage).toHaveBeenCalledWith('m1', 'hakaret')
    expect(w.text()).toContain(t.admin.reports.done.messageRemoved)
  })

  it('cancelling the confirm step sends nothing', async () => {
    const { w } = await open()
    await w.find('[data-test=act-suspendSender]').trigger('click')
    await w.find('dialog .quiet').trigger('click')
    await flushPromises()
    expect(api.suspendAccount).not.toHaveBeenCalled()
    expect(w.find('dialog').attributes('open')).toBeUndefined()
  })

  it('suspending the sender names them and, being undoable, leaves out the irreversible line', async () => {
    const { w } = await open()
    await w.find('[data-test=act-suspendSender]').trigger('click')
    expect(w.find('dialog').text()).toContain('Kişi m1')
    expect(w.find('dialog').text()).not.toContain(t.dialog.irreversible)
    api.suspendAccount!.mockResolvedValue({})
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.suspendAccount).toHaveBeenCalledWith('s-m1', '')
  })

  it('refuses a note over 500 characters in the confirm step: nothing is sent', async () => {
    const { w } = await open()
    await w.find('[data-test=act-removeMessage]').trigger('click')
    await w.find('dialog textarea').setValue('x'.repeat(501))
    expect(w.find('dialog').text()).toContain(t.admin.note.tooLong(500))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.removeMessage).not.toHaveBeenCalled()
    // exactly 500 is fine
    api.removeMessage!.mockResolvedValue({})
    await w.find('dialog textarea').setValue('y'.repeat(500))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(api.removeMessage).toHaveBeenCalledTimes(1)
  })

  it('shows a failure in words and keeps the dialog open', async () => {
    const { w } = await open()
    await w.find('[data-test=act-removeMessage]').trigger('click')
    api.removeMessage!.mockRejectedValue(new ApiError(409, 'MESSAGE_ALREADY_REMOVED', 'server text'))
    await w.find('dialog .danger.strong').trigger('click')
    await flushPromises()
    expect(w.find('dialog').text()).toContain(t.admin.errors.MESSAGE_ALREADY_REMOVED)
    expect(w.text()).not.toContain('server text')
    expect(w.find('dialog').attributes('open')).toBeDefined()
  })

  it('Çözüldü and Yoksay close the report with the note, and do not act on the target', async () => {
    const { w } = await open()
    api.resolveReport!.mockResolvedValue(reportItem({ status: 'RESOLVED' }))
    await w.find('form.close textarea').setValue('Mesaj kaldırıldı')
    await w.find('[data-test=resolve]').trigger('click')
    await flushPromises()
    expect(api.resolveReport).toHaveBeenCalledWith('r1', 'Mesaj kaldırıldı')
    expect(api.removeMessage).not.toHaveBeenCalled()
    expect(w.text()).toContain(t.admin.reports.done.resolved)
  })

  it('a closing note over 500 characters disables both buttons', async () => {
    const { w } = await open()
    await w.find('form.close textarea').setValue('x'.repeat(501))
    expect(w.find('[data-test=resolve]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-test=dismiss]').attributes('disabled')).toBeDefined()
    await w.find('[data-test=dismiss]').trigger('click')
    await flushPromises()
    expect(api.dismissReport).not.toHaveBeenCalled()
  })

  it('a closed report shows who closed it and the note, and has no closing form', async () => {
    const { w } = await open(messageReport({ status: 'DISMISSED', resolvedAt: '2026-12-06T10:00:00Z', resolvedBy: { accountId: 'ad', name: 'Yönetici' }, resolutionNote: 'Sorun yok' }))
    expect(w.text()).toContain('Yönetici')
    expect(w.text()).toContain('Sorun yok')
    expect(w.find('[data-test=resolve]').exists()).toBe(false)
  })
})

// ---------------------------------------------------------------- activity
describe('Etkinlik kaydı', () => {
  const entry = (over: Record<string, unknown> = {}) => ({
    id: 1, occurredAt: '2026-12-05T09:00:00Z', actorAccountId: 'ad1', actorRole: 'ADMIN', providerId: null, subjectAccountId: null,
    action: 'ADMIN_ACCOUNT_SUSPENDED', targetType: 'ACCOUNT', targetId: 'u9', details: { note: 'test' }, ...over,
  })

  it('reads every filter and the page from the address', async () => {
    api.activity!.mockResolvedValue(paged([entry()]))
    await mountAt('/admin/activity?providerId=p1&actorKind=ADMIN&action=ADMIN_LOGIN&from=2026-12-01&to=2026-12-05&page=2', AdminActivityView, '/admin/activity')
    expect(api.activity).toHaveBeenCalledWith({ providerId: 'p1', actorKind: 'ADMIN', action: 'ADMIN_LOGIN', from: '2026-12-01', to: '2026-12-05' }, 2)
  })

  it('shows the action as Turkish words with links to the actor and the target', async () => {
    api.activity!.mockResolvedValue(paged([entry()]))
    const { w } = await mountAt('/admin/activity', AdminActivityView)
    const row = w.find('tbody tr')
    expect(row.text()).toContain('Hesap askıya alındı')
    expect(row.text()).not.toContain('ADMIN_ACCOUNT_SUSPENDED')
    const hrefs = row.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toContain('/admin/accounts/ad1')
    expect(hrefs).toContain('/admin/accounts/u9')
  })

  it('an action we have no word for shows "Diğer işlem", not the raw code', async () => {
    api.activity!.mockResolvedValue(paged([entry({ action: 'SOME_NEW_THING', targetType: null, targetId: null, actorAccountId: null, actorRole: 'SYSTEM' })]))
    const { w } = await mountAt('/admin/activity', AdminActivityView)
    expect(w.find('tbody tr').text()).toContain(t.admin.activity.unknownAction)
  })

  it('a select works at once, an id with Uygula; both start at page 1', async () => {
    api.activity!.mockResolvedValue(paged([entry()]))
    const { w, router } = await mountAt('/admin/activity?page=4', AdminActivityView)
    await w.find('[data-test=f-actorKind]').setValue('USER')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ actorKind: 'USER' })
    await w.find('[data-test=f-targetId]').setValue('  t-9 ')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ actorKind: 'USER', targetId: 't-9' })
  })

  it('no email appears in the log table', async () => {
    api.activity!.mockResolvedValue(paged([entry()]))
    const { w } = await mountAt('/admin/activity', AdminActivityView)
    expect(w.find('table').html()).not.toContain('@')
  })
})
