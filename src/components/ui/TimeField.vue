<script setup lang="ts">
/**
 * A time of day from a short list (half-hours by default), not the browser's time box.
 * v-model is "HH:mm" or "". `min` / `max` ("HH:mm", default 06:00 and 23:30) and `step` (minutes) shape the list;
 * `clearable` adds a "Temizle" button. A value that is not on the list (an old 09:15) is still shown and kept.
 * Keys: Enter / Space / arrow down opens, arrows move, Home / End, Enter picks, Esc closes.
 */
import { computed, nextTick, ref, useId, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { usePopover } from './usePopover'
import { t } from '@/i18n'

const model = defineModel<string>({ default: '' })
const props = withDefaults(
  defineProps<{
    min?: string
    max?: string
    step?: number
    clearable?: boolean
    id?: string
    invalid?: boolean
    placeholder?: string
    describedby?: string
    disabled?: boolean
  }>(),
  { min: '06:00', max: '23:30', step: 30, clearable: false, id: undefined, invalid: false, placeholder: undefined, describedby: undefined, disabled: false },
)

const wrap = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const list = ref<HTMLElement | null>(null)
const { open } = usePopover(wrap)
const popId = useId()
const listId = useId()

function minutes(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}
function text(total: number): string {
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const options = computed(() => {
  const from = minutes(props.min) ?? 0
  const to = minutes(props.max) ?? 24 * 60 - 1
  const step = Math.max(1, props.step)
  const out: string[] = []
  for (let m = from; m <= to; m += step) out.push(text(m))
  const current = model.value
  if (minutes(current) !== null && !out.includes(current)) out.push(current)
  return out.sort()
})

const active = ref('')
const optionId = (v: string) => `${listId}-${v.replace(':', '')}`

watch(open, (isOpen) => {
  if (!isOpen) return
  active.value = options.value.includes(model.value) ? model.value : (options.value[0] ?? '')
  void nextTick(() => {
    list.value?.focus()
    reveal()
  })
})

/** Scrolls the list so the active time is in the middle. */
function reveal(): void {
  const el = list.value
  const opt = active.value ? document.getElementById(optionId(active.value)) : null
  if (el && opt) el.scrollTop = opt.offsetTop - el.clientHeight / 2 + opt.offsetHeight / 2
}
function pick(v: string): void {
  model.value = v
  close()
}
function clear(): void {
  model.value = ''
  close()
}
function close(): void {
  open.value = false
  void nextTick(() => trigger.value?.focus())
}
function move(delta: number): void {
  const i = options.value.indexOf(active.value)
  const next = options.value[Math.min(options.value.length - 1, Math.max(0, i + delta))]
  if (next === undefined) return
  active.value = next
  void nextTick(() => document.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' }))
}
function onListKey(e: KeyboardEvent): void {
  switch (e.key) {
    case 'ArrowDown': e.preventDefault(); move(1); break
    case 'ArrowUp': e.preventDefault(); move(-1); break
    case 'Home': e.preventDefault(); move(-options.value.length); break
    case 'End': e.preventDefault(); move(options.value.length); break
    case 'Enter':
    case ' ':
      e.preventDefault()
      if (active.value) pick(active.value)
      break
  }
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
  <div ref="wrap" class="picker-wrap time" @keydown="onKey">
    <button
      :id="id"
      ref="trigger"
      type="button"
      :class="['picker', { empty: !model }]"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-controls="open ? popId : undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedby"
      :disabled="disabled"
      @click="open = !open"
    >
      <AppIcon name="clock" />
      <span>{{ model || placeholder || t.picker.chooseTime }}</span>
    </button>
    <div v-if="open" :id="popId" class="pop" role="dialog" :aria-label="t.picker.timeList">
      <ul
        :id="listId"
        ref="list"
        class="slots"
        role="listbox"
        tabindex="0"
        :aria-label="t.picker.timeList"
        :aria-activedescendant="active ? optionId(active) : undefined"
        @keydown="onListKey"
      >
        <li
          v-for="o in options"
          :id="optionId(o)"
          :key="o"
          role="option"
          :aria-selected="o === model"
          :class="{ active: o === active }"
          @click="pick(o)"
        >{{ o }}</li>
      </ul>
      <button v-if="clearable" type="button" class="btn quiet clear" @click="clear">{{ t.picker.clear }}</button>
    </div>
  </div>
</template>

<style scoped>
.picker-wrap { position: relative; display: inline-block; max-width: 100%; vertical-align: top; }
.picker-wrap.time { width: min(100%, var(--w-field-time)); }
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
.picker.empty span { color: var(--faint); }
.pop {
  position: absolute; z-index: 20; top: calc(100% + var(--s2)); left: 0;
  min-width: 100%;
  padding: var(--s2); border-radius: var(--card-radius);
  background: var(--raised); box-shadow: var(--shadow-pop);
}
.slots {
  position: relative; margin: 0; padding: 0; list-style: none;
  max-height: var(--h-list); overflow-y: auto; display: flex; flex-direction: column; gap: var(--s0);
  border-radius: var(--radius);
}
.slots:focus-visible { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
.slots li { padding: var(--s2) var(--s3); border-radius: var(--radius); cursor: pointer; font-variant-numeric: tabular-nums; }
.slots li:hover { background: var(--field-hover); }
.slots li.active { background: var(--field-hover); }
.slots:focus-visible li.active { box-shadow: inset 0 0 0 var(--ring) var(--focus); }
.slots li[aria-selected='true'] { background: var(--primary); color: var(--on-primary); font-weight: var(--fw-label); }
.clear { width: 100%; margin-top: var(--s1); }
</style>
