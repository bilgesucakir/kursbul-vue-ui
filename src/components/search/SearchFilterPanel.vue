<script setup lang="ts">
/**
 * The filters of the course search (API doc 18, exactly what it supports). Every change is sent up as a whole new set of filters; the page
 * writes it into the address, so back and shared links work. Sports-only filters show only when Spor is chosen; Sınıf is always there and picking a grade also picks Eğitim.
 * The place (Konum) comes in through the `place` slot: the page owns the reference lists. From 960px the panel is a column beside the
 * results; below that it fills the screen when opened, and "Sonuçları göster" closes it again.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FilterGroup from '@/components/ui/FilterGroup.vue'
import FormField from '@/components/ui/FormField.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import type { DateRange } from '@/components/ui/DateRangeField.vue'
import TimeField from '@/components/ui/TimeField.vue'
import TypeBranchFilter from '@/components/search/TypeBranchFilter.vue'
import CheckGroup from '@/components/search/CheckGroup.vue'
import FlagChip from '@/components/search/FlagChip.vue'
import NumberField from '@/components/search/NumberField.vue'
import PickChips from '@/components/search/PickChips.vue'
import RadioGroup from '@/components/search/RadioGroup.vue'
import type { Choice } from '@/components/search/CheckGroup.vue'
import { BREAKPOINT_WIDE } from '@/constants'
import { formatLira } from '@/format'
import { t } from '@/i18n'
import {
  ACCESSIBILITY_FEATURES,
  DISABILITY_APPROACHES,
  DISABILITY_TYPES,
  DELIVERY_MODES,
  EQUIPMENT_FILTERS,
  LESSON_FORMATS,
  PERIOD_TYPES,
  PROVIDER_TYPES,
  activeFilterCount,
  withDeliveryMode,
  withLessonFormat,
  withTypes,
  withTypesAndBranches,
  withValue,
} from '@/search/filters'
import type { SearchFilters } from '@/search/filters'

const props = defineProps<{ filters: SearchFilters; total: number | null; open: boolean }>()
const emit = defineEmits<{ change: [filters: SearchFilters]; clear: []; close: [] }>()

const heading = ref<HTMLElement | null>(null)
const narrow = ref(false)
let query: MediaQueryList | null = null
const onQuery = (e: MediaQueryListEvent): void => {
  narrow.value = e.matches
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && props.open && narrow.value) emit('close')
}

onMounted(() => {
  query = typeof window.matchMedia === 'function' ? window.matchMedia(`(max-width: ${BREAKPOINT_WIDE - 1}px)`) : null
  narrow.value = query?.matches ?? false
  query?.addEventListener('change', onQuery)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  query?.removeEventListener('change', onQuery)
  document.removeEventListener('keydown', onKey)
})

// When the phone panel opens, the reader starts at its title.
watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return
    await nextTick()
    heading.value?.focus()
  },
)

const f = computed(() => props.filters)
const count = computed(() => activeFilterCount(props.filters))
const startId = useId()
const endId = useId()

const set = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K] | '' | null): void => emit('change', withValue(props.filters, key, value))
const flag = (key: 'discounted' | 'noExtraFees' | 'freeTrial' | 'acceptingApplications' | 'para' | 'openToDisabilities' | 'wheelchairAccessible', on: boolean): void =>
  set(key, on ? true : null)

const hasSports = computed(() => f.value.types?.includes('SPORTS') ?? false)
const hasEducation = computed(() => f.value.types?.includes('EDUCATION') ?? false)

const dayChoices = computed<Choice[]>(() => t.picker.weekdays.map((label, i) => ({ value: String(i + 1), label, title: t.courses.days[i] })))
const priceChoices = computed<Choice[]>(() => [
  { value: 'free', label: t.search.priceFree },
  { value: 'paid', label: t.search.pricePaid },
])
const genderChoices = computed<Choice[]>(() => [
  { value: '', label: t.search.genderAny },
  { value: 'MALE', label: t.search.genderMale },
  { value: 'FEMALE', label: t.search.genderFemale },
])
const tryoutChoices = computed<Choice[]>(() => [
  { value: '', label: t.search.tryoutAny },
  { value: 'yes', label: t.search.tryoutYes },
  { value: 'no', label: t.search.tryoutNo },
])
const periodChoices = computed<Choice[]>(() => PERIOD_TYPES.map((v) => ({ value: v, label: t.courses.periodShort[v] ?? v })))
const providerChoices = computed<Choice[]>(() => PROVIDER_TYPES.map((v) => ({ value: v, label: t.provider.types[v] ?? v })))
const equipmentChoices = computed<Choice[]>(() => EQUIPMENT_FILTERS.map((v) => ({ value: v, label: t.search.equipmentOptions[v] ?? v })))
const disabilityChoices = computed<Choice[]>(() => DISABILITY_TYPES.map((v) => ({ value: v, label: t.provider.info.disabilityTypeLabels[v] ?? v })))
const approachChoices = computed<Choice[]>(() => [
  { value: '', label: t.search.anyFormat },
  ...DISABILITY_APPROACHES.filter((v) => v !== 'INCLUSIVE').map((v) => ({ value: v, label: t.courses.approaches[v] ?? v })),
])
const featureChoices = computed<Choice[]>(() => ACCESSIBILITY_FEATURES.map((v) => ({ value: v, label: t.provider.locations.features[v] ?? v })))
const gradeOptions = Array.from({ length: 13 }, (_, i) => i + 1)

// ---- what each closed group shows: the current choice in a few words ----
const join = (parts: (string | undefined | false)[]): string => parts.filter(Boolean).join(', ')
const typeSummary = computed(() => join([...(f.value.types ?? []).map((v) => t.courses.types[v] ?? v), f.value.branchIds?.length ? t.search.tags.branches(f.value.branchIds.length) : '']))
const ageSummary = computed(() => (f.value.age !== undefined ? t.search.tags.age(f.value.age) : f.value.grade !== undefined ? t.courses.grade(f.value.grade) : ''))
const formatSummary = computed(() => join([...(f.value.deliveryModes ?? []).map((v) => t.search.delivery[v] ?? v), ...(f.value.lessonFormat ?? []).map((v) => t.courses.formats[v] ?? v)]))
const daysSummary = computed(() => (f.value.days ?? []).map((d) => t.picker.weekdays[d - 1] ?? '').join(' '))
const timeSummary = computed(() => (f.value.startAfter || f.value.endBefore ? `${f.value.startAfter ?? ''} – ${f.value.endBefore ?? ''}` : ''))
const priceSummary = computed(() =>
  join([
    f.value.free === true ? t.search.priceFree : f.value.free === false ? t.search.pricePaid : '',
    f.value.discounted && t.search.discounted,
    f.value.freeTrial && t.search.freeTrial,
    f.value.noExtraFees && t.search.noExtraFees,
    f.value.minPrice !== undefined && t.search.tags.from(formatLira(f.value.minPrice)),
    f.value.maxPrice !== undefined && t.search.tags.upTo(formatLira(f.value.maxPrice)),
  ]),
)
const sportsSummary = computed(() => join([f.value.gender === 'MALE' ? t.search.genderMale : f.value.gender === 'FEMALE' ? t.search.genderFemale : '', f.value.tryoutRequired === true ? t.search.tryoutYes : f.value.tryoutRequired === false ? t.search.tryoutNo : '', f.value.para && t.search.para]))
const selected = (n: number): string => (n > 0 ? t.filterUi.selected(n) : '')
const moreSummary = computed(() => {
  const x = f.value
  const single = [x.acceptingApplications === true, x.minSessionsPerWeek !== undefined, x.maxSessionsPerWeek !== undefined, x.minHoursPerWeek !== undefined, x.maxHoursPerWeek !== undefined, !!x.dateFrom, !!x.dateTo]
  return selected(single.filter(Boolean).length + (x.periodTypes?.length ?? 0) + (x.providerTypes?.length ?? 0) + (x.equipment?.length ?? 0))
})
const accessSummary = computed(() => {
  const x = f.value
  return selected([x.openToDisabilities, x.wheelchairAccessible, x.disabilityApproach].filter(Boolean).length + (x.disabilityTypes?.length ?? 0) + (x.accessibilityFeatures?.length ?? 0))
})

const priceMode = computed(() => (f.value.free === true ? 'free' : f.value.free === false ? 'paid' : ''))
const tryoutMode = computed(() => (f.value.tryoutRequired === true ? 'yes' : f.value.tryoutRequired === false ? 'no' : ''))

function onPriceMode(v: string): void {
  set('free', v === 'free' ? true : v === 'paid' ? false : null)
}
function onTryout(v: string): void {
  set('tryoutRequired', v === 'yes' ? true : v === 'no' ? false : null)
}
/** Sınıf is always offered ("3. sınıf matematik"); a grade only applies to Eğitim courses, so picking one also picks Eğitim. */
function onGrade(e: Event): void {
  const v = (e.target as HTMLSelectElement).value
  if (v === '') return set('grade', null)
  const base = hasEducation.value ? props.filters : withTypes(props.filters, [...(f.value.types ?? []), 'EDUCATION'] as never)
  emit('change', withValue(base, 'grade', Number(v)))
}
const dates = computed<DateRange>({
  get: () => ({ from: f.value.dateFrom ?? '', to: f.value.dateTo ?? '' }),
  set: (v) => emit('change', withValue(withValue(props.filters, 'dateFrom', v.from || null), 'dateTo', v.to || null)),
})
</script>

<template>
  <aside
    id="filter-panel"
    :class="['panel', { open }]"
    :role="narrow ? 'dialog' : undefined"
    :aria-modal="narrow && open ? 'true' : undefined"
    :aria-labelledby="narrow ? 'filter-title' : undefined"
    :aria-label="narrow ? undefined : t.search.filtersTitle"
    data-test="filter-panel"
  >
    <div class="head">
      <h2 id="filter-title" ref="heading" tabindex="-1">{{ t.search.filtersTitle }}</h2>
      <button v-if="count > 0" type="button" class="btn quiet" data-test="clear-filters" @click="emit('clear')">{{ t.search.clearFilters }}</button>
      <!-- The sheet's own close, at the top right (Esc and the phone's back button close it too) -->
      <button v-if="narrow" type="button" class="btn quiet icon sheet-close" :aria-label="t.filterUi.close" data-test="filters-close" @click="emit('close')"><AppIcon name="close" /></button>
    </div>

    <div class="box">
      <div class="groups fgroups">
        <slot name="place" />

        <FilterGroup single :name="t.search.group.typeBranch" :value="typeSummary">
          <TypeBranchFilter :types="f.types" :branch-ids="f.branchIds" @change="(types, ids) => emit('change', withTypesAndBranches(filters, types, ids))" />
        </FilterGroup>

        <FilterGroup :name="`${t.search.group.age} / ${t.search.group.grade}`" :value="ageSummary">
        <div class="row">
          <NumberField :label="t.search.ageLabel" :model-value="f.age" :min="0" :max="120" :disabled="f.grade !== undefined" @update:model-value="set('age', $event)" />
          <div class="grow">
            <FormField :label="t.search.gradeLabel" width="full" v-slot="g">
              <select :id="g.id" :value="f.grade ?? ''" :disabled="f.age !== undefined" data-test="grade" @change="onGrade">
                <option value="">{{ t.search.anyGrade }}</option>
                <option v-for="n in gradeOptions" :key="n" :value="n">{{ t.courses.grade(n) }}</option>
              </select>
            </FormField>
          </div>
        </div>
        <p v-if="f.age !== undefined || f.grade !== undefined" class="muted age-note" data-test="age-or-grade">{{ t.search.ageOrGrade }}</p>
        </FilterGroup>

        <FilterGroup single :name="t.search.group.format" :value="formatSummary">
        <fieldset class="group">
          <legend>{{ t.search.group.format }}</legend>
          <div class="chips">
            <button
              v-for="m in DELIVERY_MODES"
              :key="m"
              type="button"
              class="chip"
              :aria-pressed="f.deliveryModes?.includes(m) ? 'true' : 'false'"
              :data-test="`mode-${m}`"
              @click="emit('change', withDeliveryMode(filters, m, !f.deliveryModes?.includes(m)))"
            >{{ t.search.delivery[m] }}</button>
            <button
              v-for="l in LESSON_FORMATS"
              :key="l"
              type="button"
              class="chip"
              :aria-pressed="f.lessonFormat?.includes(l) ? 'true' : 'false'"
              :data-test="`format-${l}`"
              @click="emit('change', withLessonFormat(filters, l, !f.lessonFormat?.includes(l)))"
            >{{ t.courses.formats[l] ?? l }}</button>
          </div>
        </fieldset>
        </FilterGroup>

        <FilterGroup single :name="t.search.group.days" :value="daysSummary">
          <CheckGroup compact :legend="t.search.group.days" :options="dayChoices" :model-value="f.days?.map(String)" @update:model-value="set('days', $event.map(Number))" />
        </FilterGroup>

        <FilterGroup single :name="t.search.time" :value="timeSummary">
        <fieldset class="group">
          <legend>{{ t.search.time }}</legend>
          <div class="pair one-row">
            <label :for="startId" class="visually-hidden">{{ t.search.startAfter }}</label>
            <TimeField :id="startId" clearable :placeholder="t.search.timeStart" :model-value="f.startAfter ?? ''" @update:model-value="set('startAfter', $event)" />
            <span class="dash" aria-hidden="true">–</span>
            <label :for="endId" class="visually-hidden">{{ t.search.endBefore }}</label>
            <TimeField :id="endId" clearable :placeholder="t.search.timeEnd" :model-value="f.endBefore ?? ''" @update:model-value="set('endBefore', $event)" />
          </div>
        </fieldset>
        </FilterGroup>

        <FilterGroup single :name="t.search.group.price" :value="priceSummary">
        <PickChips :legend="t.search.group.price" :options="priceChoices" :model-value="priceMode" @update:model-value="onPriceMode">
          <FlagChip v-if="f.free !== true" :label="t.search.discounted" :model-value="f.discounted === true" @update:model-value="flag('discounted', $event)" />
          <FlagChip :label="t.search.freeTrial" :model-value="f.freeTrial === true" @update:model-value="flag('freeTrial', $event)" />
          <FlagChip :label="t.search.noExtraFees" :model-value="f.noExtraFees === true" @update:model-value="flag('noExtraFees', $event)" />
        </PickChips>
        <fieldset v-if="f.free !== true" class="group">
          <legend>{{ t.search.monthlyPrice }}</legend>
          <div class="pair">
            <NumberField bare width="money" suffix="TL" :label="`${t.search.monthlyPrice}: ${t.search.minPrice}`" :placeholder="t.search.minPrice" :model-value="f.minPrice" :min="0" :max="1000000" :whole="false" @update:model-value="set('minPrice', $event)" />
            <span class="dash" aria-hidden="true">–</span>
            <NumberField bare width="money" suffix="TL" :label="`${t.search.monthlyPrice}: ${t.search.maxPrice}`" :placeholder="t.search.maxPrice" :model-value="f.maxPrice" :min="0" :max="1000000" :whole="false" @update:model-value="set('maxPrice', $event)" />
          </div>
        </fieldset>
        </FilterGroup>

        <FilterGroup v-if="hasSports" :name="t.search.group.sports" :value="sportsSummary">
          <RadioGroup :legend="t.search.gender" :options="genderChoices" :model-value="f.gender ?? ''" @update:model-value="set('gender', ($event || null) as never)" />
          <RadioGroup :legend="t.search.tryout" :options="tryoutChoices" :model-value="tryoutMode" @update:model-value="onTryout" />
          <fieldset class="group">
            <legend>{{ t.search.group.sports }}</legend>
            <div class="chips"><FlagChip :label="t.search.para" :model-value="f.para === true" @update:model-value="flag('para', $event)" /></div>
          </fieldset>
        </FilterGroup>

        <FilterGroup :name="t.search.group.more" :value="moreSummary">
          <div class="groups inner">
            <div class="chips"><FlagChip :label="t.search.accepting" :model-value="f.acceptingApplications === true" @update:model-value="flag('acceptingApplications', $event)" /></div>

            <fieldset class="group">
              <legend>{{ t.search.sessionsPerWeek }}</legend>
              <div class="pair">
                <NumberField bare :label="`${t.search.sessionsPerWeek}: ${t.search.from}`" :placeholder="t.search.from" :model-value="f.minSessionsPerWeek" :min="0" :max="100" @update:model-value="set('minSessionsPerWeek', $event)" />
                <span class="dash" aria-hidden="true">–</span>
                <NumberField bare :label="`${t.search.sessionsPerWeek}: ${t.search.to}`" :placeholder="t.search.to" :model-value="f.maxSessionsPerWeek" :min="0" :max="100" @update:model-value="set('maxSessionsPerWeek', $event)" />
              </div>
            </fieldset>
            <fieldset class="group">
              <legend>{{ t.search.hoursPerWeek }}</legend>
              <div class="pair">
                <NumberField bare :label="`${t.search.hoursPerWeek}: ${t.search.from}`" :placeholder="t.search.from" :model-value="f.minHoursPerWeek" :min="0" :max="168" :whole="false" @update:model-value="set('minHoursPerWeek', $event)" />
                <span class="dash" aria-hidden="true">–</span>
                <NumberField bare :label="`${t.search.hoursPerWeek}: ${t.search.to}`" :placeholder="t.search.to" :model-value="f.maxHoursPerWeek" :min="0" :max="168" :whole="false" @update:model-value="set('maxHoursPerWeek', $event)" />
              </div>
            </fieldset>

            <CheckGroup :legend="t.search.period" :options="periodChoices" :model-value="f.periodTypes" @update:model-value="set('periodTypes', $event as never)" />
            <FormField :label="t.search.dates" width="full" v-slot="g">
              <DateRangeField v-model="dates" :id="g.id" />
            </FormField>

            <CheckGroup :legend="t.search.providerType" :options="providerChoices" :model-value="f.providerTypes" @update:model-value="set('providerTypes', $event as never)" />
            <CheckGroup :legend="t.search.equipment" :options="equipmentChoices" :model-value="f.equipment" @update:model-value="set('equipment', $event as never)" />
          </div>
        </FilterGroup>

        <FilterGroup :name="t.search.group.accessibility" :value="accessSummary">
          <div class="groups inner">
            <div class="chips">
              <FlagChip :label="t.search.openToDisabilities" :model-value="f.openToDisabilities === true" @update:model-value="flag('openToDisabilities', $event)" />
              <FlagChip :label="t.search.wheelchair" :model-value="f.wheelchairAccessible === true" @update:model-value="flag('wheelchairAccessible', $event)" />
            </div>
            <CheckGroup :legend="t.search.disabilityTypes" :options="disabilityChoices" :model-value="f.disabilityTypes" @update:model-value="set('disabilityTypes', $event as never)" />
            <RadioGroup :legend="t.search.approach" :options="approachChoices" :model-value="f.disabilityApproach ?? ''" @update:model-value="set('disabilityApproach', ($event || null) as never)" />
            <CheckGroup :legend="t.search.features" :options="featureChoices" :model-value="f.accessibilityFeatures" @update:model-value="set('accessibilityFeatures', $event as never)" />
          </div>
        </FilterGroup>
      </div>

      <div class="actions">
        <button type="button" class="btn show" data-test="show-results" @click="emit('close')">
          {{ total === null ? t.search.showResults : t.search.showResultsCount(total) }}
        </button>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.panel { min-width: 0; }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); min-height: var(--target); margin-bottom: var(--s3); }
.head h2 { margin: 0; font-size: var(--fs-item); margin-inline-end: auto; }
.sheet-close { flex: none; }
.head h2:focus { outline: none; }
.groups { display: flex; flex-direction: column; gap: var(--s5); }
.groups.fgroups { display: grid; gap: var(--s3); } /* the groups of the panel: no box around them, space between them */
.inner { display: flex; flex-direction: column; gap: var(--s5); }
.groups :deep(.form-field) { margin-bottom: 0; }
.group { border: 0; padding: 0; margin: 0; min-width: 0; }
.group legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.pair.one-row { flex-wrap: nowrap; }
.pair.one-row :deep(.picker-wrap.time) { flex: 1 1 0; min-width: 0; width: auto; }
.row { display: flex; align-items: flex-end; gap: var(--s3); }
.grow { flex: 1 1 0; min-width: 0; }
.chip { position: relative; }
.actions { display: none; }

/* From 960px the filters are a panel beside the results */
/* Narrower: the filters are a full-screen panel, closed until "Filtreler" is pressed */
@media (max-width: 959px) {
  .panel { display: none; }
  .panel.open {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 20;
    overflow-y: auto;
    padding: var(--s4) var(--s4) 0;
    background: var(--bg);
  }
  .actions {
    display: flex;
    position: sticky;
    bottom: 0;
    margin-top: var(--s5);
    padding: var(--s3) 0;
    background: var(--bg);
  }
  .show { flex: 1 1 auto; }
}
</style>
