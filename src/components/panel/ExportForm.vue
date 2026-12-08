<script setup lang="ts">
/**
 * Excel'e aktar, shared by Yoklama, Aidat and Malzeme (API doc 24): a date range and the KVKK tick. Malzeme has no dates (`noDates`):
 * it keeps only the tick, and `run` is called with an empty `from`. The parent says what to run and gives
 * the texts. The file is fetched with the Authorization header and saved from a temporary object URL (src/api/download.ts); no
 * token is ever in an address. The result is said in the page message at the top (the parent shows it).
 */
import { reactive, ref, useId } from 'vue'
import { ApiError } from '@/api/client'
import FormField from '@/components/ui/FormField.vue'
import { errorMessage } from '@/i18n'
import { inclusiveDays, turkishNow } from '@/panel/attendanceTime'

/** The words of one export form (the Yoklama and Aidat texts have this shape). */
export interface ExportTexts {
  title: string
  intro: string
  /** The date texts are left out by Malzeme (`noDates`). */
  from?: string
  to?: string
  toHint?: string
  kvkk: string
  kvkkRequired: string
  fromRequired?: string
  toBeforeFrom?: string
  tooLong?: string
  download: string
  downloading: string
  done: (name: string) => string
  rateLimited: string
}

/** The longest range the API takes (400 EXPORT_RANGE_INVALID above it). */
const MAX_DAYS = 366

const props = defineProps<{
  texts: ExportTexts
  /** Downloads the file and returns the name it was saved under. */
  run: (from: string, to: string | undefined) => Promise<string>
  from?: string
  to?: string
  /** No date fields and no date checks (the Malzeme export is one file of the whole stock). */
  noDates?: boolean
}>()
const emit = defineEmits<{ notice: [kind: 'success' | 'error', text: string] }>()

const id = useId()
const today = turkishNow().date
const from = ref(props.from || `${today.slice(0, 8)}01`)
const to = ref(props.to || today)
const ack = ref(false)
const busy = ref(false)
const errors = reactive({ from: '', to: '', ack: '' })

function validate(): boolean {
  if (props.noDates) {
    errors.ack = ack.value ? '' : props.texts.kvkkRequired
    return !errors.ack
  }
  errors.from = from.value ? '' : (props.texts.fromRequired ?? '')
  errors.to = ''
  if (from.value && to.value) {
    const n = inclusiveDays(from.value, to.value)
    if (n === null || n < 1) errors.to = props.texts.toBeforeFrom ?? ''
    else if (n > MAX_DAYS) errors.to = props.texts.tooLong ?? ''
  }
  errors.ack = ack.value ? '' : props.texts.kvkkRequired
  return !errors.from && !errors.to && !errors.ack
}

async function download(): Promise<void> {
  if (busy.value) return
  if (!validate()) return
  busy.value = true
  try {
    const name = props.noDates ? await props.run('', undefined) : await props.run(from.value, to.value || undefined)
    emit('notice', 'success', props.texts.done(name))
  } catch (e) {
    // 400 EXPORT_RANGE_INVALID / EXPORT_TOO_LARGE / KVKK_ACKNOWLEDGEMENT_REQUIRED are said in words by errorMessage; 429 has its own line
    emit('notice', 'error', e instanceof ApiError && e.status === 429 ? props.texts.rateLimited : errorMessage(e))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section :aria-labelledby="`${id}-title`" class="export" data-test="export">
    <h2 :id="`${id}-title`">{{ texts.title }}</h2>
    <p class="muted">{{ texts.intro }}</p>
    <form novalidate @submit.prevent="download">
      <div v-if="!noDates" class="dates">
        <FormField :label="texts.from ?? ''" :error="errors.from" v-slot="f">
          <input :id="f.id" v-model="from" type="date" required :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="texts.to ?? ''" optional :hint="texts.toHint" :error="errors.to" v-slot="f">
          <input :id="f.id" v-model="to" type="date" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </div>
      <div class="check">
        <input :id="`${id}-kvkk`" v-model="ack" type="checkbox" :aria-describedby="errors.ack ? `${id}-kvkk-error` : undefined" :aria-invalid="errors.ack ? 'true' : undefined" />
        <label :for="`${id}-kvkk`">{{ texts.kvkk }}</label>
      </div>
      <p v-if="errors.ack" :id="`${id}-kvkk-error`" class="err">{{ errors.ack }}</p>
      <button type="submit" class="btn secondary" :disabled="busy">{{ busy ? texts.downloading : texts.download }}</button>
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
