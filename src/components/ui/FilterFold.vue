<script setup lang="ts">
/**
 * The fields behind the funnel (FilterToggle) on a phone (DESIGN.md 11): closed until the funnel is tapped, then two per row, half width each.
 * From 600px up nothing changes: the fields stay where the page put them, always shown.
 * Give it the same `id` the toggle controls. The page keeps `open`; the fields keep their own markup.
 */
import { t } from '@/i18n'

defineProps<{ id: string; open: boolean }>()
</script>

<template>
  <div :id="id" :class="['filter-fold', { open }]" role="group" :aria-label="t.filterUi.groups"><slot /></div>
</template>

<style scoped>
@media (max-width: 599px) {
  .filter-fold:not(.open) { display: none; }
  .filter-fold.open { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); align-items: start; }
  .filter-fold.open :deep(.filter-fields) { display: contents !important; } /* FilterFields: its selects become the grid items */
  .filter-fold > :deep(*) { min-width: 0; max-width: 100%; margin: 0; }
  .filter-fold :deep(select), .filter-fold :deep(input) { width: 100%; max-width: 100%; }
}
</style>
