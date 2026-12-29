import { createRouter, createWebHistory, START_LOCATION } from 'vue-router'
import { isStaleChunkError } from './staleChunk'
import type { RouteRecordRaw } from 'vue-router'
import { nextTick, ref } from 'vue'
import { session } from '@/auth/session'
import { pendingSignup } from '@/auth/pendingSignup'
import { loginLocation, safeReturnPath } from '@/auth/returnPath'
import { twoFactorChallenge } from '@/auth/twoFactor'
import { legalDocs } from '@/legal/legalDocs'

declare module 'vue-router' {
  interface RouteMeta {
    /** Only for logged-out visitors (login, register...). */
    guestOnly?: boolean
    /** Needs a login but not a verified email (the verify page). */
    allowUnverified?: boolean
    /** Anyone can open it without logging in. */
    public?: boolean
    /** Which frame the page sits in. Default: public. */
    layout?: 'public' | 'panel' | 'auth' | 'admin'
    /** Only for ADMIN accounts (the admin panel). UX only: the API checks the role on every request. */
    adminOnly?: boolean
    /** Only for PROVIDER_MANAGER accounts. UX only: the API still decides. */
    providerOnly?: boolean
    /** The user side only (Kurslarım, Başvurularım...): a provider manager is sent to the panel instead. */
    userOnly?: boolean
    /** Design 3.0 (docs/STATUS.md): the page has the navy band, so the site header sits on it in white. Page by page. */
    design3?: boolean
  }
}

/** True while a navigation is waiting (lazy page chunk, guards). Drives the thin loading bar. */
export const navigating = ref(false)

const auth = { layout: 'auth', design3: true } as const
const panel = { layout: 'panel', providerOnly: true, design3: true } as const
const open = { layout: 'public', public: true } as const
const signedIn = { layout: 'public' } as const
const userSide = { layout: 'public', userOnly: true } as const
const admin = { layout: 'admin', adminOnly: true } as const

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { ...auth, guestOnly: true } },
  { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue'), meta: { ...auth, guestOnly: true } },
  {
    path: '/forgot-password',
    name: 'forgotPassword',
    component: () => import('@/views/ForgotPasswordView.vue'),
    meta: { ...auth, guestOnly: true },
  },
  {
    path: '/social-signup',
    name: 'socialSignup',
    component: () => import('@/views/SocialSignupView.vue'),
    meta: { ...auth, guestOnly: true },
  },
  // Second step of an admin sign-in; the challenge is held in memory (without one the guard sends the visitor to /login)
  {
    path: '/login/two-factor',
    name: 'loginTwoFactor',
    component: () => import('@/views/TwoFactorLoginView.vue'),
    meta: { ...auth, guestOnly: true },
  },
  {
    path: '/verify-email',
    name: 'verifyEmail',
    component: () => import('@/views/VerifyEmailView.vue'),
    meta: { ...auth, allowUnverified: true },
  },
  // New versions of the legal texts: a signed-in person accepts them before any other page (the guard sends them here)
  { path: '/legal-update', name: 'legalUpdate', component: () => import('@/views/LegalUpdateView.vue'), meta: auth },

  // Where Apple sign-in for the Android app lands if the app did not open (an App Link normally opens the app); no menu entry
  { path: '/auth/apple/android', name: 'appleAndroidReturn', component: () => import('@/views/AppleAndroidReturnView.vue'), meta: open },

  // Public site
  { path: '/', name: 'home', component: () => import('@/views/HomeView.vue'), meta: { ...open, design3: true } },
  { path: '/kurumlar-icin', name: 'providersHome', component: () => import('@/views/ProvidersHomeView.vue'), meta: { ...open, design3: true } },
  { path: '/courses', name: 'courses', component: () => import('@/views/search/CoursesView.vue'), meta: { ...open, design3: true } },
  { path: '/courses/:id', name: 'course', component: () => import('@/views/search/CourseView.vue'), meta: { ...open, design3: true } },
  // Başvur: signed-out people go to sign-in and come back (the guard); a manager gets a calm note instead of the form (the view)
  { path: '/courses/:id/apply', name: 'courseApply', component: () => import('@/views/applications/ApplyView.vue'), meta: { ...signedIn, design3: true } },
  { path: '/providers/:id', name: 'provider', component: () => import('@/views/search/ProviderView.vue'), meta: { ...open, design3: true } },
  { path: '/my-courses', name: 'myCourses', component: () => import('@/views/myCourses/MyCoursesView.vue'), meta: { ...userSide, design3: true } },
  { path: '/my-courses/join', name: 'myCourseJoin', component: () => import('@/views/myCourses/JoinCourseView.vue'), meta: { ...userSide, design3: true } },
  { path: '/my-courses/:courseId', name: 'myCourse', component: () => import('@/views/myCourses/MyCourseSpaceView.vue'), meta: { ...userSide, design3: true } },
  { path: '/notifications', name: 'notifications', component: () => import('@/views/notifications/NotificationsView.vue'), meta: { ...userSide, design3: true } },
  { path: '/saved', name: 'saved', component: () => import('@/views/search/SavedView.vue'), meta: { ...userSide, design3: true } },
  { path: '/applications', name: 'applications', component: () => import('@/views/applications/MyApplicationsView.vue'), meta: { ...userSide, design3: true } },
  { path: '/applications/:id', name: 'application', component: () => import('@/views/applications/MyApplicationView.vue'), meta: { ...userSide, design3: true } },
  { path: '/messages', name: 'messages', component: () => import('@/views/messages/MessagesView.vue'), meta: { ...userSide, design3: true } },
  { path: '/messages/new', name: 'messageNew', component: () => import('@/views/messages/NewMessageView.vue'), meta: { ...userSide, design3: true } },
  { path: '/messages/:id', name: 'message', component: () => import('@/views/messages/MessagesView.vue'), meta: { ...userSide, design3: true } },
  {
    path: '/account',
    component: () => import('@/views/account/AccountShellView.vue'),
    // Design 3.0: the children inherit design3 (vue-router merges the parents' meta into route.meta)
    meta: { ...signedIn, design3: true },
    children: [
      { path: '', name: 'account', component: () => import('@/views/account/AccountProfileView.vue') },
      { path: 'notifications', name: 'accountNotifications', component: () => import('@/views/account/AccountNotificationsView.vue') },
      { path: 'interests', name: 'accountInterests', component: () => import('@/views/account/AccountInterestsView.vue') },
      { path: 'blocked', name: 'accountBlocked', component: () => import('@/views/account/AccountBlockedView.vue') },
      { path: 'security', name: 'accountSecurity', component: () => import('@/views/account/AccountSecurityView.vue') },
      { path: 'logins', name: 'accountLogins', component: () => import('@/views/account/AccountLoginsView.vue') },
      { path: 'data', name: 'accountData', component: () => import('@/views/account/AccountDataView.vue') },
    ],
  },

  // Legal texts: the address decides the language of the text (addresses match the API's LegalProperties defaults)
  ...legalDocs.map(
    (d): RouteRecordRaw => ({
      path: d.path,
      name: `legal-${d.lang}-${d.versionKey}`,
      component: () => import('@/views/LegalView.vue'),
      props: { file: d.file, lang: d.lang },
      meta: { ...open, design3: true },
    }),
  ),

  // Destek: the address decides the language, as for the legal texts; the Support URL of the App Store
  { path: '/destek', name: 'support', component: () => import('@/views/SupportView.vue'), props: { lang: 'tr' }, meta: { ...open, design3: true } },
  { path: '/en/support', name: 'supportEn', component: () => import('@/views/SupportView.vue'), props: { lang: 'en' }, meta: { ...open, design3: true } },

  // Admin panel (docs/admin-panel.md): every menu tab has its route; the tabs not built yet show the shared "Yakında" page
  { path: '/admin', name: 'admin', component: () => import('@/views/admin/AdminOverviewView.vue'), meta: admin },
  { path: '/admin/two-factor', name: 'adminTwoFactor', component: () => import('@/views/admin/AdminTwoFactorView.vue'), meta: admin },
  { path: '/admin/reports', name: 'adminReports', component: () => import('@/views/admin/AdminReportsView.vue'), meta: admin },
  { path: '/admin/reports/:id', name: 'adminReport', component: () => import('@/views/admin/AdminReportView.vue'), meta: admin },
  { path: '/admin/activity', name: 'adminActivity', component: () => import('@/views/admin/AdminActivityView.vue'), meta: admin },
  { path: '/admin/accounts', name: 'adminAccounts', component: () => import('@/views/admin/AdminAccountsView.vue'), meta: admin },
  { path: '/admin/accounts/:id', name: 'adminAccount', component: () => import('@/views/admin/AdminAccountView.vue'), meta: admin },
  { path: '/admin/providers', name: 'adminProviders', component: () => import('@/views/admin/AdminProvidersView.vue'), meta: admin },
  { path: '/admin/providers/:id', name: 'adminProvider', component: () => import('@/views/admin/AdminProviderView.vue'), meta: admin },
  { path: '/admin/courses', name: 'adminCourses', component: () => import('@/views/admin/AdminCoursesView.vue'), meta: admin },
  { path: '/admin/courses/:id', name: 'adminCourse', component: () => import('@/views/admin/AdminCourseView.vue'), meta: admin },
  { path: '/admin/applications', name: 'adminApplications', component: () => import('@/views/admin/AdminApplicationsView.vue'), meta: admin },
  { path: '/admin/applications/:id', name: 'adminApplication', component: () => import('@/views/admin/AdminApplicationView.vue'), meta: admin },
  { path: '/admin/images', name: 'adminImages', component: () => import('@/views/admin/AdminImagesView.vue'), meta: admin },
  { path: '/admin/memberships', name: 'adminMemberships', component: () => import('@/views/admin/AdminMembershipsView.vue'), meta: admin },
  { path: '/admin/branches', name: 'adminBranches', component: () => import('@/views/admin/AdminBranchesView.vue'), meta: admin },
  { path: '/admin/promotions', name: 'adminPromotions', component: () => import('@/views/admin/AdminPromotionsView.vue'), meta: admin },
  { path: '/admin/promotions/new', name: 'adminPromotionNew', component: () => import('@/views/admin/AdminPromotionView.vue'), meta: admin },
  { path: '/admin/promotions/:id', name: 'adminPromotion', component: () => import('@/views/admin/AdminPromotionView.vue'), meta: admin },

  // Provider panel
  { path: '/panel', name: 'panelOverview', component: () => import('@/views/panel/OverviewView.vue'), meta: panel },
  { path: '/panel/courses', name: 'panelCourses', component: () => import('@/views/panel/CoursesView.vue'), meta: panel },
  // One course: the shell holds the header, the tabs and the shared form; `new` is the same page without a saved course
  {
    path: '/panel/courses/new',
    component: () => import('@/views/panel/CourseShellView.vue'),
    meta: panel,
    children: [
      { path: '', name: 'panelCourseNew', component: () => import('@/views/panel/course/CourseInfoTab.vue') },
      { path: 'schedule', name: 'panelCourseNewSchedule', component: () => import('@/views/panel/course/CourseScheduleTab.vue') },
    ],
  },
  {
    path: '/panel/courses/:id',
    component: () => import('@/views/panel/CourseShellView.vue'),
    meta: panel,
    children: [
      { path: '', name: 'panelCourse', component: () => import('@/views/panel/course/CourseInfoTab.vue') },
      { path: 'schedule', name: 'panelCourseSchedule', component: () => import('@/views/panel/course/CourseScheduleTab.vue') },
      { path: 'applications', name: 'panelCourseApplications', component: () => import('@/views/panel/course/CourseApplicationsTab.vue') },
      { path: 'members', name: 'panelCourseMembers', component: () => import('@/views/panel/course/CourseMembersTab.vue') },
      // Yoklama (docs/tabs/panel-attendance.md); `new` comes before `:sessionId`
      { path: 'attendance', name: 'panelCourseAttendance', component: () => import('@/views/panel/course/CourseAttendanceTab.vue') },
      { path: 'attendance/new', name: 'panelCourseAttendanceNew', component: () => import('@/views/panel/course/CourseAttendanceFormTab.vue') },
      { path: 'attendance/:sessionId', name: 'panelCourseAttendanceSession', component: () => import('@/views/panel/course/CourseAttendanceFormTab.vue') },
      // Aidat (docs/tabs/panel-dues.md); the record page is `:duesId`
      { path: 'dues', name: 'panelCourseDues', component: () => import('@/views/panel/course/CourseDuesTab.vue') },
      { path: 'dues/:duesId', name: 'panelCourseDuesRecord', component: () => import('@/views/panel/course/CourseDuesRecordTab.vue') },
      { path: 'space', name: 'panelCourseSpace', component: () => import('@/views/panel/course/CourseSpaceTab.vue') },
      { path: 'calendar', name: 'panelCourseCalendar', component: () => import('@/views/panel/course/CourseCalendarTab.vue') },
    ],
  },
  // Öğrenciler (club management, docs/tabs/panel-students.md); `new` comes before `:id`
  { path: '/panel/students', name: 'panelStudents', component: () => import('@/views/panel/StudentsView.vue'), meta: panel },
  { path: '/panel/students/new', name: 'panelStudentNew', component: () => import('@/views/panel/StudentNewView.vue'), meta: panel },
  { path: '/panel/students/:id', name: 'panelStudent', component: () => import('@/views/panel/StudentView.vue'), meta: panel },
  // Aidat (club management, docs/tabs/panel-dues.md): totals, the paid courses and the Excel file for all courses
  { path: '/panel/dues', name: 'panelDues', component: () => import('@/views/panel/DuesView.vue'), meta: panel },
  // Malzeme (club management, docs/tabs/panel-equipment.md): the fixed pages (`new`, `import`, `overdue`) come before `:itemId`
  { path: '/panel/equipment', name: 'panelEquipment', component: () => import('@/views/panel/equipment/EquipmentView.vue'), meta: panel },
  { path: '/panel/equipment/new', name: 'panelEquipmentNew', component: () => import('@/views/panel/equipment/EquipmentNewView.vue'), meta: panel },
  { path: '/panel/equipment/import', name: 'panelEquipmentImport', component: () => import('@/views/panel/equipment/EquipmentImportView.vue'), meta: panel },
  { path: '/panel/equipment/overdue', name: 'panelEquipmentOverdue', component: () => import('@/views/panel/equipment/EquipmentOverdueView.vue'), meta: panel },
  { path: '/panel/equipment/:itemId', name: 'panelEquipmentItem', component: () => import('@/views/panel/equipment/EquipmentItemView.vue'), meta: panel },
  { path: '/panel/equipment/:itemId/increase', name: 'panelEquipmentIncrease', component: () => import('@/views/panel/equipment/EquipmentIncreaseView.vue'), meta: panel },
  { path: '/panel/equipment/:itemId/adjust', name: 'panelEquipmentAdjust', component: () => import('@/views/panel/equipment/EquipmentAdjustView.vue'), meta: panel },
  { path: '/panel/equipment/:itemId/give', name: 'panelEquipmentGive', component: () => import('@/views/panel/equipment/EquipmentGiveView.vue'), meta: panel },
  { path: '/panel/equipment/:itemId/loans/:loanId/return', name: 'panelEquipmentReturn', component: () => import('@/views/panel/equipment/EquipmentReturnView.vue'), meta: panel },
  // Başvurular (docs/tabs/panel-applications.md)
  { path: '/panel/applications', name: 'panelApplications', component: () => import('@/views/panel/ApplicationsView.vue'), meta: panel },
  { path: '/panel/applications/:id', name: 'panelApplication', component: () => import('@/views/panel/ApplicationView.vue'), meta: panel },
  { path: '/panel/notifications', name: 'panelNotifications', component: () => import('@/views/notifications/NotificationsView.vue'), meta: panel },
  { path: '/panel/messages', name: 'panelMessages', component: () => import('@/views/messages/MessagesView.vue'), meta: panel },
  { path: '/panel/messages/:id', name: 'panelMessage', component: () => import('@/views/messages/MessagesView.vue'), meta: panel },
  { path: '/panel/help', name: 'panelHelp', component: () => import('@/views/panel/HelpView.vue'), meta: panel },
  { path: '/panel/stats', name: 'panelStats', component: () => import('@/views/panel/StatsView.vue'), meta: panel },
  // Kurum: the provider itself (DESIGN.md section 6 item 12)
  { path: '/panel/provider', name: 'panelProvider', component: () => import('@/views/panel/ProviderInfoView.vue'), meta: panel },
  { path: '/panel/provider/locations', name: 'panelLocations', component: () => import('@/views/panel/LocationsView.vue'), meta: panel },
  { path: '/panel/provider/team', name: 'panelTeam', component: () => import('@/views/panel/TeamView.vue'), meta: panel },
  { path: '/panel/membership', name: 'panelMembership', component: () => import('@/views/panel/MembershipView.vue'), meta: panel },
  { path: '/panel/provider/settings', name: 'panelSettings', component: () => import('@/views/panel/SettingsView.vue'), meta: panel },
  // Old addresses from before the Kurum section
  { path: '/panel/locations', redirect: '/panel/provider/locations' },
  { path: '/panel/team', redirect: '/panel/provider/team' },
  // Üyelik is its own menu item since 2026-12-23 (owner); the old address still opens it.
  { path: '/panel/provider/membership', redirect: '/panel/membership' },
  { path: '/panel/settings', redirect: '/panel/provider/settings' },
  { path: '/panel/new', name: 'panelNew', component: () => import('@/views/panel/ProviderNewView.vue'), meta: panel },
]

// The parts page exists only in development builds.
if (import.meta.env.DEV) {
  routes.push({ path: '/design', name: 'design', component: () => import('@/views/DesignView.vue'), meta: open })
}

routes.push({
  path: '/:pathMatch(.*)*',
  name: 'notFound',
  component: () => import('@/views/NotFoundView.vue'),
  meta: { ...open, design3: true },
})

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? false : { top: 0 }),
})

const openDuringLegalUpdate = (name: unknown): boolean => typeof name === 'string' && (name.startsWith('legal-') || ['support', 'supportEn', 'appleAndroidReturn'].includes(name))

router.beforeEach(async (to) => {
  navigating.value = true
  const loggedIn = session.isAuthenticated.value
  if (to.meta.guestOnly) {
    if (loggedIn) return session.isVerified.value ? '/' : '/verify-email'
    // The sign-up completion page makes no sense without a pending social sign-in.
    if (to.name === 'socialSignup' && !pendingSignup.signupToken) return '/login'
    // Likewise the code page: no held challenge (a reload drops it, it is memory only) means sign in again.
    if (to.name === 'loginTwoFactor' && !twoFactorChallenge.has()) return '/login'
    return true
  }
  // New legal texts first. The texts themselves, Destek and the page an app returns to stay open.
  if (loggedIn && session.isVerified.value) {
    if (!to.meta.public) await session.ensureAccount()
    if (to.name === 'legalUpdate') return session.state.legalUpdateRequired ? true : '/'
    if (session.state.legalUpdateRequired && !openDuringLegalUpdate(to.name)) {
      const back = safeReturnPath(to.fullPath)
      return { path: '/legal-update', query: back && back !== '/' ? { redirect: back } : {} }
    }
  }
  if (to.meta.public) return true
  // A signed-out person is sent to sign-in and back to this page afterwards (only a path inside the site is kept)
  if (!loggedIn) return loginLocation(to.fullPath)
  if (!session.isVerified.value && !to.meta.allowUnverified) return '/verify-email'
  if (session.isVerified.value && to.name === 'verifyEmail') return '/'
  if (to.meta.providerOnly) {
    await session.ensureAccount()
    if (!session.isProviderManager.value) return '/'
  }
  if (to.meta.adminOnly) {
    // Only ADMIN accounts; everyone else goes to the home page (the API answers 403 anyway)
    await session.ensureAccount()
    if (!session.isAdmin.value) return '/'
  }
  if (to.meta.userOnly) {
    await session.ensureAccount()
    // The provider side has its own lists (Başvurular, Mesajlar) in the panel.
    if (session.isProviderManager.value) return to.name === 'messages' || to.name === 'message' ? '/panel/messages' : to.name === 'notifications' ? '/panel/notifications' : '/panel'
  }
  return true
})

router.afterEach((to, from, failure) => {
  navigating.value = false
  // Move focus to the page title after a real page change (not on first load, not for query-only changes).
  if (failure || from === START_LOCATION || to.path === from.path) return
  void nextTick(() => {
    const h1 = document.querySelector<HTMLElement>('main h1')
    if (!h1) return
    if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1')
    h1.focus({ preventScroll: true })
  })
})

// After a deploy, an open tab still asks for the old page files, which no longer exist.
// Load the page fresh instead (the sign-in survives in sessionStorage). Not on the first
// navigation: there public/load-repair.js tries again, a few times only, so a real outage cannot cause a reload loop.
router.onError((error, to, from) => {
  navigating.value = false
  if (!isStaleChunkError(error)) return
  if (from === START_LOCATION) window.dispatchEvent(new Event('kursbul:load-failed'))
  else window.location.assign(to.fullPath)
})
