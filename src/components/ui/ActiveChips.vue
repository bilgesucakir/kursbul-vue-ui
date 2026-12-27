<script setup lang="ts">
/**
 * Pattern "Active filter" (DESIGN.md 5): the filters that are set, as removable chips plus "Filtreleri temizle". Shows nothing when none is set.
 * `clearOnly`: just "Filtreleri temizle", for pages whose filters are always on screen as selects: a chip under them would say the same thing twice
 * (owner, 2026-12-27). It then sits in the filter row itself.
 * Used by: the admin lists (chips); `clearOnly`: Öğrenciler, Başvurular, Aidat, Yoklama, Malzeme (the search page has its own, ActiveFilters).
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

export interface FilterChip {
  key: string
  label: string
}

defineProps<{ chips: FilterChip[]; clearOnly?: boolean }>()
defineEmits<{ remove: [key: string]; clear: [] }>()
</script>

<template>
  <div v-if="chips.length > 0" :class="['chips', 'active-chips', { 'clear-only': clearOnly }]" role="group" :aria-label="t.filterUi.active" data-test="active-filters">
    <template v-if="!clearOnly">
      <button v-for="chip in chips" :key="chip.key" type="button" class="chip removable" :aria-label="t.filterUi.remove(chip.label)" :data-test="'chip-' + chip.key" @click="$emit('remove', chip.key)">
        {{ chip.label }}<AppIcon name="close" />
      </button>
    </template>
    <button type="button" class="btn quiet" data-test="clear-filters" @click="$emit('clear')">{{ t.filterUi.clear }}</button>
  </div>
</template>

<style scoped>
.active-chips { align-items: center; margin-bottom: var(--gap-block); }
/* in ListTools: a line of its own under the filters and Sırala */
.active-chips.clear-only { margin: 0; flex: 1 0 100%; order: 1; }
.active-chips.clear-only .btn { padding-inline: 0; } /* its words start where the filters start */
.active-chips :deep(.icon) { width: var(--s4); height: var(--s4); }
</style>
