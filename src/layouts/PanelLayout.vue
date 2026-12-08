<script setup lang="ts">
/**
 * Frame of the provider panel: the shared site header (Kurs ara, Kurum paneli, language, account),
 * then a left menu (on narrow screens one horizontally scrollable row, plus a second row for the Kurum pages) and the content, inside the same 960px frame.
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

const items = computed<MenuItem[]>(() => [
  { to: '/panel', label: t.panel.overview, exact: true },
  { to: '/panel/courses', label: t.panel.courses },
  { to: '/panel/students', label: t.panel.students },
  { to: '/panel/dues', label: t.panel.dues },
  { to: '/panel/equipment', label: t.panel.equipment },
  { to: '/panel/applications', label: t.panel.applications, count: applicationCount.state.unseen || undefined },
  { to: '/panel/messages', label: t.panel.messages },
  { to: '/panel/stats', label: t.panel.stats },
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

function onSelect(e: Event): void {
  currentProvider.select((e.target as HTMLSelectElement).value)
}

</script>

<template>
  <SiteHeader />
  <div class="panel">
    <aside class="side">
      <template v-if="store.providers.length">
        <p v-if="store.providers.length === 1" class="provider-name">{{ currentProvider.current.value?.name }}</p>
        <div v-else class="switcher">
          <label for="provider-switch" class="provider-label">{{ t.panel.provider }}</label>
          <select id="provider-switch" :value="store.selectedId ?? ''" @change="onSelect">
            <option v-for="p in store.providers" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
        </div>

        <p v-if="currentProvider.role.value" class="your-role" data-test="your-role">
          {{ t.panel.yourRole }} <strong>{{ t.provider.roles[currentProvider.role.value] }}</strong>
        </p>

        <nav ref="menuEl" :aria-label="t.panel.menuLabel" class="menu">
          <ul>
            <li v-for="item in items" :key="item.to">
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
            </li>
          </ul>
          <!-- The Kurum pages: under the Kurum link on a wide screen, a row of their own on a narrow one -->
          <ul v-if="inProviderSection" class="sub" :aria-label="t.panel.providerSection">
            <li v-for="item in providerItems" :key="item.to">
              <NavLink :to="item.to" :exact="item.exact">{{ item.label }}</NavLink>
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
.side {
  display: flex;
  flex-direction: column;
  gap: var(--s3);
  padding: var(--s5) var(--s4);
  border-inline-end: 1px solid var(--line);
}
.provider-name { margin: 0; font-weight: 700; overflow-wrap: anywhere; }
.your-role { margin: calc(-1 * var(--s2)) 0 0; font-size: var(--fs-small); color: var(--muted); }
.provider-label { display: block; font-size: var(--fs-small); color: var(--muted); margin-bottom: var(--s1); }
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
.menu :deep(a:hover) { background: var(--bg); }
.menu :deep(a[aria-current='page']) { background: var(--primary-soft); color: var(--primary); font-weight: 700; }
.section-open > :deep(a) { font-weight: 700; color: var(--primary); }
.sub { margin-top: var(--s1); padding-inline-start: var(--s4); }
.sub :deep(a) { min-height: calc(var(--target) - var(--s2)); font-size: var(--fs-small); color: var(--muted); }
.count { min-width: var(--s5); text-align: end; font-size: var(--fs-small); }
.content { padding: var(--s5) var(--s5) var(--s7); min-width: 0; }

@media (max-width: 899px) {
  .panel { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .side { flex-direction: row; flex-wrap: wrap; align-items: center; border-inline-end: 0; border-bottom: 1px solid var(--line); min-width: 0; }
  .menu { flex-basis: 100%; order: 3; min-width: 0; }
  /* Each tab row is one line that scrolls sideways when it is too wide; no wrapping, no fade */
  .menu ul { display: flex; flex-wrap: nowrap; gap: var(--s1); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; }
  .menu li { flex: none; }
  .menu :deep(a) { white-space: nowrap; }
  /* The ring sits inside the tab: the scrolling row would clip one outside it */
  .menu :deep(a:focus-visible) { outline-offset: -3px; }
  .count:empty { display: none; }
  .sub { margin-top: var(--s1); padding-inline-start: 0; }
  .sub :deep(a) { min-height: var(--target); }
  .content { padding-inline: var(--s4); }
}
</style>
