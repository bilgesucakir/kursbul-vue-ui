<script setup lang="ts">
/**
 * Pattern "Sort" (DESIGN.md): the one "Sırala" select of a list. It always sits at the RIGHT end of the filter row while the filters start at the left,
 * so an order is never mistaken for a filter (owner, 2026-12-27). Put it as the last child of a flex row; on phones it is one of the folded fields.
 * Used by: Başvurular, Kurslar, Öğrenciler, Aidat (page and course), Malzeme; Mesajlar at the left, because it is alone in its row.
 */
import AppIcon from '@/components/ui/AppIcon.vue'

export interface SortOption {
  value: string
  label: string
}

defineOptions({ inheritAttrs: false })
defineProps<{ id: string; label: string; value: string; options: SortOption[] }>()
const emit = defineEmits<{ change: [value: string] }>()
</script>

<template>
  <div class="sort-select">
    <label class="visually-hidden" :for="id">{{ label }}</label>
    <AppIcon name="sort" />
    <select :id="id" v-bind="$attrs" :value="value" @change="emit('change', ($event.target as HTMLSelectElement).value)">
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
  </div>
</template>

<style scoped>
.sort-select { display: flex; align-items: center; gap: var(--s2); flex: none; margin-inline-start: auto; min-width: 0; max-width: 100%; }
.sort-select .icon { flex: none; color: var(--muted); }
.sort-select select { width: auto; min-width: 0; max-width: 100%; }
@media (max-width: 599px) {
  .sort-select select { width: 100%; }
}
</style>
