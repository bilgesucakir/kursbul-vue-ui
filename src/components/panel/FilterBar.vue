<script setup lang="ts">
/** A row of links that set the query (`?status=DRAFT`), each with its count ("Tümü 5", "Yayında 3"), drawn as chips; the current one is filled. Extra compact fields (search, selects, dates) go in the default slot and sit on the same baseline. */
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
  <div class="filter-bar">
    <nav :aria-label="label" class="filters">
      <ul>
        <li v-for="item in items" :key="item.label">
          <NavLink :to="item.to" :current="item.current">
            {{ item.count === null ? item.label : item.label + " " + item.count }}
          </NavLink>
        </li>
      </ul>
    </nav>
    <slot />
  </div>
</template>

<style scoped>
.filter-bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s3) var(--s4); margin-bottom: var(--s4); }
ul { display: flex; flex-wrap: wrap; gap: var(--gap-chips); list-style: none; margin: 0; padding: 0; }
li { display: flex; }
.filters :deep(a) {
  display: inline-flex; align-items: center; min-height: var(--chip-h); padding: 0 var(--s3); font-size: var(--fs-chip);
  border-radius: var(--radius-pill); background: var(--field); color: var(--muted);
  font-weight: var(--fw-label); white-space: nowrap; text-decoration: none;
}
@media (max-width: 599px) { .filters :deep(a) { padding: 0 var(--s2); } }
.filters :deep(a:hover) { background: var(--field-hover); color: var(--ink); text-decoration: none; }
.filters :deep(a[aria-current='page']) { background: var(--primary); color: var(--on-primary); }
</style>
