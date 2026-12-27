<script setup lang="ts">
/**
 * Pattern "List tools" (DESIGN.md 5; owner, 2026-12-27: "hepsi bu formatta olsun"): the one filter area above every table. First line: the filters as
 * selects at the left, Sırala at the right. Second line, only while something is set: "Filtreleri temizle". Then the search over the full width.
 * Everything works at once, there is no apply button. On phones the first line sits behind the funnel, next to the search (or alone at the right).
 * The selects have no visible label: the first option says what they are ("Tür: Tümü"), and with `named` every option does ("Yayında mı: Evet").
 * Slots: default = more fields before the selects (a date range), `after` = after them, `sort` = the SortSelect.
 */
import { computed, ref } from 'vue'
import ListSearch from '@/components/panel/ListSearch.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import type { FilterField } from '@/components/ui/filterFields'
import { t } from '@/i18n'

const props = defineProps<{
  id: string
  fields?: FilterField[]
  /** Something else than the fields and the search is set (a date range). */
  active?: boolean
  search?: { value: string; label: string; placeholder: string; button: string }
}>()
const emit = defineEmits<{ search: [value: string]; clear: [] }>()

const open = ref(false)
/** A field that is a view (its value is never '') has no "all" option and does not count as a filter. */
const inFold = computed(() => !!props.active || (props.fields ?? []).some((f) => !f.view && f.value !== ''))
const anySet = computed(() => inFold.value || !!props.search?.value)
const allText = (f: FilterField): string => f.allLabel ?? t.filterUi.all(f.name)
const optionText = (f: FilterField, label: string): string => (f.named ? t.filterUi.named(f.name, label) : label)
</script>

<template>
  <div class="list-tools" role="group" :aria-label="t.filterUi.groups">
    <FilterFold :id="`${id}-fold`" class="list-filters" :open="open">
      <slot />
      <div v-for="f in fields" :key="f.key" class="field">
        <label class="visually-hidden" :for="f.id">{{ f.name }}</label>
        <select :id="f.id" :value="f.value" :data-test="f.test" @change="f.set(($event.target as HTMLSelectElement).value)">
          <option v-if="!f.view" value="">{{ allText(f) }}</option>
          <option v-for="o in f.options" :key="o.value" :value="o.value">{{ optionText(f, o.label) }}</option>
        </select>
      </div>
      <slot name="after" />
      <slot name="sort" />
      <ActiveChips clear-only :chips="anySet ? [{ key: 'any', label: '' }] : []" @clear="emit('clear')" />
    </FilterFold>
    <ListSearch v-if="search" :id="`${id}-q`" v-bind="search" @search="(v) => emit('search', v)">
      <FilterToggle :filled="inFold" :expanded="open" :controls="`${id}-fold`" @click="open = !open" />
    </ListSearch>
    <div v-else class="alone"><FilterToggle :filled="inFold" :expanded="open" :controls="`${id}-fold`" @click="open = !open" /></div>
  </div>
</template>

<style scoped>
/* No search: on phones the funnel stands alone at the right, above the fields it opens */
.alone { display: none; }
@media (max-width: 599px) {
  .alone { display: flex; justify-content: flex-end; order: -1; }
}
</style>
