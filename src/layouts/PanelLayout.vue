<script setup lang="ts">
/**
 * Frame of the provider panel: the shared site header (Kurs ara, Kurum paneli, language, account),
 * then a left menu (a wrapping row on narrow screens) and the content, inside the same 960px frame.
 * Everything the provider adds, edits or deletes is in this menu; the Kurum section holds the provider itself.
 * DESIGN.md section 6 item 12.
 */
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import NavLink from '@/components/ui/NavLink.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SiteHeader from '@/components/SiteHeader.vue'
import { t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'

const route = useRoute()
const store = currentProvider.state

interface MenuItem {
  to: string
  label: string
  exact?: boolean
  /** Reserved for a number next to the label (new applications, unread messages). Nothing fills it yet. */
  count?: number
}

const items = computed<MenuItem[]>(() => [
  { to: '/panel', label: t.panel.overview, exact: true },
  { to: '/panel/courses', label: t.panel.courses },
  { to: '/panel/applications', label: t.panel.applications },
  { to: '/panel/messages', label: t.panel.messages },
  { to: '/panel/stats', label: t.panel.stats },
])

/** The Kurum section: the provider itself. Its pages show under it while one of them is open. */
const providerItems = computed<MenuItem[]>(() => [
  { to: '/panel/provider', label: t.panel.providerInfo, exact: true },
  { to: '/panel/provider/locations', label: t.panel.locations },
  { to: '/panel/provider/team', label: t.panel.team },
  { to: '/panel/provider/membership', label: t.panel.membership },
  { to: '/panel/provider/settings', label: t.panel.settings },
])
const inProviderSection = computed(() => route.path.startsWith('/panel/provider'))

// Creating the first provider is possible without one, so that page is shown even with an empty list.
const showContent = computed(() => store.status === 'ready' && (store.providers.length > 0 || route.name === 'panelNew'))

onMounted(() => {
  if (store.status === 'idle' || store.status === 'error') void currentProvider.load()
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
        <p v-if="store.providers.length === 1" class="provider-name">{{ currentProvider.current.value?.name }}</p>
        <div v-else class="switcher">
          <label for="provider-switch" class="provider-label">{{ t.panel.provider }}</label>
          <select id="provider-switch" :value="store.selectedId ?? ''" @change="onSelect">
            <option v-for="p in store.providers" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
        </div>

        <nav :aria-label="t.panel.menuLabel" class="menu">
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
              <ul v-if="inProviderSection" class="sub">
                <li v-for="item in providerItems" :key="item.to">
                  <NavLink :to="item.to" :exact="item.exact">{{ item.label }}</NavLink>
                </li>
              </ul>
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
  .panel { grid-template-columns: 1fr; min-height: 0; }
  .side { flex-direction: row; flex-wrap: wrap; align-items: center; border-inline-end: 0; border-bottom: 1px solid var(--line); }
  .menu ul { display: flex; flex-wrap: wrap; gap: var(--s1); }
  .menu { flex-basis: 100%; order: 3; }
  .sub { flex-basis: 100%; display: flex; flex-wrap: wrap; gap: var(--s1); padding-inline-start: 0; }
  .content { padding-inline: var(--s4); }
}
</style>
