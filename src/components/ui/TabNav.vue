<script setup lang="ts">
/** Tabs as links with a cobalt underline under the current one. */
import type { RouteLocationRaw } from 'vue-router'
import NavLink from './NavLink.vue'

export interface TabItem {
  to: RouteLocationRaw
  label: string
  exact?: boolean
  current?: boolean
}

defineProps<{ items: TabItem[]; label: string }>()
</script>

<template>
  <nav :aria-label="label" class="tabs">
    <ul>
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
</style>
