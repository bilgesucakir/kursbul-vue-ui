<script setup lang="ts">
/**
 * A number the person types (age, a price, hours). It is applied when the field loses focus or Enter is pressed; a value that does
 * not fit is put back to what it was, an empty field removes the filter.
 * `bare` drops the visible label above (the label becomes the accessible name) for pairs under one group label; `suffix` ("TL") sits inside the field.
 */
import FormField from '@/components/ui/FormField.vue'
import type { FieldWidth } from '@/components/ui/FormField.vue'

const props = withDefaults(
  defineProps<{
    label: string
    modelValue: number | undefined
    min: number
    max: number
    whole?: boolean
    width?: FieldWidth
    bare?: boolean
    suffix?: string
    placeholder?: string
    disabled?: boolean
  }>(),
  { whole: true, width: 'num', bare: false, suffix: undefined, placeholder: undefined },
)
const emit = defineEmits<{ 'update:modelValue': [value: number | undefined] }>()

function apply(e: Event): void {
  const el = e.target as HTMLInputElement
  const raw = el.value.trim().replace(',', '.')
  if (raw === '') {
    emit('update:modelValue', undefined)
    return
  }
  const n = Number(raw)
  const ok = /^\d+(\.\d+)?$/.test(raw) && Number.isFinite(n) && n >= props.min && n <= props.max && (!props.whole || Number.isInteger(n))
  if (ok) emit('update:modelValue', n)
  else el.value = props.modelValue === undefined ? '' : String(props.modelValue) // put the old value back
}
</script>

<template>
  <span v-if="bare" :class="['bare', `w-${width}`, { with: !!suffix }]">
    <input
      type="text"
      :inputmode="whole ? 'numeric' : 'decimal'"
      autocomplete="off"
      :aria-label="label"
      :placeholder="placeholder ?? label"
      :disabled="disabled"
      :value="modelValue ?? ''"
      @change="apply"
      @keydown.enter.prevent="apply"
    />
    <em v-if="suffix" aria-hidden="true">{{ suffix }}</em>
  </span>
  <FormField v-else :label="label" :width="width" v-slot="f">
    <input
      :id="f.id"
      type="text"
      :inputmode="whole ? 'numeric' : 'decimal'"
      autocomplete="off"
      :placeholder="placeholder"
      :disabled="disabled"
      :value="modelValue ?? ''"
      :aria-describedby="f.describedby"
      @change="apply"
      @keydown.enter.prevent="apply"
    />
  </FormField>
</template>

<style scoped>
.bare { position: relative; display: inline-block; width: var(--w-field-num); max-width: 100%; }
.bare.w-money { width: var(--w-field-money); }
.bare input { width: 100%; }
.bare.with input { padding-inline-end: var(--w-unit); }
.bare em { position: absolute; inset-block: 0; inset-inline-end: var(--s3); display: flex; align-items: center; font-style: normal; color: var(--faint); pointer-events: none; }
</style>
