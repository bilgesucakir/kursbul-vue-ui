<script setup lang="ts">
/** A row of links that set the query (`?status=DRAFT`), each with its count ("Tümü 5", "Yayında 3"), separated by space only. The current one is underlined. */
import type { RouteLocationRaw } from 'vue-router'
import NavLink from '@/components/ui/NavLink.vue'

export interface FilterItem {
  to: RouteLocationRaw
  label: string
  count: number | null
  current: boolean
}

defineProps<{ items: FilterItem[]; label: string }>()
</script>

<template>
  <nav :aria-label="label" class="filters">
    <ul>
      <li v-for="item in items" :key="item.label">
        <NavLink :to="item.to" :current="item.current">
          {{ item.count === null ? item.label : item.label + " " + item.count }}
        </NavLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
ul { display: flex; flex-wrap: wrap; gap: 0 var(--s5); list-style: none; margin: 0; padding: 0; }
li { display: flex; }
.filters :deep(a) { display: inline-flex; align-items: center; min-height: var(--target); color: var(--ink); text-decoration: none; }
.filters :deep(a:hover) { color: var(--primary); }
.filters :deep(a[aria-current='page']) { color: var(--primary); font-weight: 700; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 0.3em; }
</style>
