<script setup lang="ts">
/**
 * Pattern "Active filter" (DESIGN.md 5): the filters that are set, as removable chips plus "Filtreleri temizle". Shows nothing when none is set.
 * Used by: Öğrenciler, the admin lists, Aidat, Devam ve ders, Ekipman (the search page has its own, ActiveFilters).
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

export interface FilterChip {
  key: string
  label: string
}

defineProps<{ chips: FilterChip[] }>()
defineEmits<{ remove: [key: string]; clear: [] }>()
</script>

<template>
  <div v-if="chips.length > 0" class="chips active-chips" role="group" :aria-label="t.filterUi.active" data-test="active-filters">
    <button v-for="chip in chips" :key="chip.key" type="button" class="chip removable" :aria-label="t.filterUi.remove(chip.label)" :data-test="'chip-' + chip.key" @click="$emit('remove', chip.key)">
      {{ chip.label }}<AppIcon name="close" />
    </button>
    <button type="button" class="btn quiet" data-test="clear-filters" @click="$emit('clear')">{{ t.filterUi.clear }}</button>
  </div>
</template>

<style scoped>
.active-chips { align-items: center; margin-bottom: var(--gap-block); }
.active-chips :deep(.icon) { width: var(--s4); height: var(--s4); }
</style>
