<script setup lang="ts">
/**
 * "Şikayet et": one dialog for every report (a message, a course, a kurum, a picture), API doc 21.
 * Asks for a short reason (1 to 500 characters), sends it as the signed-in account and says the outcome in words.
 * The reason never goes into an address or a log. One open report per target: 409 ALREADY_REPORTED is said kindly.
 * The parent owns `open`; `done` fires after a report was saved (the parent may show a notice), `close` on cancel or after done.
 */
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { ApiError } from '@/api/client'
import { REPORT_REASON_MAX, reportApi, type ReportTarget } from '@/api/chat'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ open: boolean; targetType: ReportTarget; targetId: string }>()
const emit = defineEmits<{ close: []; done: [] }>()

const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const reasonId = useId()
const errorId = useId()
const reason = ref('')
const busy = ref(false)
const error = ref<string | null>(null)

const title = computed(() => t.report.titles[props.targetType] ?? t.report.titles.COURSE)
const left = computed(() => REPORT_REASON_MAX - reason.value.trim().length)

function sync(): void {
  const d = dialog.value
  if (!d) return
  if (props.open && !d.open) {
    reason.value = ''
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
  const text = reason.value.trim()
  if (!text) {
    error.value = t.report.reasonRequired
    return
  }
  if (text.length > REPORT_REASON_MAX) {
    error.value = t.report.reasonTooLong(REPORT_REASON_MAX)
    return
  }
  const accountId = session.state.accountId
  if (!accountId) return
  busy.value = true
  error.value = null
  try {
    await reportApi.create(accountId, { targetType: props.targetType, targetId: props.targetId, reason: text })
    emit('done')
    emit('close')
  } catch (e) {
    error.value = e instanceof ApiError && e.code === 'ALREADY_REPORTED' ? t.report.already : errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <dialog ref="dialog" class="report" :aria-labelledby="titleId" @cancel="onCancel">
    <form class="report-body" novalidate @submit.prevent="send">
      <h2 :id="titleId">{{ title }}</h2>
      <p class="muted">{{ t.report.intro }}</p>
      <label :for="reasonId" class="label">{{ t.report.reason }}</label>
      <textarea
        :id="reasonId"
        v-model="reason"
        rows="4"
        :maxlength="REPORT_REASON_MAX"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
        data-test="report-reason"
      />
      <p v-if="left < 50" class="muted small">{{ t.report.left(left) }}</p>
      <p v-if="error" :id="errorId" class="field-error" role="alert">{{ error }}</p>
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="busy" data-test="report-send">{{ t.report.send }}</button>
        <button type="button" class="btn quiet" :disabled="busy" @click="emit('close')">{{ t.dialog.cancel }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.report { width: min(var(--w-dialog), calc(100vw - 2 * var(--s4))); padding: 0; border: 0; border-radius: var(--card-radius); background: var(--raised); color: var(--ink); box-shadow: var(--shadow-pop); }
.report::backdrop { background: var(--backdrop); }
.report-body { padding: var(--s5); }
.report-body h2 { margin: 0 0 var(--s2); }
.label { display: block; margin: var(--s4) 0 var(--s1); font-weight: var(--fw-label); }
textarea { width: 100%; }
.small { font-size: var(--fs-small); margin: var(--s1) 0 0; }
.btn-row { margin-top: var(--s4); }
</style>
