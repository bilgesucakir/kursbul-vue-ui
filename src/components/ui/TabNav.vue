<script setup lang="ts">
/**
 * Tabs as links with a cobalt underline under the current one. On a phone the row is one line that scrolls sideways (touch and keyboard),
 * opens with the current tab in view, and fades at the edge that has more (owner, 2026-12-18).
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import NavLink from './NavLink.vue'

export interface TabItem {
  to: RouteLocationRaw
  label: string
  exact?: boolean
  current?: boolean
}

defineProps<{ items: TabItem[]; label: string }>()

const route = useRoute()
const list = ref<HTMLElement | null>(null)
const moreBefore = ref(false)
const moreAfter = ref(false)

/** Which edges still hide tabs: drives the two fades. */
function measure(): void {
  const el = list.value
  if (!el) return
  moreBefore.value = el.scrollLeft > 1
  moreAfter.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
}

/** Scrolls the current tab into view, inside the row only (the page does not move). */
async function showCurrent(): Promise<void> {
  await nextTick()
  const el = list.value
  const cur = el?.querySelector<HTMLElement>('[aria-current]')
  if (el && cur && el.scrollWidth > el.clientWidth) {
    el.scrollLeft = cur.offsetLeft - (el.clientWidth - cur.offsetWidth) / 2
  }
  measure()
}

onMounted(() => {
  void showCurrent()
  window.addEventListener('resize', measure)
})
onBeforeUnmount(() => window.removeEventListener('resize', measure))
watch(() => route.fullPath, () => void showCurrent())
</script>

<template>
  <nav :aria-label="label" :class="['tabs', { 'more-before': moreBefore, 'more-after': moreAfter }]">
    <ul ref="list" @scroll.passive="measure">
      <li v-for="item in items" :key="item.label">
        <NavLink :to="item.to" :exact="item.exact ?? true" :current="item.current">{{ item.label }}</NavLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
/* No grey baseline: only the current tab has a blue underline */
.tabs { margin-bottom: var(--s5); }
ul { display: flex; flex-wrap: wrap; gap: var(--s4); list-style: none; margin: 0; padding: 0; }
.tabs :deep(a) {
  display: inline-flex;
  align-items: center;
  min-height: var(--target);
  padding-inline: var(--s1);
  color: var(--muted);
  font-weight: var(--fw-label);
  text-decoration: none;
  border-bottom: var(--s1) solid transparent;
}
.tabs :deep(a:hover) { color: var(--ink); text-decoration: none; }
.tabs :deep(a[aria-current='page']) { color: var(--primary-text); font-weight: var(--fw-strong); border-bottom-color: var(--primary); }

/* Phones: one row, scrolls sideways; the edge with more tabs fades out */
@media (max-width: 599px) {
  .tabs { margin-bottom: var(--s4); }
  ul { flex-wrap: nowrap; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; padding-block: var(--s1); }
  ul::-webkit-scrollbar { display: none; }
  li { flex: none; }
  .tabs :deep(a) { white-space: nowrap; }
  .more-after ul { mask-image: linear-gradient(to right, var(--bg) calc(100% - var(--s6)), transparent); }
  .more-before ul { mask-image: linear-gradient(to left, var(--bg) calc(100% - var(--s6)), transparent); }
  .more-before.more-after ul { mask-image: linear-gradient(to right, transparent, var(--bg) var(--s6), var(--bg) calc(100% - var(--s6)), transparent); }
}
</style>
