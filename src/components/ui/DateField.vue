<script setup lang="ts">
/**
 * One date, picked from our own month calendar (not the browser's date box; DESIGN.md 5).
 * v-model is "YYYY-MM-DD" or "". Put it in a FormField and pass the slot's id, aria-describedby and aria-invalid:
 *   <FormField :label="..." v-slot="f"><DateField v-model="day" :id="f.id" :invalid="!!f.invalid" /></FormField>
 * The button opens a popover under it. Enter / Space / arrow down opens, arrows move the day, Enter picks, Esc closes.
 */
import { computed, nextTick, ref, useId, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import CalendarMonth from './CalendarMonth.vue'
import { clampIso, parseIso } from './calendar'
import { usePopover } from './usePopover'
import { formatDay, todayIso } from '@/format'
import { t } from '@/i18n'

const model = defineModel<string>({ default: '' })
const props = withDefaults(
  defineProps<{
    min?: string
    max?: string
    id?: string
    invalid?: boolean
    placeholder?: string
    /** Said before the chosen day ("Ders: 14 Eylül 2026"), where no visible label stands beside the field (List tools). */
    prefix?: string
    describedby?: string
    disabled?: boolean
  }>(),
  { min: '', max: '', id: undefined, invalid: false, placeholder: undefined, prefix: undefined, describedby: undefined, disabled: false },
)

const wrap = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const cal = ref<InstanceType<typeof CalendarMonth> | null>(null)
const { open } = usePopover(wrap)
const popId = useId()

const focused = ref('')
const label = computed(() => {
  const day = model.value ? formatDay(model.value) : ''
  return day && props.prefix ? t.filterUi.named(props.prefix, day) : day
})

watch(open, (isOpen) => {
  if (!isOpen) return
  const start = parseIso(model.value) ? model.value : todayIso()
  focused.value = clampIso(start, props.min, props.max)
  void nextTick(() => cal.value?.focusDay())
})

function pick(iso: string): void {
  model.value = iso
  close()
}
function close(): void {
  open.value = false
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
  <div ref="wrap" class="picker-wrap date" @keydown="onKey">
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
      <span>{{ label || placeholder || t.picker.chooseDate }}</span>
    </button>
    <div v-if="open" :id="popId" class="pop" role="dialog" :aria-label="t.picker.calendar">
      <CalendarMonth ref="cal" v-model:focused="focused" :selected="model" :min="min" :max="max" @pick="pick" />
    </div>
  </div>
</template>

<style scoped>
.picker-wrap { position: relative; display: inline-block; max-width: 100%; vertical-align: top; }
.picker-wrap.date { width: min(100%, var(--w-field-date)); }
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
</style>
