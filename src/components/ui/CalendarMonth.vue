<script setup lang="ts">
/**
 * One month as a grid of days, shared by DateField and DateRangeField (not used on its own).
 * Monday first. `focused` is the day the keyboard is on (it also decides which month shows);
 * `selected` marks one day, `rangeFrom` / `rangeTo` mark a range. A click or Enter on a day emits `pick`.
 * Keys: arrows move by day / week, Home / End to the week's ends, PageUp / PageDown by month (Shift: year).
 */
import { computed, nextTick, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { addDays, addMonths, clampIso, monthWeeks, parseIso } from './calendar'
import { formatDay, todayIso } from '@/format'
import { t } from '@/i18n'

const props = withDefaults(
  defineProps<{
    focused: string
    selected?: string
    rangeFrom?: string
    rangeTo?: string
    min?: string
    max?: string
  }>(),
  { selected: '', rangeFrom: '', rangeTo: '', min: '', max: '' },
)
const emit = defineEmits<{ 'update:focused': [iso: string]; pick: [iso: string] }>()

const root = ref<HTMLElement | null>(null)
const today = todayIso()

const view = computed(() => {
  const d = parseIso(props.focused) ?? new Date()
  return { year: d.getFullYear(), month: d.getMonth() }
})
const weeks = computed(() => monthWeeks(view.value.year, view.value.month))
const title = computed(() => `${t.date.months[view.value.month]} ${view.value.year}`)

const monthFirst = computed(() => `${view.value.year}-${String(view.value.month + 1).padStart(2, '0')}-01`)
const prevDisabled = computed(() => !!props.min && monthFirst.value <= props.min)
const nextDisabled = computed(() => !!props.max && addMonths(monthFirst.value, 1) > props.max)

function off(iso: string): boolean {
  return (!!props.min && iso < props.min) || (!!props.max && iso > props.max)
}
function isEdge(iso: string): boolean {
  return iso === props.selected || iso === props.rangeFrom || iso === props.rangeTo
}
function inRange(iso: string): boolean {
  return !!props.rangeFrom && !!props.rangeTo && iso > props.rangeFrom && iso < props.rangeTo
}

function move(iso: string): void {
  emit('update:focused', clampIso(iso, props.min, props.max))
}
function shiftMonth(n: number): void {
  move(addMonths(props.focused, n))
}

/** Puts the keyboard on the focused day (after a move, or when a popover opens). */
async function focusDay(): Promise<void> {
  await nextTick()
  root.value?.querySelector<HTMLElement>('button[tabindex="0"][data-iso]')?.focus()
}
defineExpose({ focusDay })

function onKey(e: KeyboardEvent): void {
  const f = props.focused
  const weekday = ((parseIso(f)?.getDay() ?? 1) + 6) % 7
  let next: string | null = null
  switch (e.key) {
    case 'ArrowLeft': next = addDays(f, -1); break
    case 'ArrowRight': next = addDays(f, 1); break
    case 'ArrowUp': next = addDays(f, -7); break
    case 'ArrowDown': next = addDays(f, 7); break
    case 'Home': next = addDays(f, -weekday); break
    case 'End': next = addDays(f, 6 - weekday); break
    case 'PageUp': next = addMonths(f, e.shiftKey ? -12 : -1); break
    case 'PageDown': next = addMonths(f, e.shiftKey ? 12 : 1); break
  }
  if (next === null) return
  e.preventDefault()
  move(next)
  void focusDay()
}
</script>

<template>
  <div ref="root" class="cal">
    <div class="cal-head">
      <button type="button" class="nav" :aria-label="t.picker.prevMonth" :disabled="prevDisabled" @click="shiftMonth(-1)">
        <AppIcon name="chevron-left" />
      </button>
      <strong aria-live="polite">{{ title }}</strong>
      <button type="button" class="nav" :aria-label="t.picker.nextMonth" :disabled="nextDisabled" @click="shiftMonth(1)">
        <AppIcon name="chevron-right" />
      </button>
    </div>
    <div role="grid" :aria-label="title" @keydown="onKey">
      <div role="row" class="week">
        <span v-for="w in t.picker.weekdays" :key="w" role="columnheader" class="dow">{{ w }}</span>
      </div>
      <div v-for="(week, i) in weeks" :key="i" role="row" class="week">
        <template v-for="(c, j) in week" :key="j">
          <button
            v-if="c"
            type="button"
            role="gridcell"
            :data-iso="c.iso"
            :class="['day', { edge: isEdge(c.iso), in: inRange(c.iso), today: c.iso === today }]"
            :aria-selected="isEdge(c.iso)"
            :aria-label="formatDay(c.iso)"
            :aria-current="c.iso === today ? 'date' : undefined"
            :tabindex="c.iso === focused ? 0 : -1"
            :disabled="off(c.iso)"
            @click="emit('pick', c.iso)"
          >{{ c.day }}</button>
          <span v-else role="presentation" />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cal { width: var(--w-calendar); max-width: 100%; }
.cal-head { display: flex; align-items: center; justify-content: space-between; padding: 0 var(--s1) var(--s2); }
.cal-head strong { font-weight: var(--fw-strong); }
.nav {
  display: inline-grid; place-items: center; width: var(--size-day); height: var(--size-day);
  border: 0; border-radius: var(--radius); background: none; color: var(--muted); cursor: pointer;
}
.nav:hover:not(:disabled) { background: var(--field-hover); color: var(--ink); }
.nav:disabled { opacity: 0.35; cursor: default; }
.week { display: grid; grid-template-columns: repeat(7, 1fr); gap: var(--s0); margin-bottom: var(--s0); text-align: center; }
.dow { font-size: var(--fs-small); color: var(--faint); font-weight: var(--fw-label); padding-bottom: var(--s1); }
.day {
  height: var(--size-day); border: 0; border-radius: var(--radius); background: none; color: var(--ink);
  cursor: pointer; font-variant-numeric: tabular-nums;
}
.day:hover:not(:disabled) { background: var(--field-hover); }
.day:disabled { color: var(--faint); opacity: 0.45; cursor: default; }
.day.in { background: var(--primary-soft); border-radius: 0; color: var(--primary-text); }
.day.today { box-shadow: inset 0 0 0 1px var(--faint); }
.day.edge, .day.edge:hover:not(:disabled) { background: var(--primary); color: var(--on-primary); font-weight: var(--fw-strong); }
</style>
