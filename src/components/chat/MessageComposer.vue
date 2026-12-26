<script setup lang="ts">
/**
 * The box under a thread: Enter sends, Shift+Enter is a new line, the send button does the same. The text is trimmed
 * (1 to 2000 characters), the characters left show near the limit, and the box is off while a message is on its way.
 * The send button is a bare paper-plane icon (no border, no background), centred on the right of the text box (aria-label "Gönder"); Enter and Shift+Enter work as before.
 * The parent sends (`send`) and calls `clear()` when it went through.
 */
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import { MESSAGE_MAX } from '@/api/chat'
import { charsLeft, checkBody, isSendKey } from '@/chat/helpers'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

const props = defineProps<{ busy: boolean; quiet?: boolean }>()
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

/** One row that grows with the text (up to the CSS max-height): the padding above and below is equal, so a single line is centred. */
function fit(): void {
  const el = box.value
  if (!el) return
  el.style.height = 'auto'
  if (el.scrollHeight > 0) el.style.height = `${el.scrollHeight}px`
  // scrollHeight is a rounded number, so the box can end up a hair too low: a scrollbar only when the text is really longer than the max-height
  el.style.overflowY = el.scrollHeight - el.clientHeight > 4 ? 'auto' : 'hidden'
}

function onInput(): void {
  if (error.value) error.value = null
  fit()
}
onMounted(fit)

defineExpose({
  clear(): void {
    text.value = ''
    error.value = null
    void nextTick(fit)
  },
  focus(): void {
    box.value?.focus()
  },
})
</script>

<template>
  <form class="composer" :class="{ quiet }" novalidate @submit.prevent="submit">
    <label :id="labelId" class="visually-hidden" :for="`${labelId}-box`">{{ t.chat.composer.label }}</label>
    <div class="box-wrap">
      <textarea
        :id="`${labelId}-box`"
        ref="box"
        v-model="text"
        rows="1"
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
/* room on the right for the send icon; display: block so no inline line gap makes .box-wrap taller than the box (the icon centres on .box-wrap) */
.composer textarea { display: block; width: 100%; min-height: calc(var(--target) + var(--s3)); max-height: var(--h-composer); resize: none; overflow-y: hidden; line-height: var(--lh); padding-block: var(--s3); padding-right: calc(var(--target) + var(--s2)); }
/* Just the paper-plane icon in green, no box of its own, inside the text box on the right */
.send {
  position: absolute; right: var(--s1); top: 50%; transform: translateY(-50%); width: var(--target); height: var(--target); padding: 0;
  display: inline-grid; place-items: center; border: 0; box-shadow: none; border-radius: var(--radius); background: none; color: var(--success); cursor: pointer;
}
.send:hover:not(:disabled) { background: none; filter: brightness(1.2); }
/* no box for the mouse, but the keyboard focus ring stays (the global :focus-visible rule) */
.send:focus-visible { outline: var(--ring) solid var(--focus); outline-offset: 0; }
.send:disabled { opacity: 0.55; cursor: default; }
.note { margin: 0; font-size: var(--fs-small); }
.note.error { color: var(--error); font-weight: var(--fw-label); }
.note.over { color: var(--error); }

/* Design 3.0 (the user's Mesajlar, under .d3-theme): a pill field, the send button a round blue icon button */
.d3-theme .composer textarea { border-radius: var(--d3-radius-control); padding-inline: var(--s4); padding-right: calc(var(--d3-h-send) + var(--s3)); }
.d3-theme .send { right: var(--s1); width: var(--d3-h-send); height: var(--d3-h-send); border-radius: 50%; background: var(--d3-type-sports); color: var(--d3-on-type); }
.d3-theme .send:hover:not(:disabled) { background: color-mix(in srgb, var(--d3-type-sports), black 12%); filter: none; }
.d3-theme .send:disabled { background: var(--d3-field-hover); color: var(--faint); opacity: 1; }
.d3-theme .note { padding-inline: var(--s4); }

/* The kurum panel (.quiet): a regular field (36px, 12px corner) with a bare blue send icon inside it, no box (owner 2026-12-26) */
.composer.quiet textarea { min-height: var(--field-h); padding: var(--s2) var(--s3); padding-right: calc(var(--btn-h) + var(--s2)); border-radius: var(--radius); }
.composer.quiet .send { width: var(--btn-h); height: var(--btn-h); border-radius: var(--radius); background: none; color: var(--d3-link); }
.composer.quiet .send:hover:not(:disabled) { background: var(--d3-action-soft); }
.composer.quiet .send:disabled { background: none; color: var(--faint); }
.composer.quiet .note { padding-inline: var(--s1); }
</style>
