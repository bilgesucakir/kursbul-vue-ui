<script setup lang="ts">
/**
 * Frame of the provider panel: the shared site header (Kurs ara, Kurum paneli, language, account),
 * then a left menu (on phones folded behind a "Menü" button, opened as one list) and the content, inside the same site frame (--w-site).
 * Everything the provider adds, edits or deletes is in this menu; the Kurum section holds the provider itself.
 * DESIGN.md section 6 item 12.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useRoute } from 'vue-router'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import NavLink from '@/components/ui/NavLink.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SiteHeader from '@/components/SiteHeader.vue'
import SiteFooter from '@/components/SiteFooter.vue'
import { t } from '@/i18n'
import { applicationCount } from '@/panel/applicationCount'
import { currentProvider } from '@/panel/currentProvider'
import { visibleProviderPages } from '@/panel/permissions'
import type { ProviderPage } from '@/panel/permissions'

const route = useRoute()
const store = currentProvider.state

interface MenuItem {
  to: string
  label: string
  exact?: boolean
  /** A number next to the label: new applications (unread messages come with UI 9). */
  count?: number
}

/** Genel bakış, then the Kurum section (its own item in the template), then the rest. */
const firstItems = computed<MenuItem[]>(() => [{ to: '/panel', label: t.panel.overview, exact: true }])
const restItems = computed<MenuItem[]>(() => [
  { to: '/panel/courses', label: t.panel.courses },
  { to: '/panel/students', label: t.panel.students },
  { to: '/panel/dues', label: t.panel.dues },
  { to: '/panel/equipment', label: t.panel.equipment },
  { to: '/panel/applications', label: t.panel.applications, count: applicationCount.state.unseen || undefined },
  { to: '/panel/messages', label: t.panel.messages },
  { to: '/panel/stats', label: t.panel.stats },
  { to: '/panel/notifications', label: t.notifications.title },
])

/** The Kurum section: the provider itself. Its pages show under it while one of them is open. */
const allProviderItems: { page: ProviderPage; to: string; exact?: boolean }[] = [
  { page: 'info', to: '/panel/provider', exact: true },
  { page: 'locations', to: '/panel/provider/locations' },
  { page: 'team', to: '/panel/provider/team' },
  { page: 'membership', to: '/panel/provider/membership' },
  { page: 'settings', to: '/panel/provider/settings' },
]
/** Ayarlar is hidden from staff (docs/sides/provider.md section 5); the API still decides. */
const providerItems = computed<MenuItem[]>(() => {
  const labels: Record<ProviderPage, string> = {
    info: t.panel.providerInfo,
    locations: t.panel.locations,
    team: t.panel.team,
    membership: t.panel.membership,
    settings: t.panel.settings,
  }
  const visible = visibleProviderPages(currentProvider.role.value)
  return allProviderItems.filter((i) => visible.includes(i.page)).map((i) => ({ to: i.to, exact: i.exact, label: labels[i.page] }))
})
const inProviderSection = computed(() => route.path.startsWith('/panel/provider'))

// Creating the first provider is possible without one, so that page is shown even with an empty list.
const showContent = computed(() => store.status === 'ready' && (store.providers.length > 0 || route.name === 'panelNew'))

onMounted(() => {
  if (store.status === 'idle' || store.status === 'error') void currentProvider.load()
})

// On a narrow screen the menu rows scroll sideways: keep the current page (and the open Kurum link) in view after each navigation.
const menuEl = ref<HTMLElement | null>(null)
/** On phones the menu is folded behind a "Menü" button (one tall list instead of two hidden scrolling rows); it closes after every navigation. */
const menuOpen = ref(false)
watch(() => route.fullPath, () => (menuOpen.value = false))
function revealCurrent(): void {
  menuEl.value?.querySelectorAll<HTMLElement>("a[aria-current='page'], .section-open > a").forEach((a) => a.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }))
}
watch(() => [route.path, store.providers.length], () => void nextTick(revealCurrent), { flush: 'post' })
onMounted(() => void nextTick(revealCurrent))

// The number of new applications is read for the open kurum, and again after every page change (a new one may have come in).
watch(
  () => [currentProvider.current.value?.id ?? null, route.path] as const,
  ([id]) => void applicationCount.refresh(id),
  { immediate: true },
)

/** The logo next to the name; without one, the first letters of the first two words in a tinted square. */
const logoUrl = computed(() => currentProvider.current.value?.logo?.urls.small ?? null)
/** A logo file that does not load (missing on the image host) shows the initials instead of a broken image. */
const logoFailed = ref(false)
watch(logoUrl, () => (logoFailed.value = false))
const initials = computed(() => {
  const words = (currentProvider.current.value?.name ?? '').trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 2)
  return words.map((w) => Array.from(w)[0]).join('').toLocaleUpperCase('tr-TR')
})

function onSelect(e: Event): void {
  currentProvider.select((e.target as HTMLSelectElement).value)
}

</script>

<template>
  <SiteHeader />
  <div class="panel">
    <aside class="side">
      <template v-if="store.providers.length">
        <div class="who">
          <img v-if="logoUrl && !logoFailed" :src="logoUrl" alt="" class="logo" width="40" height="40" decoding="async" @error="logoFailed = true" />
          <span v-else class="logo initials" aria-hidden="true">{{ initials }}</span>
          <div class="who-text">
            <p class="provider-name">{{ currentProvider.current.value?.name }}</p>
            <p v-if="currentProvider.role.value" class="your-role" data-test="your-role">{{ t.provider.roles[currentProvider.role.value] }}</p>
          </div>
        </div>
        <div v-if="store.providers.length > 1" class="switcher">
          <label for="provider-switch" class="provider-label">{{ t.panel.provider }}</label>
          <select id="provider-switch" :value="store.selectedId ?? ''" @change="onSelect">
            <option v-for="p in store.providers" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
        </div>

        <button type="button" class="menu-toggle" data-test="menu-toggle" :aria-expanded="menuOpen" aria-controls="panel-menu" @click="menuOpen = !menuOpen">
          <AppIcon :name="menuOpen ? 'close' : 'menu'" />
          {{ t.panel.menuButton }}
        </button>
        <nav id="panel-menu" ref="menuEl" :aria-label="t.panel.menuLabel" :class="['menu', { open: menuOpen }]">
          <ul>
            <li v-for="item in firstItems" :key="item.to">
              <NavLink :to="item.to" :exact="item.exact">
                <span>{{ item.label }}</span>
                <span class="count-badge">{{ item.count ?? '' }}</span>
              </NavLink>
            </li>
            <li :class="{ 'section-open': inProviderSection }">
              <!-- The open page is marked in the list below, so the section link itself is never "current" -->
              <NavLink to="/panel/provider" :current="false">
                <span>{{ t.panel.providerSection }}</span>
              </NavLink>
              <!-- The Kurum pages: under the Kurum link (on a narrow screen right after it in the same row) -->
              <ul v-if="inProviderSection" class="sub" :aria-label="t.panel.providerSection">
                <li v-for="item in providerItems" :key="item.to">
                  <NavLink :to="item.to" :exact="item.exact">{{ item.label }}</NavLink>
                </li>
              </ul>
            </li>
            <li v-for="item in restItems" :key="item.to">
              <NavLink :to="item.to" :exact="item.exact">
                <span>{{ item.label }}</span>
                <span class="count-badge">{{ item.count ?? '' }}</span>
              </NavLink>
            </li>
          </ul>
        </nav>
      </template>
    </aside>

    <main id="main" tabindex="-1" class="content">
      <SkeletonRows v-if="store.status === 'idle' || store.status === 'loading'" :rows="3" />
      <ErrorState v-else-if="store.status === 'error'" :message="store.error" @retry="currentProvider.load()" />
      <slot v-else-if="showContent" />
      <div v-else>
        <EmptyState :title="t.panel.noProviderTitle" :text="t.panel.noProviderText" :level="1">
          <RouterLink to="/panel/new" class="btn">{{ t.panel.createProvider }}</RouterLink>
        </EmptyState>
      </div>
    </main>
  </div>
  <SiteFooter />
</template>

<style scoped>
.panel { display: grid; grid-template-columns: var(--w-menu) minmax(0, 1fr); width: 100%; max-width: var(--w-site); margin: 0 auto; flex: 1; }
/* No line between the menu and the content: space and the page background separate them */
.side {
  display: flex;
  flex-direction: column;
  gap: var(--s4);
  padding: var(--s5) var(--s4);
}
.who { display: flex; align-items: center; gap: var(--s3); min-width: 0; }
.logo { flex: none; width: var(--size-logo); height: var(--size-logo); border-radius: var(--radius); object-fit: cover; background: var(--surface); }
.logo.initials { display: grid; place-items: center; background: var(--primary-soft); color: var(--primary-text); font-weight: var(--fw-strong); font-size: var(--fs-small); }
.who-text { min-width: 0; }
.provider-name { margin: 0; font-weight: var(--fw-strong); line-height: 1.25; overflow-wrap: anywhere; }
.your-role { margin: var(--s0) 0 0; font-size: var(--fs-small); color: var(--faint); }
.provider-label { display: block; font-size: var(--fs-small); color: var(--muted); margin-bottom: var(--s1); }
.switcher select { width: 100%; }
.menu ul { list-style: none; margin: 0; padding: 0; }
.menu :deep(a) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2);
  min-height: var(--target);
  padding: 0 var(--s3);
  border-radius: var(--radius);
  color: var(--ink);
  text-decoration: none;
}
.menu :deep(a:hover) { background: var(--surface); text-decoration: none; color: var(--ink); }
.menu :deep(a[aria-current='page']) { background: var(--primary-soft); color: var(--primary-text); font-weight: var(--fw-strong); }
.section-open > :deep(a) { font-weight: var(--fw-strong); color: var(--primary-text); }
/* The pages under Kurum sit together on a slightly greyer block, so it is clear they belong to Kurum (no line, no border) */
.sub { margin: var(--s1) 0 0 var(--s3); padding: var(--s1); background: var(--field); border-radius: var(--card-radius); }
.sub :deep(a) { min-height: calc(var(--target) - var(--s2)); font-size: var(--fs-small); color: var(--muted); }
/* A small round badge; empty when there is nothing to count */
.count-badge:empty { display: none; }
.content { padding: var(--s5) var(--s5) var(--s7); min-width: 0; }

@media (max-width: 959px) {
  .panel { grid-template-columns: minmax(0, 1fr); min-height: 0; align-content: start; } /* a short page must not stretch the rows (it opened big gaps around the name block) */
  .side { flex-direction: row; flex-wrap: wrap; align-items: center; min-width: 0; padding-bottom: var(--s2); }
  .who { flex: 1 1 var(--w-col-s); }
  .switcher { flex: 1 1 100%; order: 2; }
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
  /* Folded by default; opened it is one list, the Kurum pages indented under Kurum */
  .menu { display: none; flex-basis: 100%; order: 3; min-width: 0; }
  .menu.open { display: block; }
  .content { padding-inline: var(--s4); }
}
/* Phones: the kurum name block hugs the site header, and the page title hugs the block (owner, 2026-12-18) */
@media (max-width: 599px) {
  .side { padding: 0 var(--s4); gap: var(--s2); }
  .content { padding-top: var(--s5); }
}
@media (min-width: 960px) {
  .menu-toggle { display: none; }
}
</style>
