<script setup lang="ts">
/**
 * Frame of the provider panel: the shared site header (Kurs ara, Kurum paneli, language, account),
 * then a left menu (on phones folded behind a "Menü" button, opened as one list) and the content, inside the same site frame (--w-site).
 * Everything the provider adds, edits or deletes is in this menu; the Kurum section holds the provider itself.
 * Design 3.0, quiet: the frame is .d3-theme .d3-quiet (colours of Design 3.0, calmer shapes), so every shared piece inside takes them; the menu is one
 * navy card with the current page in blue.
 * DESIGN.md section 6 item 12.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import { useRoute, useRouter } from 'vue-router'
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
import { planAccess } from '@/panel/planAccess'
import type { ProviderPage } from '@/panel/permissions'

const route = useRoute()
const router = useRouter()
const store = currentProvider.state

interface MenuItem {
  to: string
  label: string
  /** The small icon before the label; its colour is one of the five type colours (the current page's icon turns white with the blue). */
  icon?: IconName
  tone?: 'sports' | 'art' | 'music' | 'crafts' | 'education'
  exact?: boolean
  /** The page's route name, when the plan can hide it (planAccess). */
  page?: string
  /** A number next to the label: new applications (unread messages come with UI 9). */
  count?: number
}

/** Genel bakış, then the Kurum section (its own item in the template), then the rest. */
const firstItems = computed<MenuItem[]>(() => [{ to: '/panel', label: t.panel.overview, exact: true, icon: 'circle-dot', tone: 'education' }])
/** Öğrenciler, Aidat and Malzeme are Pro pages: a Başlangıç kurum does not see them (planAccess, owner 2026-12-23). */
const restItems = computed<MenuItem[]>(() => ([
  { to: '/panel/courses', label: t.panel.courses, icon: 'list', tone: 'music' },
  { to: '/panel/students', label: t.panel.students, icon: 'user', tone: 'sports', page: 'panelStudents' },
  { to: '/panel/dues', label: t.panel.dues, icon: 'tag', tone: 'art', page: 'panelDues' },
  { to: '/panel/equipment', label: t.panel.equipment, icon: 'bookmark', tone: 'crafts', page: 'panelEquipment' },
  { to: '/panel/applications', label: t.panel.applications, icon: 'apply', tone: 'education', count: applicationCount.state.unseen || undefined },
  { to: '/panel/messages', label: t.panel.messages, icon: 'send', tone: 'sports' },
  { to: '/panel/stats', label: t.panel.stats, icon: 'info', tone: 'music' },
  // Üyelik straight under the panel, not under Kurum (owner 2026-12-23), for Başlangıç and Pro alike
  { to: '/panel/membership', label: t.panel.membership, icon: 'check', tone: 'crafts' },
  // No Bildirimler here: the bell in the header opens it, on phones too (owner 2026-12-28)
  // The user guide, last (owner 2026-12-27)
  { to: '/panel/help', label: t.help.title, icon: 'type-education', tone: 'education' },
] as MenuItem[]).filter((i) => !i.page || !planAccess.pageHidden(i.page)))

/** The Kurum section: the provider itself. Its pages show under it while one of them is open. */
const allProviderItems: { page: ProviderPage; to: string; exact?: boolean }[] = [
  { page: 'info', to: '/panel/provider', exact: true },
  { page: 'locations', to: '/panel/provider/locations' },
  { page: 'team', to: '/panel/provider/team' },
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
  // Ekip is hidden on Başlangıç: the owner is the only manager there
  return allProviderItems.filter((i) => visible.includes(i.page) && !(i.page === 'team' && planAccess.pageHidden('panelTeam'))).map((i) => ({ to: i.to, exact: i.exact, label: labels[i.page] }))
})
const inProviderSection = computed(() => route.path.startsWith('/panel/provider'))

// A hidden page opened by its address (a bookmark, an old link) goes to Genel bakış, once the plan is known
watch(
  () => [String(route.name ?? ''), planAccess.state.membership] as const,
  ([name]) => {
    if (name && planAccess.pageHidden(name)) void router.replace('/panel')
  },
  { immediate: true },
)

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
/** The plan under the kurum name: its own badge, not a status pill (owner 2026-12-24). */
const planBadge = computed(() => {
  const code = planAccess.state.membership?.planCode
  const text = code ? t.panel.planBadge[code] : undefined
  return text ? { text, pro: code === "PRO" } : null
})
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
  <div class="panel d3-theme d3-quiet d3-page" data-test="panel-frame">
    <aside class="side d3-band">
      <template v-if="store.providers.length">
        <div class="who">
          <img v-if="logoUrl && !logoFailed" :src="logoUrl" alt="" class="logo" width="40" height="40" decoding="async" @error="logoFailed = true" />
          <span v-else class="logo initials" aria-hidden="true">{{ initials }}</span>
          <div class="who-text">
            <p class="provider-name">{{ currentProvider.current.value?.name }}</p>
            <p v-if="currentProvider.role.value" class="your-role" data-test="your-role">{{ t.provider.roles[currentProvider.role.value] }}</p>
            <RouterLink v-if="planBadge" to="/panel/membership" :class="['plan-badge', { pro: planBadge.pro }]" :title="t.panel.membership" data-test="plan-badge">
              <AppIcon name="check" class="plan-tick" />{{ planBadge.text }}
            </RouterLink>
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
                <span class="mlabel"><AppIcon v-if="item.icon" :name="item.icon" :class="['mi', `mi-${item.tone}`]" /><span>{{ item.label }}</span></span>
                <span class="count-badge">{{ item.count ?? '' }}</span>
              </NavLink>
            </li>
            <li :class="{ 'section-open': inProviderSection }">
              <!-- The open page is marked in the list below, so the section link itself is never "current" -->
              <NavLink to="/panel/provider" :current="false">
                <span class="mlabel"><AppIcon name="flag" class="mi mi-crafts" /><span>{{ t.panel.providerSection }}</span></span>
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
                <span class="mlabel"><AppIcon v-if="item.icon" :name="item.icon" :class="['mi', `mi-${item.tone}`]" /><span>{{ item.label }}</span></span>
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
          <RouterLink to="/panel/new" class="btn"><AppIcon name="plus" />{{ t.panel.createProvider }}</RouterLink>
        </EmptyState>
      </div>
    </main>
  </div>
  <SiteFooter />
</template>

<style scoped>
.panel { display: grid; grid-template-columns: var(--w-menu) minmax(0, 1fr); gap: var(--s5); align-items: start; width: 100%; max-width: var(--w-site); margin: 0 auto; padding: var(--s5) var(--s4) 0; flex: 1; background: transparent; }
/* One navy card: the kurum, its switcher and the menu. It stays in view while a long page scrolls. No line between the menu and the content. */
.side {
  display: flex;
  flex-direction: column;
  gap: var(--s4);
  padding: var(--s4);
  border-radius: var(--d3-radius-card);
  background: var(--d3-band);
  color: var(--d3-on-band);
  position: sticky;
  top: var(--s4);
}
.who { display: flex; align-items: flex-start; gap: var(--s3); min-width: 0; }
.logo { flex: none; width: var(--size-logo); height: var(--size-logo); border-radius: var(--d3-radius-quiet); object-fit: cover; background: var(--d3-glass); }
.logo.initials { display: grid; place-items: center; background: var(--d3-type-education); color: var(--d3-on-type); font-weight: var(--fw-strong); font-size: var(--fs-small); }
.who-text { min-width: 0; }
.provider-name { margin: 0; font-weight: var(--fw-strong); line-height: 1.25; overflow-wrap: anywhere; }
.your-role { margin: var(--s0) 0 0; font-size: var(--fs-small); color: var(--d3-on-band-soft); }
/* The plan: squarer than a pill, no dot, a tick; Pro in the band blue, Başlangıç quiet. */
.plan-badge { display: inline-flex; align-items: center; gap: var(--s1); margin-top: var(--s2); padding: var(--s1) var(--s2); border-radius: var(--d3-radius-quiet); white-space: nowrap; background: var(--d3-glass); color: var(--d3-on-band-soft); font-size: var(--fs-small); font-weight: var(--fw-strong); text-decoration: none; }
.plan-badge.pro { color: var(--d3-type-education); }
.plan-badge:hover { background: var(--d3-glass-hover); text-decoration: none; }
.plan-tick { width: 1em; height: 1em; }
.provider-label { display: block; font-size: var(--fs-small); color: var(--d3-on-band-soft); margin-bottom: var(--s1); }
.switcher select { width: 100%; }
.menu ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s0); }
.menu :deep(a) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2);
  min-height: var(--target);
  padding: 0 var(--s3);
  border-radius: var(--radius);
  color: var(--d3-on-band-soft);
  text-decoration: none;
}
.menu :deep(a:hover) { background: var(--d3-glass-hover); text-decoration: none; color: var(--d3-on-band); }
/* The open page: blue with white text (the one strong mark in the menu) */
.menu :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); font-weight: var(--fw-strong); }
.section-open > :deep(a) { font-weight: var(--fw-strong); color: var(--d3-on-band); }
/* The pages under Kurum sit together on a glass block, so it is clear they belong to Kurum (no line, no border) */
.sub { margin: var(--s1) 0 0 var(--s3); padding: var(--s1); background: var(--d3-glass); border-radius: var(--d3-radius-quiet); }
.sub :deep(a) { min-height: calc(var(--target) - var(--s2)); font-size: var(--fs-small); }
/* Each menu item has a small icon in one of the five type colours (quiet: icons only, labels stay white); the open page is blue, so its icon turns white */
.mlabel { display: inline-flex; align-items: center; gap: var(--s2); min-width: 0; }
.mi { flex: none; }
.mi-sports { color: var(--d3-type-sports); }
.mi-art { color: var(--d3-type-art); }
.mi-music { color: var(--d3-type-music); }
.mi-crafts { color: var(--d3-type-crafts); }
.mi-education { color: var(--d3-type-education); }
.menu :deep(a[aria-current='page']) .mi { color: var(--d3-on-action); }
/* A small round badge: coral on the navy card, dark text */
.count-badge { background: var(--d3-type-art); color: var(--d3-on-type); }
.count-badge:empty { display: none; }
.content { min-width: 0; padding-bottom: var(--s7); }

@media (max-width: 959px) {
  .panel { grid-template-columns: minmax(0, 1fr); gap: var(--s4); min-height: 0; align-content: start; } /* a short page must not stretch the rows */
  .side { flex-direction: row; flex-wrap: wrap; align-items: center; min-width: 0; position: static; }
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
    color: var(--d3-on-band);
    background: var(--d3-glass);
    border: 0;
    border-radius: var(--radius);
    cursor: pointer;
  }
  .menu-toggle:hover { background: var(--d3-glass-hover); }
  /* Folded by default; opened it is one list, the Kurum pages indented under Kurum */
  .menu { display: none; flex-basis: 100%; order: 3; min-width: 0; }
  .menu.open { display: block; }
}
/* Phones: the navy card is the full width of the screen's frame, the page follows close under it */
@media (max-width: 599px) {
  .panel { padding-top: var(--s3); }
  .side { padding: var(--s3); gap: var(--s2); }
}
@media (min-width: 960px) {
  .menu-toggle { display: none; }
}
</style>
