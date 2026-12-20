<script setup lang="ts">
/**
 * The filters of the course search (API doc 18, exactly what it supports). Every change is sent up as a whole new set of filters; the page
 * writes it into the address, so back and shared links work. Sports-only filters show only when Spor is chosen; Sınıf is always there and picking a grade also picks Eğitim.
 * The place (Konum) comes in through the `place` slot: the page owns the reference lists. From 960px the panel is a column beside the
 * results; below that it fills the screen when opened, and "Sonuçları göster" closes it again.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, useId, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FilterGroup from '@/components/ui/FilterGroup.vue'
import { FILTER_TABS } from '@/components/ui/filterTabs'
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

/** `sheet`: Design 3.0 (Kurs ara): the filters are a full-screen sheet at every width, opened by the funnel in the search bar. */
const props = defineProps<{ filters: SearchFilters; total: number | null; open: boolean; sheet?: boolean }>()
const emit = defineEmits<{ change: [filters: SearchFilters]; clear: []; close: [] }>()

const heading = ref<HTMLElement | null>(null)

/** Design 3.0 window: the groups are tabs (list at the left, the chosen group at the right) */
const activeTab = ref<string | null>(null)
const tabsEl = ref<HTMLElement | null>(null)
provide(FILTER_TABS, props.sheet ? { active: activeTab, select: (key) => (activeTab.value = key), target: tabsEl } : null)
// The chosen tab stays in view (the list scrolls sideways on phones)
watch(activeTab, async () => {
  await nextTick()
  tabsEl.value?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
})
/** Up/Down (Left/Right on phones), Home, End move between the tabs and choose them */
function onTabKey(e: KeyboardEvent): void {
  const list = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]')]
  const i = list.indexOf(document.activeElement as HTMLButtonElement)
  if (i < 0) return
  const next = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key]
  if (next === undefined) return
  e.preventDefault()
  const tab = list[(next + list.length) % list.length]
  tab.focus()
  tab.click()
}
const narrowQuery = ref(false)
const narrow = computed(() => props.sheet === true || narrowQuery.value)
let query: MediaQueryList | null = null
const onQuery = (e: MediaQueryListEvent): void => {
  narrowQuery.value = e.matches
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && props.open && narrow.value) emit('close')
}

onMounted(() => {
  query = typeof window.matchMedia === 'function' ? window.matchMedia(`(max-width: ${BREAKPOINT_WIDE - 1}px)`) : null
  narrowQuery.value = query?.matches ?? false
  query?.addEventListener('change', onQuery)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  query?.removeEventListener('change', onQuery)
  document.removeEventListener('keydown', onKey)
  lockPage(false)
})

// While the filters cover the page, the page behind does not scroll: one scrollbar, the filters' own (owner, 2026-12-18)
function lockPage(on: boolean): void {
  document.documentElement.classList.toggle('scroll-locked', on)
}
watch(() => props.open && (props.sheet || narrow.value), lockPage, { immediate: true })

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
    :class="['panel', { open, sheet }]"
    :role="narrow ? 'dialog' : undefined"
    :aria-modal="narrow && open ? 'true' : undefined"
    :aria-labelledby="narrow ? 'filter-title' : undefined"
    :aria-label="narrow ? undefined : t.search.filtersTitle"
    data-test="filter-panel"
    @click.self="sheet && emit('close')"
  >
    <div class="head">
      <h2 id="filter-title" ref="heading" tabindex="-1">{{ t.search.filtersTitle }}</h2>
      <button v-if="count > 0" type="button" class="btn quiet" data-test="clear-filters" @click="emit('clear')">{{ t.search.clearFilters }}</button>
      <!-- The sheet's own close, at the top right (Esc and the phone's back button close it too) -->
      <button v-if="narrow" type="button" class="btn quiet icon sheet-close" :aria-label="t.filterUi.close" data-test="filters-close" @click="emit('close')"><AppIcon name="close" /></button>
    </div>

    <div class="box">
      <div v-if="sheet" id="filter-tabs" ref="tabsEl" class="tabs" role="tablist" aria-orientation="vertical" :aria-label="t.search.filtersTitle" @keydown="onTabKey" />
      <div class="groups fgroups">
        <slot name="place" />

        <FilterGroup single icon="type-sports" tone="--d3-type-sports" :name="t.search.group.typeBranch" :value="typeSummary">
          <TypeBranchFilter :types="f.types" :branch-ids="f.branchIds" @change="(types, ids) => emit('change', withTypesAndBranches(filters, types, ids))" />
        </FilterGroup>

        <FilterGroup icon="user" tone="--d3-type-music" :name="`${t.search.group.age} / ${t.search.group.grade}`" :value="ageSummary">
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

        <FilterGroup single icon="circle-dot" tone="--d3-type-crafts" :name="t.search.group.format" :value="formatSummary">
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

        <FilterGroup single icon="calendar" tone="--d3-type-art" :name="t.search.group.days" :value="daysSummary">
          <CheckGroup compact :legend="t.search.group.days" :options="dayChoices" :model-value="f.days?.map(String)" @update:model-value="set('days', $event.map(Number))" />
        </FilterGroup>

        <FilterGroup single icon="clock" tone="--d3-type-education" :name="t.search.time" :value="timeSummary">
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

        <FilterGroup single icon="tag" tone="--d3-type-sports" :name="t.search.group.price" :value="priceSummary">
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

        <FilterGroup v-if="hasSports" icon="type-sports" tone="--d3-type-sports" :name="t.search.group.sports" :value="sportsSummary">
          <RadioGroup :legend="t.search.gender" :options="genderChoices" :model-value="f.gender ?? ''" @update:model-value="set('gender', ($event || null) as never)" />
          <RadioGroup :legend="t.search.tryout" :options="tryoutChoices" :model-value="tryoutMode" @update:model-value="onTryout" />
          <fieldset class="group">
            <legend>{{ t.search.group.sports }}</legend>
            <div class="chips"><FlagChip :label="t.search.para" :model-value="f.para === true" @update:model-value="flag('para', $event)" /></div>
          </fieldset>
        </FilterGroup>

        <FilterGroup icon="filter" tone="--d3-type-music" :name="t.search.group.more" :value="moreSummary">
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

        <FilterGroup icon="access" tone="--d3-type-education" :name="t.search.group.accessibility" :value="accessSummary">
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

/* Design 3.0: the filters are a window in the middle of a dimmed page (full screen on phones), opened by the funnel.
   A navy head like the page band; at the left the list of filters (coloured icon, the set value under the name), at the right the chosen one, always open. */
.panel.sheet { display: none; }
.panel.sheet.open { display: grid; place-content: center; grid-template-columns: min(100%, var(--d3-w-dialog)); position: fixed; inset: 0; z-index: 20; padding: var(--s4); background: var(--d3-scrim); }
.panel.sheet > .head { margin: 0; padding: var(--s3) var(--s3) var(--s3) var(--s5); border-radius: var(--d3-radius-card) var(--d3-radius-card) 0 0; background: var(--d3-band); color: var(--d3-on-band); box-shadow: inset 0 calc(-1 * var(--d3-h-stripe)) 0 var(--d3-type-sports); padding-bottom: calc(var(--s3) + var(--d3-h-stripe)); }
.panel.sheet > .head h2 { font-size: var(--fs-title); font-weight: var(--fw-brand); letter-spacing: -0.02em; color: var(--d3-on-band); }
.panel.sheet > .head .btn.quiet { color: var(--d3-on-band); border-radius: var(--radius-pill); }
.panel.sheet > .head .btn.quiet:hover { background: var(--d3-glass-hover); }
.panel.sheet .box { display: grid; grid-template-columns: var(--d3-w-tabs) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; height: min(var(--d3-h-dialog), 100dvh - var(--d3-dialog-margin)); border-radius: 0 0 var(--d3-radius-card) var(--d3-radius-card); overflow: hidden; background: var(--surface); }
.panel.sheet .tabs { grid-row: 1; display: flex; flex-direction: column; gap: var(--s1); padding: var(--s2); overflow-y: auto; overscroll-behavior: contain; background: var(--bg); }
.panel.sheet .groups.fgroups { grid-row: 1; display: block; padding: var(--s5); overflow-y: auto; overscroll-behavior: contain; }
.panel.sheet .actions { grid-column: 1 / -1; display: flex; justify-content: flex-end; padding: var(--s3) var(--s5); background: var(--surface); box-shadow: 0 -1px 0 var(--field); }
.panel.sheet .show { flex: 0 0 auto; min-height: var(--d3-h-field); padding-inline: var(--s6); border-radius: var(--radius-pill); font-weight: var(--fw-brand); }
.panel.sheet :deep(.fg-tab) { display: flex; align-items: center; gap: var(--s3); width: 100%; min-height: var(--target); padding: var(--s2) var(--s3); border: 0; border-radius: var(--s3); background: none; color: var(--ink); font: inherit; font-weight: var(--fw-strong); text-align: start; cursor: pointer; }
.panel.sheet :deep(.fg-tab:hover) { background: var(--field); }
.panel.sheet :deep(.fg-tab[aria-selected='true']) { background: var(--surface); box-shadow: inset var(--s1) 0 0 var(--c, var(--d3-action)); }
.panel.sheet :deep(.fg-icon) { flex: none; display: grid; place-items: center; width: var(--d3-size-fg-icon); height: var(--d3-size-fg-icon); border-radius: 50%; background: var(--c, var(--d3-action)); color: var(--d3-on-type); }
.panel.sheet :deep(.fg-icon svg) { width: var(--d3-size-fg-glyph); height: var(--d3-size-fg-glyph); }
.panel.sheet :deep(.fg-text) { display: flex; flex-direction: column; min-width: 0; }
.panel.sheet :deep(.fg-tab .fg-value) { font-size: var(--fs-small); font-weight: var(--fw-label); color: var(--primary-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.panel.sheet :deep(.fg-title) { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); font-size: var(--fs-title); font-weight: var(--fw-brand); letter-spacing: -0.02em; }
.panel.sheet :deep(.fg-title)::before { content: ''; width: var(--s2); height: 1.2em; border-radius: var(--s1); background: var(--c, var(--d3-action)); }
.panel.sheet :deep(.fg-pane > .fg-body) { display: flex; flex-direction: column; gap: var(--s5); padding: 0; }
@media (max-width: 599px) {
  .panel.sheet.open { padding: 0; place-content: stretch; grid-template-columns: 100%; grid-template-rows: auto minmax(0, 1fr); }
  .panel.sheet > .head { border-radius: 0; }
  .panel.sheet .box { height: auto; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; border-radius: 0; }
  .panel.sheet .tabs { flex-direction: row; overflow: auto hidden; }
  .panel.sheet :deep(.fg-tab) { width: auto; flex: none; white-space: nowrap; }
  .panel.sheet :deep(.fg-tab[aria-selected='true']) { box-shadow: inset 0 calc(-1 * var(--s1)) 0 var(--c, var(--d3-action)); }
  .panel.sheet :deep(.fg-tab .fg-value) { display: none; }
  .panel.sheet .groups.fgroups { grid-row: 2; padding: var(--s4); }
  .panel.sheet .actions { grid-row: 3; }
  .panel.sheet .show { flex: 1 1 auto; }
}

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
