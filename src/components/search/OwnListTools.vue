<script setup lang="ts">
/**
 * The List tools of Kurslarım and Başvurularım (DESIGN.md "List tools"): course type, student and kurum, Sırala and the search. The names stay out of
 * the address (nothing personal goes there). `extra` = one more field before them (the application status on phones).
 */
import { computed } from 'vue'
import ListTools from '@/components/ui/ListTools.vue'
import SortSelect from '@/components/ui/SortSelect.vue'
import type { FilterField } from '@/components/ui/filterFields'
import { t } from '@/i18n'
import { OWN_SORTS } from '@/search/ownLists'
import type { OwnChoices, OwnQuery, OwnSort } from '@/search/ownLists'

const props = defineProps<{ id: string; choices: OwnChoices; extra?: FilterField[] }>()
const query = defineModel<OwnQuery>({ required: true })
const emit = defineEmits<{ clear: [] }>()

const set = (part: Partial<OwnQuery>): void => {
  query.value = { ...query.value, ...part }
}
const named = (names: string[]): { value: string; label: string }[] => names.map((n) => ({ value: n, label: n }))

const fields = computed<FilterField[]>(() => {
  const w = t.ownLists
  const q = query.value
  const all: FilterField[] = [
    { key: 'type', id: `${props.id}-type`, name: w.type, allLabel: w.allTypes, value: q.type, options: props.choices.types.map((x) => ({ value: x, label: t.courses.types[x] })), set: (v) => set({ type: v }), test: 'own-type' },
    { key: 'student', id: `${props.id}-student`, name: w.student, allLabel: w.allStudents, value: q.student, options: named(props.choices.students), set: (v) => set({ student: v }), test: 'own-student' },
    { key: 'provider', id: `${props.id}-provider`, name: w.provider, allLabel: w.allProviders, value: q.provider, options: named(props.choices.providers), set: (v) => set({ provider: v }), test: 'own-provider' },
  ]
  return [...(props.extra ?? []), ...all.filter((f) => f.options.length > 0 || f.value !== '')]
})
const search = computed(() => ({ value: query.value.text, label: t.ownLists.search, placeholder: t.ownLists.search, button: t.ownLists.find }))
const sorts = computed(() => OWN_SORTS.map((s) => ({ value: s, label: t.ownLists.sorts[s] })))
</script>

<template>
  <ListTools :id="id" :fields="fields" :search="search" @search="(v) => set({ text: v })" @clear="emit('clear')">
    <template #sort>
      <SortSelect :id="`${id}-sort`" :label="t.ownLists.sortLabel" :value="query.sort" :options="sorts" data-test="own-sort" @change="(v) => set({ sort: v as OwnSort })" />
    </template>
  </ListTools>
</template>
