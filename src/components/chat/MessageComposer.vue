<script setup lang="ts">
/**
 * The box under a thread: Enter sends, Shift+Enter is a new line, a "Gönder" button does the same. The text is trimmed
 * (1 to 2000 characters), the characters left show near the limit, and the box is off while a message is on its way.
 * The parent sends (`send`) and calls `clear()` when it went through.
 */
import { computed, ref, useId } from 'vue'
import { MESSAGE_MAX } from '@/api/chat'
import { charsLeft, checkBody, isSendKey } from '@/chat/helpers'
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
    <div class="composer-row">
      <p v-if="error" :id="errorId" class="note error" role="alert" data-test="composer-error">{{ error }}</p>
      <p v-else-if="left !== null" class="note muted" data-test="composer-left" :class="{ over: left < 0 }">
        {{ left < 0 ? t.chat.composer.tooLong(MESSAGE_MAX) : t.chat.composer.left(left) }}
      </p>
      <button type="submit" class="btn" :disabled="busy" data-test="composer-send">
        {{ busy ? t.chat.composer.sending : t.chat.composer.send }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.composer { display: grid; gap: var(--s2); }
.composer textarea { width: 100%; min-height: var(--target); max-height: 10rem; resize: none; }
.composer-row { display: flex; align-items: center; justify-content: flex-end; gap: var(--s3); }
.note { margin: 0 auto 0 0; font-size: var(--fs-small); }
.note.error { color: var(--error); font-weight: var(--fw-label); }
.note.over { color: var(--error); }
</style>
