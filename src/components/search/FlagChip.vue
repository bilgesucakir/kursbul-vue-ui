<script setup lang="ts">
/** One on / off filter as a chip (a checkbox inside, so the keyboard and screen readers get a real checkbox). */
defineProps<{ label: string; modelValue: boolean }>()
defineEmits<{ 'update:modelValue': [on: boolean] }>()
</script>

<template>
  <label class="chip">
    <input type="checkbox" :checked="modelValue" @change="$emit('update:modelValue', ($event.target as HTMLInputElement).checked)" />
    <span>{{ label }}</span>
  </label>
</template>

<style scoped>
.chip { position: relative; }
</style>
