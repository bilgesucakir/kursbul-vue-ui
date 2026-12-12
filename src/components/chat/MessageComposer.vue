<script setup lang="ts">
/**
 * The box under a thread: Enter sends, Shift+Enter is a new line, the send button does the same. The text is trimmed
 * (1 to 2000 characters), the characters left show near the limit, and the box is off while a message is on its way.
 * The send button is a paper-plane icon inside the text box, bottom right (aria-label "Gönder"); Enter and Shift+Enter work as before.
 * The parent sends (`send`) and calls `clear()` when it went through.
 */
import { computed, ref, useId } from 'vue'
import { MESSAGE_MAX } from '@/api/chat'
import { charsLeft, checkBody, isSendKey } from '@/chat/helpers'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

const props = defineProps<{ busy: boolean }>()
const emit = defineEmits<{ send: [body: string] }>()

const text = ref('')
const error = ref<string | null>(null)
const box = ref<HTMLTextAreaElement | null>(null)
const labelId = useId()
const errorId = useId()

const left = computed(() => charsLeft(text.value))

function submit(): void {
  if (props.busy) return
  const c = checkBody(text.value)
  if (!c.ok) {
    error.value = c.error
    return
  }
  error.value = null
  emit('send', c.body)
}

function onKeydown(e: KeyboardEvent): void {
  if (!isSendKey(e)) return
  e.preventDefault()
  submit()
}

function onInput(): void {
  if (error.value) error.value = null
}

defineExpose({
  clear(): void {
    text.value = ''
    error.value = null
  },
  focus(): void {
    box.value?.focus()
  },
})
</script>

<template>
  <form class="composer" novalidate @submit.prevent="submit">
    <label :id="labelId" class="visually-hidden" :for="`${labelId}-box`">{{ t.chat.composer.label }}</label>
    <div class="box-wrap">
      <textarea
        :id="`${labelId}-box`"
        ref="box"
        v-model="text"
        rows="2"
        :placeholder="t.chat.composer.placeholder"
        :disabled="busy"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        data-test="composer-box"
        @keydown="onKeydown"
        @input="onInput"
      />
      <button type="submit" class="send" :disabled="busy" :aria-label="busy ? t.chat.composer.sending : t.chat.composer.send" :title="t.chat.composer.send" data-test="composer-send">
        <AppIcon name="send" />
      </button>
    </div>
    <p v-if="error" :id="errorId" class="note error" role="alert" data-test="composer-error">{{ error }}</p>
    <p v-else-if="left !== null" class="note muted" data-test="composer-left" :class="{ over: left < 0 }">
      {{ left < 0 ? t.chat.composer.tooLong(MESSAGE_MAX) : t.chat.composer.left(left) }}
    </p>
  </form>
</template>

<style scoped>
.composer { display: grid; gap: var(--s2); }
.box-wrap { position: relative; }
/* room on the right for the send icon */
.composer textarea { width: 100%; min-height: calc(var(--target) + var(--s5)); max-height: 10rem; resize: none; padding-right: calc(var(--target) + var(--s2)); }
/* Just the paper-plane icon in green, no box of its own, inside the text box on the right */
.send {
  position: absolute; right: var(--s1); bottom: var(--s1); width: var(--target); height: var(--target); padding: 0;
  display: inline-grid; place-items: center; border-radius: var(--radius); background: transparent; color: var(--success);
}
.send:hover:not(:disabled) { background: var(--success-soft); }
.send:disabled { opacity: 0.55; cursor: default; }
.note { margin: 0; font-size: var(--fs-small); }
.note.error { color: var(--error); font-weight: var(--fw-label); }
.note.over { color: var(--error); }
</style>
