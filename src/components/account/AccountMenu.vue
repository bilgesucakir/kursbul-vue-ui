<script setup lang="ts">
/**
 * The sections of the account area (Design 3.0): pills on the navy band, the current one blue. On a wide screen they wrap under the title (seven fit
 * in one or two rows); on a phone they are one line that scrolls sideways and opens with the current one in view. The links are the routes in router/index.ts.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import NavLink from '@/components/ui/NavLink.vue'
import { session } from '@/auth/session'
import { t } from '@/i18n'

interface Item { to: string; label: string; exact?: boolean }

const route = useRoute()
const list = ref<HTMLElement | null>(null)

const items = computed<Item[]>(() => [
  { to: '/account', label: t.account.menu.profile, exact: true },
  // Interests are for USER accounts only (doc 17); a manager never sees the tab.
  ...(session.state.accountType === 'USER' ? [{ to: '/account/interests', label: t.account.menu.interests }] : []),
  { to: '/account/notifications', label: t.notifications.accountMenu },
  // Blocked kurums are for USER accounts only (API doc 21).
  ...(session.state.accountType === 'USER' ? [{ to: '/account/blocked', label: t.chatEntry.blocked.title }] : []),
  { to: '/account/security', label: t.account.menu.security },
  { to: '/account/logins', label: t.account.menu.logins },
  { to: '/account/data', label: t.account.menu.data },
])

/** Phone: the row scrolls; bring the current tab to the middle of the row (the page itself does not move). */
async function showCurrent(): Promise<void> {
  await nextTick()
  const el = list.value
  const cur = el?.querySelector<HTMLElement>('[aria-current="page"]')
  if (el && cur && el.scrollWidth > el.clientWidth) el.scrollLeft = cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2
}
onMounted(() => void showCurrent())
watch(() => route.fullPath, () => void showCurrent())
</script>

<template>
  <nav :aria-label="t.account.menuLabel" class="menu">
    <ul ref="list">
      <li v-for="item in items" :key="item.label">
        <NavLink :to="item.to" :exact="item.exact ?? true">{{ item.label }}</NavLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
ul { display: flex; flex-wrap: wrap; gap: var(--s2); margin: 0; padding: 0; list-style: none; }
.menu :deep(a) { display: inline-flex; align-items: center; min-height: var(--d3-h-seg); padding: 0 var(--s4); border-radius: var(--radius-pill); background: var(--d3-glass); color: var(--d3-on-band); font-weight: 700; text-decoration: none; }
.menu :deep(a:hover) { background: var(--d3-glass-hover); color: var(--d3-on-band); text-decoration: none; }
.menu :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); }
.menu :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }

@media (max-width: 599px) {
  /* one line, scrolls sideways, edge to edge like the tabs of Kurs alanı */
  ul { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; scroll-snap-type: x proximity; margin-inline: calc(-1 * var(--s4)); padding-inline: var(--s4); }
  ul::-webkit-scrollbar { display: none; }
  li { flex: none; }
  .menu :deep(a) { white-space: nowrap; scroll-snap-align: center; }
}
</style>
