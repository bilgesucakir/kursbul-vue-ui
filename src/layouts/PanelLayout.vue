<script setup lang="ts">
/**
 * Frame of the provider panel: the shared site header (Kurs ara, Kurum paneli, language, account),
 * then a left menu (on narrow screens one horizontally scrollable row, plus a second row for the Kurum pages) and the content, inside the same site frame (--w-site).
 * Everything the provider adds, edits or deletes is in this menu; the Kurum section holds the provider itself.
 * DESIGN.md section 6 item 12.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import NavLink from '@/components/ui/NavLink.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SiteHeader from '@/components/SiteHeader.vue'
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

        <nav ref="menuEl" :aria-label="t.panel.menuLabel" class="menu">
          <ul>
            <li v-for="item in firstItems" :key="item.to">
              <NavLink :to="item.to" :exact="item.exact">
                <span>{{ item.label }}</span>
                <span class="count">{{ item.count ?? '' }}</span>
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
                <span class="count">{{ item.count ?? '' }}</span>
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
.logo { flex: none; width: 40px; height: 40px; border-radius: var(--radius); object-fit: cover; background: var(--surface); }
.logo.initials { display: grid; place-items: center; background: var(--primary-soft); color: var(--primary-text); font-weight: 700; font-size: var(--fs-small); }
.who-text { min-width: 0; }
.provider-name { margin: 0; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.your-role { margin: 2px 0 0; font-size: var(--fs-small); color: var(--faint); }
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
.menu :deep(a[aria-current='page']) { background: var(--primary-soft); color: var(--primary-text); font-weight: 700; }
.section-open > :deep(a) { font-weight: 700; color: var(--primary-text); }
/* The pages under Kurum sit together on a slightly greyer block, so it is clear they belong to Kurum (no line, no border) */
.sub { margin: var(--s1) 0 0 var(--s3); padding: var(--s1); background: var(--field); border-radius: var(--radius-card); }
.sub :deep(a) { min-height: calc(var(--target) - var(--s2)); font-size: var(--fs-small); color: var(--muted); }
/* A small round badge; empty when there is nothing to count */
.count { min-width: 1.4rem; height: 1.4rem; padding: 0 6px; display: inline-grid; place-items: center; border-radius: var(--radius-pill); background: var(--primary); color: var(--on-primary); font-size: 0.75rem; font-weight: 700; }
.count:empty { display: none; }
.content { padding: var(--s5) var(--s5) var(--s7); min-width: 0; }

@media (max-width: 899px) {
  .panel { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .side { flex-direction: row; flex-wrap: wrap; align-items: center; min-width: 0; padding-bottom: var(--s2); }
  .menu { flex-basis: 100%; order: 3; min-width: 0; }
  /* Each tab row is one line that scrolls sideways when it is too wide; no wrapping, no fade */
  .menu ul { display: flex; flex-wrap: nowrap; gap: var(--s1); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; }
  .menu li { flex: none; }
  .menu :deep(a) { white-space: nowrap; }
  /* The ring sits inside the tab: the scrolling row would clip one outside it */
  .menu :deep(a:focus-visible) { outline-offset: -3px; }
  /* The Kurum item gives way, so its link and its pages are items of the one scrolling row */
  .section-open { display: contents; }
  .menu .sub { overflow: visible; margin: 0 var(--s1); padding: 0 var(--s1); }
  .sub :deep(a) { min-height: var(--target); }
  .content { padding-inline: var(--s4); }
}
</style>
