<script setup lang="ts">
/**
 * Pattern "Filter group" for a page's select filters: one FilterSelect per field (see filterFields.ts). Used by: the admin lists, Aidat, Devam ve ders.
 */
import FilterSelect from '@/components/ui/FilterSelect.vue'
import type { FilterField } from '@/components/ui/filterFields'
import { t } from '@/i18n'

defineProps<{ fields: FilterField[]; allLabel?: string; plain?: boolean }>()
</script>

<template>
  <div :class="['filter-fields', plain ? 'plain-fields' : 'fgroups']">
    <FilterSelect
      v-for="f in fields"
      :key="f.key"
      :id="f.id"
      :name="f.name"
      :value="f.value"
      :options="f.options"
      :all-label="f.allLabel ?? allLabel ?? t.admin.all"
      :data-test="f.test"
      :plain="plain"
      @change="f.set"
    />
  </div>
</template>

<style scoped>
/* panel and admin filters sit side by side (owner, 2026-12-18); the search page sidebar keeps its stacked .fgroups */
.filter-fields { flex: 1 1 100%; grid-template-columns: repeat(auto-fill, minmax(var(--w-col), 1fr)); align-items: start; }
/* plain (kurum panel): labelled selects in a row, each as wide as a short field, wrapping on narrow screens */
.plain-fields { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s3); }
.plain-fields > :deep(.fs-plain) { flex: 0 1 var(--w-field-short); min-width: 0; }
</style>
