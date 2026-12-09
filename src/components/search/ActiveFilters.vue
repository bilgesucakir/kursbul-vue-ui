<script setup lang="ts">
/** The side-panel filters that are on, as removable tags above the results. Place, text and sort have their own inputs and are not here. */
import { computed } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { formatDay, formatLira } from '@/format'
import { t } from '@/i18n'
import { clearPanelFilters, withTypes, withValue } from '@/search/filters'
import type { SearchFilters } from '@/search/filters'

const props = defineProps<{ filters: SearchFilters }>()
const emit = defineEmits<{ change: [filters: SearchFilters] }>()

interface Tag {
  key: string
  label: string
  remove: () => SearchFilters
}

const tags = computed<Tag[]>(() => {
  const f = props.filters
  const out: Tag[] = []
  const add = (key: string, label: string, remove: () => SearchFilters): void => {
    if (label) out.push({ key, label, remove })
  }
  /** One tag per value of a list filter; removing it drops only that value. */
  const each = <K extends 'periodTypes' | 'providerTypes' | 'equipment' | 'disabilityTypes' | 'accessibilityFeatures'>(key: K, label: (v: NonNullable<SearchFilters[K]>[number]) => string): void => {
    const list = (f[key] ?? []) as NonNullable<SearchFilters[K]>
    for (const v of list) add(`${key}-${v}`, label(v), () => withValue(f, key, list.filter((x) => x !== v) as SearchFilters[K]))
  }
  const flag = (key: 'discounted' | 'freeTrial' | 'noExtraFees' | 'para' | 'acceptingApplications' | 'openToDisabilities' | 'wheelchairAccessible', label: string): void => {
    if (f[key]) add(key, label, () => withValue(f, key, null))
  }

  for (const v of f.types ?? []) add(`type-${v}`, t.courses.types[v] ?? v, () => withTypes(f, (f.types ?? []).filter((x) => x !== v)))
  if (f.branchIds?.length) add('branchIds', t.search.tags.branches(f.branchIds.length), () => withValue(f, 'branchIds', null))
  if (f.lessonFormat) add('lessonFormat', t.courses.formats[f.lessonFormat] ?? '', () => withValue(f, 'lessonFormat', null))
  if (f.age !== undefined) add('age', t.search.tags.age(f.age), () => withValue(f, 'age', null))
  if (f.grade !== undefined) add('grade', t.courses.grade(f.grade), () => withValue(f, 'grade', null))
  if (f.gender) add('gender', f.gender === 'MALE' ? t.search.genderMale : t.search.genderFemale, () => withValue(f, 'gender', null))
  if (f.days?.length) add('days', f.days.map((d) => t.picker.weekdays[d - 1] ?? '').join(' '), () => withValue(f, 'days', null))
  if (f.startAfter) add('startAfter', t.search.tags.startAfter(f.startAfter), () => withValue(f, 'startAfter', null))
  if (f.endBefore) add('endBefore', t.search.tags.endBefore(f.endBefore), () => withValue(f, 'endBefore', null))
  if (f.free !== undefined) add('free', f.free ? t.search.priceFree : t.search.pricePaid, () => withValue(f, 'free', null))
  flag('discounted', t.search.discounted)
  flag('freeTrial', t.search.freeTrial)
  flag('noExtraFees', t.search.noExtraFees)
  if (f.minPrice !== undefined) add('minPrice', t.search.tags.from(formatLira(f.minPrice)), () => withValue(f, 'minPrice', null))
  if (f.maxPrice !== undefined) add('maxPrice', t.search.tags.upTo(formatLira(f.maxPrice)), () => withValue(f, 'maxPrice', null))
  flag('para', t.search.para)
  if (f.tryoutRequired !== undefined) add('tryout', f.tryoutRequired ? t.search.tryoutYes : t.search.tryoutNo, () => withValue(f, 'tryoutRequired', null))
  flag('acceptingApplications', t.search.accepting)
  if (f.online !== undefined) add('online', f.online ? t.search.online : t.search.inPerson, () => withValue(f, 'online', null))
  each('periodTypes', (v) => t.courses.periods[v] ?? v)
  if (f.dateFrom || f.dateTo) {
    const label = `${f.dateFrom ? formatDay(f.dateFrom) : ''} – ${f.dateTo ? formatDay(f.dateTo) : ''}`
    add('dates', label, () => withValue(withValue(f, 'dateFrom', null), 'dateTo', null))
  }
  each('providerTypes', (v) => t.provider.types[v] ?? v)
  each('equipment', (v) => t.search.equipmentOptions[v] ?? v)
  flag('openToDisabilities', t.search.openToDisabilities)
  flag('wheelchairAccessible', t.search.wheelchair)
  each('disabilityTypes', (v) => t.provider.info.disabilityTypeLabels[v] ?? v)
  if (f.disabilityApproach) add('approach', t.courses.approaches[f.disabilityApproach] ?? '', () => withValue(f, 'disabilityApproach', null))
  each('accessibilityFeatures', (v) => t.provider.locations.features[v] ?? v)
  return out
})
</script>

<template>
  <ul v-if="tags.length" class="tags" :aria-label="t.search.activeFilters" data-test="active-filters">
    <li v-for="tag in tags" :key="tag.key" class="tag">
      <span>{{ tag.label }}</span>
      <button type="button" class="x" :aria-label="t.search.removeFilter(tag.label)" @click="emit('change', tag.remove())"><AppIcon name="close" /></button>
    </li>
    <li v-if="tags.length > 1">
      <button type="button" class="btn quiet small" data-test="clear-all-tags" @click="emit('change', clearPanelFilters(filters))">{{ t.search.clearAllFilters }}</button>
    </li>
  </ul>
</template>

<style scoped>
.tags { list-style: none; margin: 0 0 var(--s4); padding: 0; display: flex; flex-wrap: wrap; gap: var(--s2); }
.tag { display: inline-flex; align-items: center; gap: var(--s1); min-height: var(--s6); padding: 0 var(--s1) 0 var(--s3); border-radius: var(--radius-pill); background: var(--primary-soft); color: var(--primary-text); font-size: var(--fs-small); font-weight: var(--fw-label); }
.x { display: inline-grid; place-items: center; width: var(--s5); height: var(--s5); border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; }
.x:hover { background: var(--primary-soft-hover); }
.x :deep(.icon) { width: var(--fs-small); height: var(--fs-small); }
</style>
