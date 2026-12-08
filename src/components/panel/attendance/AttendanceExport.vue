<script setup lang="ts">
/**
 * Excel'e aktar (API doc 32 section 5, doc 24): a date range and the KVKK tick. The file is fetched with the Authorization header
 * and saved from a temporary object URL (src/api/download.ts); no token is ever in an address. The result is said in the page
 * message at the top (the parent shows it).
 */
import { reactive, ref } from 'vue'
import { attendanceApi } from '@/api/attendance'
import { ApiError } from '@/api/client'
import FormField from '@/components/ui/FormField.vue'
import { errorMessage, t } from '@/i18n'
import { inclusiveDays, turkishNow } from '@/panel/attendanceTime'

/** The longest range the API takes (400 EXPORT_RANGE_INVALID above it). */
const MAX_DAYS = 366

const props = defineProps<{ providerId: string; courseId: string; from?: string; to?: string }>()
const emit = defineEmits<{ notice: [kind: 'success' | 'error', text: string] }>()

const today = turkishNow().date
const from = ref(props.from || `${today.slice(0, 8)}01`)
const to = ref(props.to || today)
const ack = ref(false)
const busy = ref(false)
const errors = reactive({ from: '', to: '', ack: '' })

function validate(): boolean {
  errors.from = from.value ? '' : t.attendance.export.fromRequired
  errors.to = ''
  if (from.value && to.value) {
    const n = inclusiveDays(from.value, to.value)
    if (n === null || n < 1) errors.to = t.attendance.export.toBeforeFrom
    else if (n > MAX_DAYS) errors.to = t.attendance.export.tooLong
  }
  errors.ack = ack.value ? '' : t.attendance.export.kvkkRequired
  return !errors.from && !errors.to && !errors.ack
}

async function download(): Promise<void> {
  if (busy.value) return
  if (!validate()) return
  busy.value = true
  try {
    const name = await attendanceApi.exportFile(props.providerId, props.courseId, { from: from.value, to: to.value || undefined })
    emit('notice', 'success', t.attendance.export.done(name))
  } catch (e) {
    // 400 EXPORT_RANGE_INVALID / EXPORT_TOO_LARGE / KVKK_ACKNOWLEDGEMENT_REQUIRED are said in words by errorMessage; 429 has its own line
    emit('notice', 'error', e instanceof ApiError && e.status === 429 ? t.attendance.export.rateLimited : errorMessage(e))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="att-export-title" class="export" data-test="export">
    <h2 id="att-export-title">{{ t.attendance.export.title }}</h2>
    <p class="muted">{{ t.attendance.export.intro }}</p>
    <form novalidate @submit.prevent="download">
      <div class="dates">
        <FormField :label="t.attendance.export.from" :error="errors.from" v-slot="f">
          <input :id="f.id" v-model="from" type="date" required :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="t.attendance.export.to" optional :hint="t.attendance.export.toHint" :error="errors.to" v-slot="f">
          <input :id="f.id" v-model="to" type="date" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </div>
      <div class="check">
        <input id="att-export-kvkk" v-model="ack" type="checkbox" :aria-describedby="errors.ack ? 'att-export-kvkk-error' : undefined" :aria-invalid="errors.ack ? 'true' : undefined" />
        <label for="att-export-kvkk">{{ t.attendance.export.kvkk }}</label>
      </div>
      <p v-if="errors.ack" id="att-export-kvkk-error" class="err">{{ errors.ack }}</p>
      <button type="submit" class="btn secondary" :disabled="busy">{{ busy ? t.attendance.export.downloading : t.attendance.export.download }}</button>
    </form>
  </section>
</template>

<style scoped>
.export { max-width: var(--w-form); margin-bottom: var(--s6); padding: var(--s4); border: 1px solid var(--line); border-radius: var(--radius); }
.export h2 { font-size: var(--fs-item); }
.dates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); }
.err { margin: calc(-1 * var(--s2)) 0 var(--s3); color: var(--error); font-weight: 600; font-size: var(--fs-small); }
@media (max-width: 599px) {
  .dates { grid-template-columns: minmax(0, 1fr); }
}
</style>
