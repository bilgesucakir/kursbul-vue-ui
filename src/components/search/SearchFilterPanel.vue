<script setup lang="ts">
/**
 * The filters of the course search (API doc 18, exactly what it supports). Every change is sent up as a whole new set of filters; the page
 * writes it into the address, so back and shared links work. Sports-only filters show only when Spor is chosen, grade only with Eğitim.
 * On phones the panel fills the screen when opened, and "Sonuçları göster" closes it again.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import BranchFilter from '@/components/search/BranchFilter.vue'
import CheckGroup from '@/components/search/CheckGroup.vue'
import NumberField from '@/components/search/NumberField.vue'
import RadioGroup from '@/components/search/RadioGroup.vue'
import type { Choice } from '@/components/search/CheckGroup.vue'
import { t } from '@/i18n'
import {
  ACCESSIBILITY_FEATURES,
  COURSE_TYPES,
  DISABILITY_APPROACHES,
  DISABILITY_TYPES,
  EQUIPMENT_FILTERS,
  LESSON_FORMATS,
  PERIOD_TYPES,
  PROVIDER_TYPES,
  activeFilterCount,
  withTypes,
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
  query = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 759px)') : null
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

const set = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K] | '' | null): void => emit('change', withValue(props.filters, key, value))
const setFlag = (key: 'discounted' | 'noExtraFees' | 'freeTrial' | 'acceptingApplications' | 'para' | 'openToDisabilities' | 'wheelchairAccessible', e: Event): void =>
  set(key, (e.target as HTMLInputElement).checked ? true : null)

const hasSports = computed(() => f.value.types?.includes('SPORTS') ?? false)
const hasEducation = computed(() => f.value.types?.includes('EDUCATION') ?? false)

const typeChoices = computed<Choice[]>(() => COURSE_TYPES.map((v) => ({ value: v, label: t.courses.types[v] ?? v })))
const formatChoices = computed<Choice[]>(() => [
  { value: '', label: t.search.anyFormat },
  ...LESSON_FORMATS.map((v) => ({ value: v, label: t.courses.formats[v] ?? v })),
])
const dayChoices = computed<Choice[]>(() => t.courses.days.map((label, i) => ({ value: String(i + 1), label })))
const priceChoices = computed<Choice[]>(() => [
  { value: 'all', label: t.search.priceAll },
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
const periodChoices = computed<Choice[]>(() => PERIOD_TYPES.map((v) => ({ value: v, label: t.courses.periods[v] ?? v })))
const providerChoices = computed<Choice[]>(() => PROVIDER_TYPES.map((v) => ({ value: v, label: t.provider.types[v] ?? v })))
const equipmentChoices = computed<Choice[]>(() => EQUIPMENT_FILTERS.map((v) => ({ value: v, label: t.search.equipmentOptions[v] ?? v })))
const disabilityChoices = computed<Choice[]>(() => DISABILITY_TYPES.map((v) => ({ value: v, label: t.provider.info.disabilityTypeLabels[v] ?? v })))
const approachChoices = computed<Choice[]>(() => [
  { value: '', label: t.search.anyFormat },
  ...DISABILITY_APPROACHES.map((v) => ({ value: v, label: t.courses.approaches[v] ?? v })),
])
const featureChoices = computed<Choice[]>(() => ACCESSIBILITY_FEATURES.map((v) => ({ value: v, label: t.provider.locations.features[v] ?? v })))
const gradeOptions = Array.from({ length: 13 }, (_, i) => i + 1)

const priceMode = computed(() => (f.value.free === true ? 'free' : f.value.free === false ? 'paid' : 'all'))
const tryoutMode = computed(() => (f.value.tryoutRequired === true ? 'yes' : f.value.tryoutRequired === false ? 'no' : ''))

function onPriceMode(v: string): void {
  set('free', v === 'free' ? true : v === 'paid' ? false : null)
}
function onTryout(v: string): void {
  set('tryoutRequired', v === 'yes' ? true : v === 'no' ? false : null)
}
function onGrade(e: Event): void {
  const v = (e.target as HTMLSelectElement).value
  set('grade', v === '' ? null : Number(v))
}
function onTime(key: 'startAfter' | 'endBefore', e: Event): void {
  set(key, (e.target as HTMLInputElement).value || null)
}
function onDate(key: 'dateFrom' | 'dateTo', e: Event): void {
  set(key, (e.target as HTMLInputElement).value || null)
}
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
    <h2 id="filter-title" ref="heading" tabindex="-1" class="title">{{ t.search.filtersTitle }}</h2>

    <CheckGroup :legend="t.search.group.type" :options="typeChoices" :model-value="f.types" @update:model-value="emit('change', withTypes(filters, $event as never))" />

    <BranchFilter :types="f.types" :model-value="f.branchIds" @update:model-value="set('branchIds', $event)" />

    <NumberField :label="t.search.ageLabel" :hint="t.search.ageHint" :model-value="f.age" :min="0" :max="120" @update:model-value="set('age', $event)" />
    <FormField v-if="hasEducation" :label="t.search.gradeLabel" :hint="t.search.gradeHint" v-slot="g">
      <select :id="g.id" :value="f.grade ?? ''" :aria-describedby="g.describedby" @change="onGrade">
        <option value="">{{ t.search.anyGrade }}</option>
        <option v-for="n in gradeOptions" :key="n" :value="n">{{ t.courses.grade(n) }}</option>
      </select>
    </FormField>

    <RadioGroup :legend="t.search.group.format" :options="formatChoices" :model-value="f.lessonFormat ?? ''" @update:model-value="set('lessonFormat', ($event || null) as never)" />

    <CheckGroup
      :legend="t.search.group.days"
      :options="dayChoices"
      :model-value="f.days?.map(String)"
      @update:model-value="set('days', $event.map(Number))"
    />
    <FormField :label="t.search.startAfter" :hint="t.search.timeHint" v-slot="g">
      <input :id="g.id" type="time" :value="f.startAfter ?? ''" :aria-describedby="g.describedby" @change="onTime('startAfter', $event)" />
    </FormField>
    <FormField :label="t.search.endBefore" v-slot="g">
      <input :id="g.id" type="time" :value="f.endBefore ?? ''" @change="onTime('endBefore', $event)" />
    </FormField>

    <RadioGroup :legend="t.search.group.price" :options="priceChoices" :model-value="priceMode" @update:model-value="onPriceMode" />
    <template v-if="f.free !== true">
      <NumberField :label="t.search.minPrice" :model-value="f.minPrice" :min="0" :max="1000000" :whole="false" @update:model-value="set('minPrice', $event)" />
      <NumberField :label="t.search.maxPrice" :hint="t.search.priceHint" :model-value="f.maxPrice" :min="0" :max="1000000" :whole="false" @update:model-value="set('maxPrice', $event)" />
      <label class="check pick"><input type="checkbox" :checked="f.discounted === true" @change="setFlag('discounted', $event)" /><span>{{ t.search.discounted }}</span></label>
    </template>
    <label class="check pick"><input type="checkbox" :checked="f.noExtraFees === true" @change="setFlag('noExtraFees', $event)" /><span>{{ t.search.noExtraFees }}</span></label>

    <fieldset v-if="hasSports" class="sports">
      <legend>{{ t.search.group.sports }}</legend>
      <RadioGroup :legend="t.search.gender" :options="genderChoices" :model-value="f.gender ?? ''" @update:model-value="set('gender', ($event || null) as never)" />
      <label class="check pick"><input type="checkbox" :checked="f.para === true" @change="setFlag('para', $event)" /><span>{{ t.search.para }}</span></label>
      <RadioGroup :legend="t.search.tryout" :options="tryoutChoices" :model-value="tryoutMode" @update:model-value="onTryout" />
    </fieldset>

    <details class="more">
      <summary>{{ t.search.group.more }}</summary>
      <div class="body">
        <label class="check pick"><input type="checkbox" :checked="f.freeTrial === true" @change="setFlag('freeTrial', $event)" /><span>{{ t.search.freeTrial }}</span></label>
        <label class="check pick"><input type="checkbox" :checked="f.acceptingApplications === true" @change="setFlag('acceptingApplications', $event)" /><span>{{ t.search.accepting }}</span></label>

        <fieldset class="pair">
          <legend>{{ t.search.sessionsPerWeek }}</legend>
          <NumberField :label="t.search.from" :model-value="f.minSessionsPerWeek" :min="0" :max="100" @update:model-value="set('minSessionsPerWeek', $event)" />
          <NumberField :label="t.search.to" :model-value="f.maxSessionsPerWeek" :min="0" :max="100" @update:model-value="set('maxSessionsPerWeek', $event)" />
        </fieldset>
        <fieldset class="pair">
          <legend>{{ t.search.hoursPerWeek }}</legend>
          <NumberField :label="t.search.from" :model-value="f.minHoursPerWeek" :min="0" :max="168" :whole="false" @update:model-value="set('minHoursPerWeek', $event)" />
          <NumberField :label="t.search.to" :model-value="f.maxHoursPerWeek" :min="0" :max="168" :whole="false" @update:model-value="set('maxHoursPerWeek', $event)" />
        </fieldset>

        <CheckGroup :legend="t.search.period" :options="periodChoices" :model-value="f.periodTypes" @update:model-value="set('periodTypes', $event as never)" />
        <FormField :label="t.search.dateFrom" :hint="t.search.dateHint" v-slot="g">
          <input :id="g.id" type="date" :value="f.dateFrom ?? ''" :aria-describedby="g.describedby" @change="onDate('dateFrom', $event)" />
        </FormField>
        <FormField :label="t.search.dateTo" v-slot="g">
          <input :id="g.id" type="date" :value="f.dateTo ?? ''" @change="onDate('dateTo', $event)" />
        </FormField>

        <CheckGroup :legend="t.search.providerType" :options="providerChoices" :model-value="f.providerTypes" @update:model-value="set('providerTypes', $event as never)" />
        <CheckGroup :legend="t.search.equipment" :options="equipmentChoices" :model-value="f.equipment" @update:model-value="set('equipment', $event as never)" />
      </div>
    </details>

    <details class="more">
      <summary>{{ t.search.group.accessibility }}</summary>
      <div class="body">
        <label class="check pick"><input type="checkbox" :checked="f.openToDisabilities === true" @change="setFlag('openToDisabilities', $event)" /><span>{{ t.search.openToDisabilities }}</span></label>
        <label class="check pick"><input type="checkbox" :checked="f.wheelchairAccessible === true" @change="setFlag('wheelchairAccessible', $event)" /><span>{{ t.search.wheelchair }}</span></label>
        <CheckGroup :legend="t.search.disabilityTypes" :options="disabilityChoices" :model-value="f.disabilityTypes" @update:model-value="set('disabilityTypes', $event as never)" />
        <RadioGroup :legend="t.search.approach" :options="approachChoices" :model-value="f.disabilityApproach ?? ''" @update:model-value="set('disabilityApproach', ($event || null) as never)" />
        <CheckGroup :legend="t.search.features" :options="featureChoices" :model-value="f.accessibilityFeatures" @update:model-value="set('accessibilityFeatures', $event as never)" />
      </div>
    </details>

    <div class="actions">
      <button v-if="count > 0" type="button" class="btn quiet" data-test="clear-filters" @click="emit('clear')">{{ t.search.clearFilters }}</button>
      <button type="button" class="btn show" data-test="show-results" @click="emit('close')">
        {{ total === null ? t.search.showResults : t.search.showResultsCount(total) }}
      </button>
    </div>
  </aside>
</template>

<style scoped>
.panel { min-width: 0; }
.title { font-size: var(--fs-item); margin: 0 0 var(--s3); }
.pick { align-items: center; min-height: var(--target); margin-bottom: 0; }
.pick input { margin-top: 0; }
.sports, .pair { border: 0; padding: 0; margin: 0 0 var(--s3); min-width: 0; }
.sports > legend, .pair > legend { padding: 0; font-weight: 700; margin-bottom: var(--s1); }
.more { margin: 0 0 var(--s4); border-top: 1px solid var(--line); }
.more > summary { cursor: pointer; font-weight: 700; min-height: var(--target); display: flex; align-items: center; }
.body { padding-top: var(--s2); }
.actions { display: none; }

/* Phones: the filters are a full-width panel, closed until "Filtreler" is pressed */
@media (max-width: 759px) {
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
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--s3);
    position: sticky;
    bottom: 0;
    padding: var(--s3) 0;
    background: var(--bg);
    border-top: 1px solid var(--line);
  }
  .show { flex: 1 1 12rem; }
}
</style>
