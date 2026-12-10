<script setup lang="ts">
/**
 * Excel'e aktar, shared by Yoklama, Aidat and Malzeme (API doc 24): a date range and the KVKK tick. Malzeme has no dates (`noDates`):
 * it keeps only the tick, and `run` is called with an empty `from`. The parent says what to run and gives
 * the texts. The file is fetched with the Authorization header and saved from a temporary object URL (src/api/download.ts); no
 * token is ever in an address. The result is said in the page message at the top (the parent shows it).
 * The default slot takes extra fields (a course) above the KVKK notice.
 */
import { computed, reactive, ref, useId } from 'vue'
import { ApiError } from '@/api/client'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import type { DateRange } from '@/components/ui/DateRangeField.vue'
import FormField from '@/components/ui/FormField.vue'
import { errorMessage } from '@/i18n'
import { inclusiveDays, turkishNow } from '@/panel/attendanceTime'

/** The words of one export form (the Yoklama and Aidat texts have this shape). */
export interface ExportTexts {
  title: string
  /** The date texts are left out by Malzeme (`noDates`). */
  range?: string
  /** The one-sentence KVKK notice, shown as an amber alert with the tick box inside. */
  kvkk: string
  /** The words next to the tick box. */
  ack: string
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
const range = ref<DateRange>({ from: props.from || `${today.slice(0, 8)}01`, to: props.to || today })
const from = computed(() => range.value.from)
const to = computed(() => range.value.to)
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
    <div class="surface">
      <form novalidate @submit.prevent="download">
        <FormField v-if="!noDates" :label="texts.range ?? ''" :error="errors.from || errors.to" v-slot="f">
          <DateRangeField v-model="range" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
        </FormField>
        <slot />
        <div class="alert warning notice">
          <p>{{ texts.kvkk }}</p>
          <div class="check">
            <input :id="`${id}-kvkk`" v-model="ack" type="checkbox" :aria-describedby="errors.ack ? `${id}-kvkk-error` : undefined" :aria-invalid="errors.ack ? 'true' : undefined" />
            <label :for="`${id}-kvkk`">{{ texts.ack }}</label>
          </div>
          <p v-if="errors.ack" :id="`${id}-kvkk-error`" class="err">{{ errors.ack }}</p>
        </div>
        <button type="submit" class="btn secondary" :disabled="busy">
          <svg class="dl" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
          {{ busy ? texts.downloading : texts.download }}
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.export { max-width: var(--w-form); margin-bottom: var(--s5); }
.export h2 { font-size: var(--fs-section); margin-bottom: var(--s4); }
.notice { margin: 0 0 var(--s4); }
.notice p { margin: 0 0 var(--s2); }
.notice .check { margin: 0; align-items: center; }
.notice .check input { margin-top: 0; }
.notice .check label { font-weight: var(--fw-label); }
.err { margin: var(--s2) 0 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
.dl { width: var(--icon); height: var(--icon); fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
</style>
