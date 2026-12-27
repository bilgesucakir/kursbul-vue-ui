<script setup lang="ts">
/**
 * A date range from our own calendar. v-model is { from, to } ("YYYY-MM-DD" or "" each).
 * The first click sets the start, the second the end (swapped when earlier); the model changes on the second
 * click, so a half-picked range never reaches the screen. The chips "Bu ay", "Geçen ay", "Bu yıl" set a whole range at once and leave
 * the calendar open on that range (owner, 2026-12-27), so the person sees what was picked and can still change it.
 */
import { computed, nextTick, ref, useId, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import CalendarMonth from './CalendarMonth.vue'
import { clampIso, formatShortDay, parseIso, quickRange } from './calendar'
import { usePopover } from './usePopover'
import { todayIso } from '@/format'
import { t } from '@/i18n'

export interface DateRange {
  from: string
  to: string
}

const model = defineModel<DateRange>({ default: () => ({ from: '', to: '' }) })
const props = withDefaults(
  defineProps<{ min?: string; max?: string; id?: string; invalid?: boolean; placeholder?: string; describedby?: string; disabled?: boolean }>(),
  { min: '', max: '', id: undefined, invalid: false, placeholder: undefined, describedby: undefined, disabled: false },
)

const wrap = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const cal = ref<InstanceType<typeof CalendarMonth> | null>(null)
const { open } = usePopover(wrap)
const popId = useId()

const focused = ref('')
type Quick = 'thisMonth' | 'lastMonth' | 'thisYear'
const QUICK: Quick[] = ['thisMonth', 'lastMonth', 'thisYear']
/** The first click of a range in progress; '' when none. */
const anchor = ref('')

const label = computed(() => {
  const { from, to } = model.value
  if (from && to) return `${formatShortDay(from)} – ${formatShortDay(to)}`
  return from ? `${formatShortDay(from)} –` : ''
})
const shownFrom = computed(() => (anchor.value ? anchor.value : model.value.from))
const shownTo = computed(() => (anchor.value ? '' : model.value.to))

watch(open, (isOpen) => {
  if (!isOpen) return
  anchor.value = ''
  const start = parseIso(model.value.from) ? model.value.from : todayIso()
  focused.value = clampIso(start, props.min, props.max)
  void nextTick(() => cal.value?.focusDay())
})

function set(from: string, to: string): void {
  model.value = { from, to }
  close()
}
function pick(iso: string): void {
  if (!anchor.value) {
    anchor.value = iso
    return
  }
  const a = anchor.value
  set(iso < a ? iso : a, iso < a ? a : iso)
}
function quick(kind: Quick): void {
  const r = quickOf(kind)
  anchor.value = ''
  model.value = r
  focused.value = r.from
}
function quickOf(kind: Quick): DateRange {
  const r = quickRange(kind, todayIso())
  return { from: clampIso(r.from, props.min, props.max), to: clampIso(r.to, props.min, props.max) }
}
const isQuick = (kind: Quick): boolean => {
  const r = quickOf(kind)
  return !anchor.value && model.value.from === r.from && model.value.to === r.to
}
function close(): void {
  open.value = false
  anchor.value = ''
  void nextTick(() => trigger.value?.focus())
}
function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape' && open.value) {
    e.preventDefault()
    e.stopPropagation()
    close()
  } else if (e.key === 'ArrowDown' && !open.value && e.target === trigger.value) {
    e.preventDefault()
    open.value = true
  }
}
</script>

<template>
  <div ref="wrap" class="picker-wrap range" @keydown="onKey">
    <button
      :id="id"
      ref="trigger"
      type="button"
      :class="['picker', { empty: !label }]"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-controls="open ? popId : undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedby"
      :disabled="disabled"
      @click="open = !open"
    >
      <AppIcon name="calendar" />
      <span>{{ label || placeholder || t.picker.chooseRange }}</span>
    </button>
    <div v-if="open" :id="popId" class="pop" role="dialog" :aria-label="t.picker.calendar">
      <CalendarMonth
        ref="cal"
        v-model:focused="focused"
        :range-from="shownFrom"
        :range-to="shownTo"
        :min="min"
        :max="max"
        @pick="pick"
      />
      <div class="chips quick" role="group" :aria-label="t.picker.quick">
        <button v-for="k in QUICK" :key="k" type="button" class="chip" :aria-pressed="isQuick(k)" @click="quick(k)">{{ t.picker[k] }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.picker-wrap { position: relative; display: inline-block; max-width: 100%; vertical-align: top; }
.picker-wrap.range { width: min(100%, var(--w-field-range)); }
.picker {
  white-space: nowrap;
  display: flex; align-items: center; gap: var(--s3); width: 100%;
  min-height: var(--target); padding: 0 var(--s3);
  border: 1px solid transparent; border-radius: var(--radius);
  background: var(--field); color: var(--ink);
  font: inherit; font-size: var(--fs-text); text-align: start; cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition: background-color 0.12s, border-color 0.12s;
}
.picker:hover:not(:disabled) { background: var(--field-hover); }
.picker:focus-visible, .picker[aria-expanded='true'] { outline: none; border-color: var(--focus); }
.picker[aria-invalid='true'] { border-color: var(--error); }
.picker:disabled { opacity: 0.5; cursor: not-allowed; }
.picker .icon { color: var(--faint); }
.picker span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.picker.empty span { color: var(--faint); }
.pop {
  position: absolute; z-index: 20; top: calc(100% + var(--s2)); left: 0;
  max-width: calc(100vw - 2 * var(--s4));
  padding: var(--s2); border-radius: var(--card-radius);
  background: var(--raised); box-shadow: var(--shadow-pop);
}
.quick { padding: var(--s3) var(--s1) var(--s1); gap: var(--s2); }
</style>
