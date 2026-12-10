<script setup lang="ts">
/**
 * A message at the top of the content area. There are no floating toasts (DESIGN.md): the message sits in the page.
 * It has a close button (×). Success and info messages go away by themselves after a few seconds; errors and warnings
 * stay until they are closed or the problem is fixed. `sticky` keeps a standing note (an archived course, a plan limit)
 * on the page. The wrapper is a live region that is always in the page, so a message that appears is announced by screen readers.
 */
import { computed, onBeforeUnmount, ref, useSlots, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

/** How long a success or info message stays (milliseconds). */
const AUTO_HIDE_MS = 5000

const props = withDefaults(
  defineProps<{
    kind: 'info' | 'success' | 'error' | 'warning'
    message?: string | null
    /** Never hides by itself (a standing note, not the answer to an action). */
    sticky?: boolean
  }>(),
  { message: null, sticky: false },
)
const emit = defineEmits<{ close: [] }>()

const slots = useSlots()
const closed = ref(false)
const present = computed(() => !!props.message || !!slots.default)
const visible = computed(() => present.value && !closed.value)
const autoHides = computed(() => !props.sticky && (props.kind === 'success' || props.kind === 'info'))

let timer: ReturnType<typeof setTimeout> | undefined
function stop(): void {
  if (timer !== undefined) clearTimeout(timer)
  timer = undefined
}
function close(): void {
  stop()
  closed.value = true
  emit('close')
}

// A new text shows again; a message that went away stays away until something else is shown.
watch(
  () => props.message,
  () => {
    closed.value = false
  },
)
watch(present, (p) => {
  if (!p) closed.value = false
})
watch(
  [visible, autoHides, () => props.message],
  () => {
    stop()
    if (visible.value && autoHides.value) timer = setTimeout(close, AUTO_HIDE_MS)
  },
  { immediate: true },
)
onBeforeUnmount(stop)
</script>

<template>
  <div class="page-message" :aria-live="kind === 'error' ? 'assertive' : 'polite'" aria-atomic="true">
    <div v-if="visible" :class="['alert', 'closable', kind === 'success' ? 'ok' : kind]">
      <div class="alert-text"><slot>{{ message }}</slot></div>
      <button type="button" class="alert-close" :aria-label="t.ui.closeMessage" data-test="message-close" @click="close">
        <AppIcon name="close" />
      </button>
    </div>
  </div>
</template>
