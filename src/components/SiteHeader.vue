<script setup lang="ts">
/**
 * The one site header, on public pages and in the provider panel: wordmark, Kurs ara, the side's links,
 * the bell and the account menu. The language switch is in the footer for signed-out visitors; a signed-in person sets the language and the theme
 * in Profilim, Görünüm. On a phone the open menu is a raised panel with its items at the right. A provider manager sees "Kurum paneli" and the "Kurumlar / için" lockup.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import NavLink from '@/components/ui/NavLink.vue'
import { session } from '@/auth/session'
import { unread, useUnreadNotifications } from '@/composables/useUnreadNotifications'
import { t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const menuOpen = ref(false)
const accountMenu = ref<HTMLDetailsElement | null>(null)

const loggedIn = session.isAuthenticated
const initials = session.initials
const isManager = computed(() => loggedIn.value && session.isProviderManager.value)
// Admins get the entry "Yönetim paneli" in the account menu and a small "Admin" label next to the wordmark inside the admin panel.
const isAdmin = computed(() => loggedIn.value && session.isAdmin.value)
/** Design 3.0 (route meta design3): the header sits on the navy band, white on navy, with the bigger wordmark. */
const d3 = computed(() => route.meta.design3 === true)
const inAdmin = computed(() => route.path === '/admin' || route.path.startsWith('/admin/'))
// The bell: any signed-in, verified account; its count is kept by the composable (sign-in, route change, every 60 s).
const showBell = computed(() => loggedIn.value && session.isVerified.value)
const bellTo = computed(() => (isManager.value ? '/panel/notifications' : '/notifications'))
const bellCount = computed(() => unread.state.count)
const bellBadge = computed(() => (bellCount.value > 99 ? '99+' : String(bellCount.value)))
useUnreadNotifications()
// The panel routes are flat, so mark "Kurum paneli" on every page under /panel.
const inPanel = computed(() => route.path === '/panel' || route.path.startsWith('/panel/'))
function closeAccountMenu(): void {
  if (accountMenu.value) accountMenu.value.open = false
}

function onDocumentClick(e: MouseEvent): void {
  const el = accountMenu.value
  if (el?.open && !folded() && e.target instanceof Node && !el.contains(e.target)) el.open = false // folded: the list belongs to the Menü panel, which closes it
}

function onDocumentKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return
  const el = accountMenu.value
  if (el?.open && !folded()) {
    el.open = false
    el.querySelector('summary')?.focus()
  } else if (menuOpen.value) {
    menuOpen.value = false
  }
}

/** Below 960px the links fold into the Menü panel. */
function folded(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 959px)').matches
}

// In the folded menu there is no "Hesap" button: Profilim, Çıkış yap… are listed right in the panel (owner, 2026-12-18), so the account list opens with it.
watch(menuOpen, (open) => {
  const el = accountMenu.value
  if (el && folded()) el.open = open
})

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKey)
})

// Both menus close after every navigation.
watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
    closeAccountMenu()
  },
)

/** After logging out, always land on the home page (not on the page that was open). */
async function logout(): Promise<void> {
  closeAccountMenu()
  menuOpen.value = false
  await session.logout()
  await router.replace('/')
}
</script>

<template>
<header :class="['site-header', { d3, 'd3-band': d3 }]" :data-design3="d3 ? 'true' : undefined">
  <div class="header-inner">
    <!-- For a provider manager the wordmark carries "Kurumlar / için" on two lines: one lockup -->
    <RouterLink to="/" class="brand">
      <span :aria-label="t.brand">{{ t.brand.slice(0, -3) }}<span class="brand-accent">{{ t.brand.slice(-3) }}</span></span>
      <span v-if="isManager" class="side-tag"><span>{{ t.panel.brandTagTop }}</span> <span>{{ t.panel.brandTagBottom }}</span></span>
      <span v-else-if="inAdmin" class="side-tag" data-test="admin-tag">{{ t.admin.brandTag }}</span>
    </RouterLink>
    <!-- The bell stays outside the folded menu so it is one tap away on a phone -->
    <RouterLink v-if="showBell" v-slot="{ href, navigate }" :to="bellTo" custom>
      <a
        :href="href"
        class="bell"
        :aria-label="t.notifications.bell(bellCount)"
        :aria-current="route.path === bellTo ? 'page' : undefined"
        data-test="bell"
        @click="navigate"
      >
        <AppIcon name="bell" />
        <span v-if="bellCount > 0" class="badge" aria-hidden="true" data-test="bell-count">{{ bellBadge }}</span>
      </a>
    </RouterLink>
    <button
      type="button"
      class="menu-toggle"
      :aria-expanded="menuOpen"
      aria-controls="site-menu"
      @click="menuOpen = !menuOpen"
    >
      <AppIcon :name="menuOpen ? 'close' : 'menu'" />
      {{ t.nav.menu }}
    </button>
    <div id="site-menu" :class="['site-menu', { open: menuOpen }]">
      <nav :aria-label="t.a11y.mainNav" class="main-nav">
        <ul>
          <li><NavLink to="/courses">{{ t.nav.search }}</NavLink></li>
          <!-- The account type decides the side: managers get the panel, users their own lists -->
          <li v-if="isManager"><NavLink to="/panel" :current="inPanel">{{ t.nav.panel }}</NavLink></li>
          <template v-else-if="loggedIn">
            <li><NavLink to="/my-courses">{{ t.nav.myCourses }}</NavLink></li>
            <li><NavLink to="/applications">{{ t.nav.applications }}</NavLink></li>
            <li><NavLink to="/messages">{{ t.nav.messages }}</NavLink></li>
          </template>
        </ul>
      </nav>
      <div class="actions">
        <details v-if="loggedIn" ref="accountMenu" class="account">
          <summary>
            <span class="avatar" aria-hidden="true">
              <template v-if="initials">{{ initials }}</template>
              <AppIcon v-else name="user" />
            </span>
            {{ t.nav.account }}
          </summary>
          <ul class="account-list" :aria-label="t.a11y.accountMenu">
            <li><NavLink to="/account">{{ t.nav.myAccount }}</NavLink></li>
            <li v-if="!isManager"><NavLink to="/saved">{{ t.nav.saved }}</NavLink></li>
            <li v-if="isAdmin"><NavLink to="/admin" :current="inAdmin" data-test="admin-entry">{{ t.admin.entry }}</NavLink></li>
            <li><button type="button" @click="logout">{{ t.nav.logout }}</button></li>
          </ul>
        </details>
        <template v-else>
          <!-- Signed out: a plain link and one small button, light enough not to compete with the wordmark -->
          <RouterLink to="/login" class="btn quiet" data-test="login-link">{{ t.nav.login }}</RouterLink>
          <RouterLink to="/register" class="btn" data-test="register-link">{{ t.nav.register }}</RouterLink>
        </template>
      </div>
    </div>
  </div>
</header>
</template>

<style scoped>
/* No line under the header: the page background and space do the separating */
.header-inner {
  max-width: var(--w-site);
  margin: 0 auto;
  padding: var(--s3) var(--s4);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2) var(--s3);
  position: relative;
}
.brand { text-decoration: none; min-height: var(--target); display: inline-flex; align-items: center; gap: var(--s2); }
.brand:hover { text-decoration: none; color: var(--ink); }
/* Two short lines, together about the wordmark's height, in the same colour: it reads as one name */
.side-tag {
  display: inline-flex;
  flex-direction: column;
  font-size: var(--fs-tag);
  font-weight: var(--fw-strong);
  line-height: 0.95;
  letter-spacing: 0;
  color: var(--primary-text);
}

.menu-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  min-height: var(--target);
  padding: 0 var(--s3);
  font: inherit;
  font-weight: var(--fw-label);
  color: var(--ink);
  background: var(--surface);
  border: 0;
  border-radius: var(--radius);
  cursor: pointer;
}
.menu-toggle:hover { background: var(--sunk); }

/* The bell: icon with a count badge, always visible (outside the folded menu). On a phone it sits next to Menü. */
.bell {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: var(--target);
  height: var(--target);
  margin-inline-start: auto;
  color: var(--ink);
  border-radius: var(--radius-pill);
  text-decoration: none;
}
.bell:hover { background: var(--surface); text-decoration: none; color: var(--ink); }
.bell[aria-current='page'] { background: var(--primary-soft); color: var(--primary-text); }
.badge {
  position: absolute;
  top: var(--s0);
  inset-inline-end: 0;
  min-width: var(--size-count);
  padding: 0 var(--s1);
  font-size: var(--fs-small);
  font-weight: var(--fw-strong);
  line-height: var(--size-count);
  text-align: center;
  font-variant-numeric: tabular-nums;
  color: var(--on-primary);
  background: var(--primary);
  border-radius: var(--radius-pill);
}

/* Narrow: links and account sit in a panel under the header, opened by "Menü" */
.site-menu { display: none; flex-basis: 100%; padding-bottom: var(--s3); }
/* Open on a phone: a narrow raised panel dropping down under the Menü button at the right, items left-aligned inside it (owner, 2026-12-18) */
.site-menu.open {
  display: block; position: absolute; top: 100%; inset-inline-end: var(--s4); z-index: 20;
  width: min(calc(100% - var(--s4) * 2), var(--w-col-s));
  padding: var(--s2); background: var(--raised); border-radius: var(--card-radius); box-shadow: var(--shadow-pop);
}
.main-nav :deep(a), .account-list :deep(a), .account-list button { justify-content: flex-start; }
.actions { justify-content: flex-start; }
.account { width: 100%; }
.account summary { width: fit-content; }
.main-nav ul, .account-list { list-style: none; margin: 0; padding: 0; }
.main-nav :deep(a), .account-list :deep(a), .account-list button {
  display: flex;
  align-items: center;
  min-height: var(--target);
  padding: 0 var(--s3);
  color: var(--muted);
  font-weight: var(--fw-label);
  text-decoration: none;
  font: inherit;
  background: transparent;
  border: 0;
  border-radius: var(--radius);
  width: 100%;
  text-align: start;
  cursor: pointer;
}
.main-nav :deep(a:hover), .account-list :deep(a:hover), .account-list button:hover { background: var(--surface); color: var(--ink); text-decoration: none; }
.main-nav :deep(a[aria-current='page']), .account-list :deep(a[aria-current='page']) { background: var(--surface); color: var(--ink); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1); padding-top: var(--s2); }

/* Account button: a round initials avatar and the word, no border */
.account summary {
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  min-height: var(--target);
  padding: var(--s1) var(--s3) var(--s1) var(--s1);
  cursor: pointer;
  list-style: none;
  font-weight: var(--fw-label);
  color: var(--ink);
  background: var(--surface);
  border-radius: var(--radius-pill);
}
.account summary:hover, .account[open] summary { background: var(--sunk); }
.account summary::-webkit-details-marker { display: none; }
.avatar {
  display: inline-grid;
  place-items: center;
  width: var(--size-avatar);
  height: var(--size-avatar);
  border-radius: 50%;
  background: var(--primary-soft);
  color: var(--primary-text);
  font-size: var(--fs-small);
  font-weight: var(--fw-strong);
}
.account-list { margin-top: var(--s1); }

/* In the folded phone menu Hesap is a plain text item, no initials circle (owner, 2026-12-18); the header row on wide screens keeps it */
.account .avatar { display: none; }
.account summary { display: none; } /* folded menu: the account links are listed directly, no Hesap button */
.account-list { margin-top: 0; }
@media (min-width: 960px) {
  .account .avatar { display: inline-grid; }
  .account summary { display: inline-flex; }
  .account-list { margin-top: var(--s1); }
  .menu-toggle { display: none; }
  .site-menu.open { position: static; width: auto; padding: 0; background: none; box-shadow: none; border-radius: 0; }
  .main-nav :deep(a), .account-list :deep(a), .account-list button { justify-content: flex-start; text-align: start; }
  .actions { justify-content: flex-start; }
  .account { width: auto; }
  .account summary { width: auto; margin-inline-start: 0; }
  /* The menu and its actions dissolve into the header row, so the bell (outside the folded menu on phones) can sit between the links and the account: links, bell, Hesap */
  .header-inner { gap: 0 var(--s1); }
  .brand { margin-inline-end: auto; }
  .site-menu, .site-menu.open, .actions { display: contents; }
  .main-nav { order: 1; } /* one gap (--s1) between every item: links, bell, Hesap */
  .bell { order: 2; margin-inline-start: 0; }
  .account, .actions > a { order: 3; }
  .main-nav ul { display: flex; gap: var(--s1); }
  .main-nav :deep(a) { width: auto; }
  .account { position: relative; }
  .account-list {
    position: absolute;
    right: 0;
    z-index: 5;
    min-width: var(--w-dropdown);
    background: var(--raised);
    border-radius: var(--card-radius);
    box-shadow: var(--shadow-pop);
    padding: var(--s2);
  }
  .account-list :deep(a:hover), .account-list button:hover { background: var(--sunk); }
  .account-list :deep(a[aria-current='page']) { background: var(--primary-soft); color: var(--primary-text); }
}
/* Design 3.0, the folded phone menu: a rounded card with a blue bar on top, pill rows, the current page blue, Çıkış yap in red (owner, 2026-12-19) */
@media (max-width: 959px) {
  .d3 .site-menu.open { padding: var(--s2); background: var(--d3-surface); color: var(--ink); border-radius: var(--d3-radius-card); border-top: var(--d3-h-bar) solid var(--d3-action); }
  .d3 .site-menu.open .main-nav :deep(a), .d3 .site-menu.open .account-list :deep(a), .d3 .site-menu.open .account-list button { border-radius: var(--radius-pill); color: var(--ink); font-weight: 700; }
  .d3 .site-menu.open .main-nav :deep(a:hover), .d3 .site-menu.open .account-list :deep(a:hover), .d3 .site-menu.open .account-list button:hover { background: var(--d3-action-soft); color: var(--primary-text); }
  .d3 .site-menu.open .main-nav :deep(a[aria-current='page']), .d3 .site-menu.open .account-list :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); }
  .d3 .site-menu.open .account-list li:last-child button { color: var(--d3-saved); }
  .d3 .site-menu.open .account-list li:last-child button:hover { background: color-mix(in srgb, var(--d3-saved) 14%, transparent); color: var(--d3-saved); }
  /* Signed out: one row each under Kurs ara (owner, 2026-12-23): Giriş yap is a menu row like the links, Kayıt ol the full-width blue Design 3.0 button */
  .d3 .site-menu.open .actions { flex-direction: column; align-items: stretch; gap: var(--s1); padding-top: var(--s1); }
  .d3 .site-menu.open .actions > .btn { width: 100%; min-height: var(--target); border-radius: var(--radius-pill); font-weight: 700; }
  .d3 .site-menu.open .actions > .btn.quiet { justify-content: flex-start; padding: 0 var(--s3); background: transparent; color: var(--ink); }
  .d3 .site-menu.open .actions > .btn.quiet:hover { background: var(--d3-action-soft); color: var(--primary-text); }
  .d3 .site-menu.open .actions > .btn:not(.quiet) { background: var(--d3-action); color: var(--d3-on-action); }
  .d3 .site-menu.open .actions > .btn:not(.quiet):hover { background: var(--d3-action-hover); color: var(--d3-on-action); }
}
/* Design 3.0: on the navy band. White links, a bigger two-colour wordmark ("kurs" white, "bul" sky blue). Values: tokens.css --d3-*. */
.d3 { background: var(--d3-band); color: var(--d3-on-band); }
.d3 .brand { font-size: var(--d3-brand); font-weight: 900; line-height: 1; letter-spacing: var(--d3-ls-h1); color: var(--d3-on-band); }
.d3 .brand:hover { color: var(--d3-on-band); }
.d3 .brand-accent { color: var(--d3-type-education); }
.d3 .side-tag { color: var(--d3-on-band-soft); }
.d3 .bell { color: var(--d3-on-band); }
.d3 .bell:hover { background: var(--d3-glass-hover); color: var(--d3-on-band); }
.d3 .bell[aria-current='page'] { background: var(--d3-on-band); color: var(--d3-band); }
.d3 .badge { background: var(--d3-type-art); color: var(--d3-on-type); }
.d3 .menu-toggle { background: var(--d3-glass); color: var(--d3-on-band); border-radius: var(--radius-pill); }
.d3 .menu-toggle:hover { background: var(--d3-glass-hover); }
@media (max-width: 599px) {
  .d3 .brand { font-size: var(--d3-brand-phone); }
}
@media (min-width: 960px) {
  .d3 .main-nav :deep(a) { color: var(--d3-on-band); font-weight: 700; border-radius: var(--radius-pill); }
  .d3 .main-nav :deep(a:hover) { background: var(--d3-glass-hover); color: var(--d3-on-band); }
  .d3 .main-nav :deep(a[aria-current='page']) { background: var(--d3-on-band); color: var(--d3-band); }
  .d3 .actions > .btn.quiet { color: var(--d3-on-band); }
  .d3 .actions > .btn.quiet:hover { background: var(--d3-glass-hover); color: var(--d3-on-band); }
  .d3 .actions > .btn:not(.quiet), .d3 .actions > .btn:not(.quiet):hover { background: var(--d3-on-band); color: var(--d3-band); }
  .d3 .account summary { background: var(--d3-glass); color: var(--d3-on-band); }
  .d3 .account summary:hover, .d3 .account[open] summary { background: var(--d3-glass-hover); }
  .d3 .avatar { background: var(--d3-on-band); color: var(--d3-band); }
  /* the Hesap drop-down: a Design 3.0 card, pill rows, blue when hovered or current, Çıkış yap in red (owner, 2026-12-18) */
  .d3 .account-list { top: calc(100% + var(--s2)); padding: var(--s2); background: var(--d3-surface); color: var(--ink); border-radius: var(--d3-radius-card); border-top: var(--d3-h-bar) solid var(--d3-action); }
  .d3 .account-list :deep(a), .d3 .account-list button { border-radius: var(--radius-pill); color: var(--ink); font-weight: 700; }
  .d3 .account-list :deep(a:hover), .d3 .account-list button:hover { background: var(--d3-action-soft); color: var(--primary-text); }
  .d3 .account-list :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); }
  .d3 .account-list li:last-child button { color: var(--d3-saved); }
  .d3 .account-list li:last-child button:hover { background: color-mix(in srgb, var(--d3-saved) 14%, transparent); color: var(--d3-saved); }
}
</style>
