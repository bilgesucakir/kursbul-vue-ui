<script setup lang="ts">
/**
 * The kurum's "Mesaj gönder" from an application (API doc 21): a textarea (required, trimmed, at most 2000), then
 * POST .../applications/{id}/conversation and on to the thread. The text is never kept anywhere but this field, and is
 * cleared whenever the dialog opens. The parent owns `open`.
 */
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import { MESSAGE_MAX, providerChatApi } from '@/api/chat'
import { ApiError } from '@/api/client'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ open: boolean; providerId: string; applicationId: string }>()
const emit = defineEmits<{ close: [] }>()

const router = useRouter()
const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const bodyId = useId()
const errorId = useId()
const body = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const left = computed(() => MESSAGE_MAX - body.value.trim().length)

function sync(): void {
  const d = dialog.value
  if (!d) return
  if (props.open && !d.open) {
    body.value = ''
    error.value = null
    d.showModal()
  } else if (!props.open && d.open) d.close()
}
onMounted(sync)
watch(() => props.open, sync)
onBeforeUnmount(() => {
  if (dialog.value?.open) dialog.value.close()
})

function onCancel(e: Event): void {
  e.preventDefault()
  if (!busy.value) emit('close')
}

async function send(): Promise<void> {
  const text = body.value.trim()
  if (!text) {
    error.value = t.chatEntry.dialog.bodyRequired
    return
  }
  if (text.length > MESSAGE_MAX) {
    error.value = t.chatEntry.dialog.bodyTooLong(MESSAGE_MAX)
    return
  }
  busy.value = true
  error.value = null
  try {
    const conv = await providerChatApi.startFromApplication(props.providerId, props.applicationId, text)
    body.value = ''
    emit('close')
    await router.push(`/panel/messages/${encodeURIComponent(conv.id)}`)
  } catch (e) {
    error.value = (e instanceof ApiError && t.chatEntry.errors[e.code]) || errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <dialog ref="dialog" class="compose" :aria-labelledby="titleId" @cancel="onCancel">
    <form class="compose-body" novalidate @submit.prevent="send">
      <h2 :id="titleId">{{ t.chatEntry.dialog.title }}</h2>
      <p class="muted">{{ t.chatEntry.dialog.intro }}</p>
      <label :for="bodyId" class="label">{{ t.chatEntry.dialog.body }}</label>
      <textarea
        :id="bodyId"
        v-model="body"
        rows="5"
        :maxlength="MESSAGE_MAX"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        data-test="compose-body"
      />
      <p v-if="left < 100" class="muted small">{{ t.chatEntry.dialog.left(left) }}</p>
      <p v-if="error" :id="errorId" class="field-error" role="alert" data-test="compose-error">{{ error }}</p>
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="busy" data-test="compose-send">{{ busy ? t.chatEntry.dialog.sending : t.chatEntry.dialog.send }}</button>
        <button type="button" class="btn quiet" :disabled="busy" @click="emit('close')">{{ t.dialog.cancel }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.compose { width: min(var(--w-dialog), calc(100vw - 2 * var(--s4))); padding: 0; border: 0; border-radius: var(--card-radius); background: var(--raised); color: var(--ink); box-shadow: var(--shadow-pop); }
.compose::backdrop { background: var(--backdrop); }
.compose-body { padding: var(--s5); }
.compose-body h2 { margin: 0 0 var(--s2); }
.label { display: block; margin: var(--s4) 0 var(--s1); font-weight: var(--fw-label); }
textarea { width: 100%; }
.small { font-size: var(--fs-small); margin: var(--s1) 0 0; }
.btn-row { margin-top: var(--s4); }
</style>
