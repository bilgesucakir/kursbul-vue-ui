<script setup lang="ts">
/**
 * A number the person types (age, a price, hours). It is applied when the field loses focus or Enter is pressed; a value that does
 * not fit is put back to what it was, an empty field removes the filter.
 */
import FormField from '@/components/ui/FormField.vue'

const props = withDefaults(
  defineProps<{ label: string; modelValue: number | undefined; min: number; max: number; whole?: boolean; hint?: string }>(),
  { whole: true },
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
  <FormField :label="label" :hint="hint" v-slot="f">
    <input
      :id="f.id"
      type="text"
      :inputmode="whole ? 'numeric' : 'decimal'"
      autocomplete="off"
      :value="modelValue ?? ''"
      :aria-describedby="f.describedby"
      @change="apply"
      @keydown.enter.prevent="apply"
    />
  </FormField>
</template>
