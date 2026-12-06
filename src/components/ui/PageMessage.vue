<script setup lang="ts">
/**
 * A message at the top of the content area. There are no floating toasts (DESIGN.md):
 * success and error messages stay until the next action. The wrapper is a live region that is always
 * in the page, so a message that appears is announced by screen readers.
 */
import { computed, useSlots } from 'vue'

const props = withDefaults(
  defineProps<{
    kind: 'info' | 'success' | 'error' | 'warning'
    message?: string | null
  }>(),
  { message: null },
)

const slots = useSlots()
const visible = computed(() => !!props.message || !!slots.default)
</script>

<template>
  <div class="page-message" :aria-live="kind === 'error' ? 'assertive' : 'polite'" aria-atomic="true">
    <div v-if="visible" :class="['alert', kind === 'success' ? 'ok' : kind]">
      <slot>{{ message }}</slot>
    </div>
  </div>
</template>
