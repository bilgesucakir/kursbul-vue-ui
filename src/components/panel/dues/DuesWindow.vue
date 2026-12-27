<script setup lang="ts">
/**
 * "Ödeme tarihleri" of a ONE_TIME, paid course (API doc 33 section 18): the days in which the fee is expected. After the last day an unpaid student is
 * "Gecikti" and a later payment "Geç". Same card and switch as the monthly reminder (DuesReminder.vue): turning it on shows the date range with
 * Kaydet (nothing is saved until then), turning it off removes the dates at once. Without write access it only says what is set.
 */
import { computed, ref, watch } from 'vue'
import { duesApi } from '@/api/dues'
import type { DuesWindow } from '@/api/types'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { DateRange } from '@/components/ui/DateRangeField.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import SwitchField from '@/components/ui/SwitchField.vue'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ providerId: string; courseId: string; value: DuesWindow | null; canWrite: boolean }>()
const emit = defineEmits<{ changed: [value: DuesWindow]; notice: [kind: 'success' | 'error', text: string] }>()

const saved = (): DateRange => ({ from: props.value?.startDate ?? '', to: props.value?.endDate ?? '' })
const enabled = computed(() => props.value?.enabled === true)
const editing = ref(false)
const range = ref<DateRange>(saved())
const busy = ref(false)
const error = ref('')
watch(() => props.value, () => (range.value = saved()))

const switchOn = computed(() => enabled.value || editing.value)
const showForm = computed(() => props.canWrite && switchOn.value)

function onToggle(): void {
  error.value = ''
  if (enabled.value) void remove()
  else {
    range.value = saved()
    editing.value = !editing.value
  }
}

async function save(): Promise<void> {
  if (busy.value || !props.canWrite) return
  error.value = ''
  const { from, to } = range.value
  if (!from || !to) {
    error.value = t.dues.window.required
    return
  }
  busy.value = true
  try {
    const res = await duesApi.saveWindow(props.providerId, props.courseId, { startDate: from, endDate: to })
    editing.value = false
    emit('changed', res)
    emit('notice', 'success', t.dues.window.saved)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}

async function remove(): Promise<void> {
  if (busy.value || !props.canWrite) return
  busy.value = true
  try {
    await duesApi.removeWindow(props.providerId, props.courseId)
    editing.value = false
    emit('changed', { enabled: false, startDate: null, endDate: null })
    emit('notice', 'success', t.dues.window.removed)
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="surface window" aria-labelledby="dues-window-title" data-test="window">
    <div class="title-row">
      <h3 id="dues-window-title">{{ t.dues.window.title }}</h3>
      <SwitchField :checked="switchOn" :disabled="!canWrite || busy" labelledby="dues-window-title" data-test="window-switch" @toggle="onToggle" />
    </div>
    <p v-if="!showForm && value?.startDate && value.endDate" class="state" data-test="window-state">{{ formatDay(value.startDate) }} – {{ formatDay(value.endDate) }}</p>
    <form v-if="showForm" class="dates" novalidate @submit.prevent="save">
      <label class="visually-hidden" for="dues-window-range">{{ t.dues.window.dates }}</label>
      <DateRangeField id="dues-window-range" v-model="range" :placeholder="t.dues.window.placeholder" :invalid="!!error" :describedby="error ? 'dues-window-error' : undefined" />
      <div class="btn-row save-row"><button type="submit" class="btn" :disabled="busy" data-test="window-save"><AppIcon name="check" />{{ busy ? t.dues.window.saving : t.dues.window.save }}</button></div>
    </form>
    <p v-if="error" id="dues-window-error" class="err" role="alert" data-test="window-error">{{ error }}</p>
    <p class="muted help">{{ t.dues.window.help }}</p>
  </section>
</template>

<style scoped>
.window { display: grid; gap: var(--s2); margin-bottom: var(--gap-block); }
.title-row { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); }
.window h3 { margin: 0; font-size: var(--fs-item); }
.state { margin: 0; }
.dates { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); margin: 0; }
.save-row { flex-basis: 100%; margin: 0; }
.err { margin: 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
.help { margin: 0; font-size: var(--fs-small); }
</style>
