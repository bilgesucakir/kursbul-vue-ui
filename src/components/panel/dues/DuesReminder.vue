<script setup lang="ts">
/**
 * "Ödeme hatırlatması" of a MONTHLY, paid course (API doc 33): the payment period of the month ("her ayın 1 – 5 arası").
 * On the first day students with no record for the month get a reminder, on the last day the still-unpaid ones. Off: a line and
 * "Aç". On: the two day selects with Kaydet and "Kapat". The value comes from the dues list (`reminder`); a change is sent here and
 * the parent hears about it through `changed`. Without write access (no plan feature) it only says what is set.
 */
import { computed, ref, watch } from 'vue'
import { duesApi } from '@/api/dues'
import type { DuesReminder } from '@/api/types'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ providerId: string; courseId: string; reminder: DuesReminder | null; canWrite: boolean }>()
const emit = defineEmits<{ changed: [value: DuesReminder]; notice: [kind: 'success' | 'error', text: string] }>()

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
const DEFAULT_START = 1
const DEFAULT_END = 5

const enabled = computed(() => props.reminder?.enabled === true)
const editing = ref(false)
const start = ref(props.reminder?.startDay ?? DEFAULT_START)
const end = ref(props.reminder?.endDay ?? DEFAULT_END)
const busy = ref(false)
const error = ref('')

watch(
  () => props.reminder,
  (r) => {
    start.value = r?.startDay ?? DEFAULT_START
    end.value = r?.endDay ?? DEFAULT_END
  },
)
/** The days form is shown while the reminder is on or while it is being switched on. */
const showForm = computed(() => props.canWrite && (enabled.value || editing.value))

function turnOn(): void {
  error.value = ''
  start.value = DEFAULT_START
  end.value = DEFAULT_END
  editing.value = true
}
function cancel(): void {
  error.value = ''
  editing.value = false
}

async function save(): Promise<void> {
  if (busy.value || !props.canWrite) return
  error.value = ''
  if (start.value > end.value) {
    error.value = t.dues.reminder.order
    return
  }
  busy.value = true
  try {
    const res = await duesApi.saveReminder(props.providerId, props.courseId, { startDay: start.value, endDay: end.value })
    editing.value = false
    emit('changed', res)
    emit('notice', 'success', t.dues.reminder.saved)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function turnOff(): Promise<void> {
  if (busy.value || !props.canWrite) return
  error.value = ''
  busy.value = true
  try {
    await duesApi.removeReminder(props.providerId, props.courseId)
    editing.value = false
    emit('changed', { enabled: false, startDay: null, endDay: null })
    emit('notice', 'success', t.dues.reminder.removed)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="reminder" aria-labelledby="dues-reminder-title" data-test="reminder">
    <h3 id="dues-reminder-title">{{ t.dues.reminder.title }}</h3>

    <p v-if="!showForm" class="state" data-test="reminder-state">
      <template v-if="enabled && reminder?.startDay != null && reminder?.endDay != null">{{ t.dues.reminder.summary(reminder.startDay, reminder.endDay) }}</template>
      <template v-else>{{ t.dues.reminder.off }}</template>
      <button v-if="canWrite && !enabled" type="button" class="btn secondary small" data-test="reminder-on" @click="turnOn">{{ t.dues.reminder.turnOn }}</button>
    </p>

    <form v-else class="days" novalidate @submit.prevent="save">
      <span>{{ t.dues.reminder.everyMonth }}</span>
      <select v-model.number="start" :aria-label="t.dues.reminder.startDay" data-test="reminder-start">
        <option v-for="d in DAYS" :key="d" :value="d">{{ d }}</option>
      </select>
      <span>{{ t.dues.reminder.to }}</span>
      <select v-model.number="end" :aria-label="t.dues.reminder.endDay" data-test="reminder-end">
        <option v-for="d in DAYS" :key="d" :value="d">{{ d }}</option>
      </select>
      <span>{{ t.dues.reminder.after }}</span>
      <button type="submit" class="btn small" :disabled="busy" data-test="reminder-save">{{ busy ? t.dues.reminder.saving : t.dues.reminder.save }}</button>
      <button v-if="enabled" type="button" class="btn quiet small" :disabled="busy" data-test="reminder-off" @click="turnOff">{{ t.dues.reminder.turnOff }}</button>
      <button v-else type="button" class="btn quiet small" :disabled="busy" data-test="reminder-cancel" @click="cancel">{{ t.dues.reminder.cancel }}</button>
    </form>

    <p v-if="error" class="err" role="alert" data-test="reminder-error">{{ error }}</p>
    <p class="muted help">{{ t.dues.reminder.help }}</p>
  </section>
</template>

<style scoped>
.reminder { margin-bottom: var(--s4); }
.reminder h3 { margin: 0 0 var(--s1); font-size: var(--fs-item); }
.state, .days { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); margin: 0 0 var(--s1); }
.days select { width: auto; min-width: 0; }
.err { margin: 0 0 var(--s1); color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
.help { margin: 0; font-size: var(--fs-small); }
</style>
