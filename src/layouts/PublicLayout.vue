<script setup lang="ts">
/** Frame of the public site: header with the wordmark and a few links, content, footer. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import NavLink from '@/components/ui/NavLink.vue'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { session } from '@/auth/session'
import { SUPPORT_EMAIL } from '@/constants'
import { lang, t } from '@/i18n'
import { legalLinks, safeUrl } from '@/legal/legalLinks'

const route = useRoute()
const menuOpen = ref(false)
const accountMenu = ref<HTMLDetailsElement | null>(null)

const loggedIn = session.isAuthenticated

const legal = computed(() => {
  const v = legalLinks.state.versions
  if (!v) return []
  const pick = (text: { urlTr: string; urlEn: string }) => safeUrl(lang.value === 'en' ? text.urlEn : text.urlTr)
  return [
    { label: t.footer.terms, href: pick(v.terms) },
    { label: t.footer.privacy, href: pick(v.privacy) },
    { label: t.footer.cookies, href: pick(v.cookies) },
  ].filter((l): l is { label: string; href: string } => l.href !== null)
})

function closeAccountMenu(): void {
  if (accountMenu.value) accountMenu.value.open = false
}

function onDocumentClick(e: MouseEvent): void {
  const el = accountMenu.value
  if (el?.open && e.target instanceof Node && !el.contains(e.target)) el.open = false
}

function onDocumentKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return
  const el = accountMenu.value
  if (el?.open) {
    el.open = false
    el.querySelector('summary')?.focus()
  } else if (menuOpen.value) {
    menuOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKey)
  void legalLinks.load()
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

async function logout(): Promise<void> {
  closeAccountMenu()
  menuOpen.value = false
  await session.logout()
}
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <RouterLink to="/" class="brand">{{ t.brand }}</RouterLink>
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
            <template v-if="loggedIn">
              <li><NavLink to="/my-courses">{{ t.nav.myCourses }}</NavLink></li>
              <li><NavLink to="/applications">{{ t.nav.applications }}</NavLink></li>
              <li><NavLink to="/messages">{{ t.nav.messages }}</NavLink></li>
            </template>
          </ul>
        </nav>
        <div class="actions">
          <LanguageSwitch />
          <details v-if="loggedIn" ref="accountMenu" class="account">
            <summary>
              <AppIcon name="user" />
              {{ t.nav.account }}
              <AppIcon name="chevron-down" />
            </summary>
            <ul class="account-list" :aria-label="t.a11y.accountMenu">
              <li><NavLink to="/account">{{ t.nav.myAccount }}</NavLink></li>
              <li><NavLink to="/saved">{{ t.nav.saved }}</NavLink></li>
              <li v-if="session.isProviderManager.value"><NavLink to="/panel">{{ t.nav.panel }}</NavLink></li>
              <li><button type="button" @click="logout">{{ t.nav.logout }}</button></li>
            </ul>
          </details>
          <template v-else>
            <RouterLink to="/login" class="btn secondary">{{ t.nav.login }}</RouterLink>
            <RouterLink to="/register" class="btn">{{ t.nav.register }}</RouterLink>
          </template>
        </div>
      </div>
    </div>
  </header>

  <main id="main" tabindex="-1" class="site-main container">
    <div :class="route.meta.wide ? 'page-wide' : 'page'"><slot /></div>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <ul v-if="legal.length" class="footer-links" :aria-label="t.footer.legal">
        <li v-for="l in legal" :key="l.label"><a :href="l.href">{{ l.label }}</a></li>
      </ul>
      <p class="footer-line">
        <span>{{ t.footer.rights }}</span>
        <span>{{ t.footer.support }} <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a></span>
      </p>
    </div>
  </footer>
</template>

<style scoped>
.site-header { border-bottom: 1px solid var(--line); }
.header-inner {
  max-width: var(--w-site);
  margin: 0 auto;
  padding: var(--s2) var(--s4);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2) var(--s5);
}
.brand { text-decoration: none; min-height: var(--target); display: inline-flex; align-items: center; }

.menu-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  min-height: var(--target);
  padding: 0 var(--s3);
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  background: transparent;
  border: 0;
  border-radius: var(--radius);
  cursor: pointer;
}
.menu-toggle:hover { background: var(--sunk); }

/* Narrow: links and account sit in a panel under the header, opened by "Menü" */
.site-menu { display: none; flex-basis: 100%; padding-bottom: var(--s3); }
.site-menu.open { display: block; }
.main-nav ul, .account-list { list-style: none; margin: 0; padding: 0; }
.main-nav :deep(a), .account-list :deep(a), .account-list button {
  display: flex;
  align-items: center;
  min-height: var(--target);
  padding: 0 var(--s2);
  color: var(--ink);
  text-decoration: none;
  font: inherit;
  background: transparent;
  border: 0;
  width: 100%;
  text-align: start;
  cursor: pointer;
}
.main-nav :deep(a:hover), .account-list :deep(a:hover), .account-list button:hover { background: var(--sunk); }
.main-nav :deep(a[aria-current='page']), .account-list :deep(a[aria-current='page']) { color: var(--primary); font-weight: 700; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); padding-top: var(--s2); }

.account summary {
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  min-height: var(--target);
  padding: 0 var(--s3);
  cursor: pointer;
  list-style: none;
  font-weight: 600;
  color: var(--ink);
  border-radius: var(--radius);
}
.account summary:hover, .account[open] summary { background: var(--sunk); }
.account summary::-webkit-details-marker { display: none; }
.account-list { margin-top: var(--s1); }

.site-main { padding-block: var(--s6) var(--s7); width: 100%; }
/* Ordinary pages sit in one centred column; the header and footer keep the full site width */
.page { max-width: var(--w-page); margin-inline: auto; }

.site-footer { border-top: 1px solid var(--line); background: var(--sunk); padding-block: var(--s5); color: var(--muted); }
.footer-inner { display: grid; gap: var(--s3); justify-items: start; }
.footer-links { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s5); list-style: none; margin: 0; padding: 0; }
.footer-links a, .footer-line a { display: inline-flex; align-items: center; min-height: var(--target); }
.footer-line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s5); margin: 0; }

@media (min-width: 900px) {
  .menu-toggle { display: none; }
  .site-menu { display: flex; flex: 1; align-items: center; justify-content: space-between; flex-basis: auto; padding-bottom: 0; }
  .main-nav ul { display: flex; gap: var(--s2); }
  .main-nav :deep(a) { width: auto; padding: 0 var(--s3); }
  .actions { padding-top: 0; position: relative; }
  .account { position: relative; }
  .account-list {
    position: absolute;
    right: 0;
    z-index: 5;
    min-width: var(--w-dropdown);
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: var(--s1);
  }
}
</style>
