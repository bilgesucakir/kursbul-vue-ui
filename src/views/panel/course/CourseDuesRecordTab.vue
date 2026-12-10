<script setup lang="ts">
/**
 * One aidat record (`/panel/courses/:id/dues/:duesId`, docs/tabs/panel-dues.md, API doc 33 section 7): the details, "Düzelt" (amount,
 * paid-on day and note, saved with the version) and "İptal et" (a reason is required; the record stays visible as cancelled).
 * A record is never deleted. A stale version (409) loads the latest and says so. Reads work on every plan; the two changes need DUES.
 */
import BackLink from '@/components/ui/BackLink.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { duesApi } from '@/api/dues'
import type { DuesRecord } from '@/api/types'
import DuesFields from '@/components/panel/dues/DuesFields.vue'
import DuesPlanNotice from '@/components/panel/dues/DuesPlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { useNotice } from '@/composables/useNotice'
import { formatDateTime, formatDay, formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { useCourseEditor } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import { checkReason, REASON_MAX } from '@/panel/duesForm'
import { duesErrorMessage } from '@/panel/duesErrors'
import { periodWords } from '@/panel/duesPeriod'
import { canManageStudents } from '@/panel/permissions'
import { useDuesPlan } from '@/panel/studentPlan'
import { useDuesFields } from '@/panel/useDuesFields'
import { useProviderId } from '@/panel/useProviderId'

const route = useRoute()
const { course } = useCourseEditor()
const pid = useProviderId()
const plan = useDuesPlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const duesId = computed(() => (typeof route.params.duesId === 'string' ? route.params.duesId : ''))
const courseId = computed(() => course.value?.id ?? null)
const listBase = computed(() => `/panel/courses/${encodeURIComponent(courseId.value ?? '')}/dues`)

const state = ref<'loading' | 'ready' | 'error' | 'missing'>('loading')
const loadError = ref<string | null>(null)
const record = ref<DuesRecord | null>(null)
const busy = ref<null | 'correct' | 'cancel'>(null)
const confirmOpen = ref(false)
const reason = ref('')
const reasonError = ref('')

const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))
const cancelled = computed(() => record.value?.status === 'CANCELLED')
const name = computed(() => (record.value ? `${record.value.firstName} ${record.value.lastName}` : ''))
const words = computed(() => (record.value ? periodWords(record.value.billingPeriod, record.value.periodStart, record.value.periodLabel) : ''))
/** Back to the list at the period of this record (a one-time record has none). */
const backTo = computed(() => {
  const start = record.value?.periodStart
  return start && record.value?.billingPeriod !== 'ONE_TIME' ? { path: listBase.value, query: { period: start } } : { path: listBase.value }
})
const who = (n: string | null) => n ?? t.dues.record.deletedAccount

// The correction form is made again for every loaded version (so it starts from what is saved).
const fields = ref(makeFields(null))
function makeFields(r: DuesRecord | null) {
  return reactive(useDuesFields({ prefill: () => r?.prefillAmount ?? null, alwaysAmount: true, amount: r?.amount ?? null, paidOn: r?.paidOn, note: r?.note }))
}

function fill(r: DuesRecord): void {
  record.value = r
  fields.value = makeFields(r)
  reason.value = ''
  reasonError.value = ''
}

async function load(quiet = false): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || !duesId.value) return
  if (!quiet) state.value = 'loading'
  try {
    fill(await duesApi.get(id, cid, duesId.value))
    state.value = 'ready'
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) state.value = 'missing'
    else {
      loadError.value = errorMessage(e)
      state.value = 'error'
    }
  }
}
onMounted(() => void load())
watch([duesId, courseId, pid], () => {
  clear()
  void load()
})

/** The version moved on (409) or the record was cancelled meanwhile: load the latest and say so. */
async function handleConflict(e: unknown): Promise<boolean> {
  if (!(e instanceof ApiError)) return false
  if (e.code === 'STALE_VERSION') {
    await load(true)
    show('warning', t.dues.record.stale)
  } else if (e.code === 'DUES_CANCELLED') {
    await load(true)
    show('warning', t.dues.record.cancelledMeanwhile)
  } else return false
  await focusTitle()
  return true
}

async function correct(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  const r = record.value
  if (!id || !cid || !r || busy.value || !canWrite.value || cancelled.value) return
  clear()
  const values = fields.value.validate()
  if (!values || values.amount === undefined) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = 'correct'
  try {
    fill(await duesApi.correct(id, cid, r.id, { version: r.version, amount: values.amount, paidOn: values.paidOn, note: values.note }))
    show('success', t.dues.record.corrected)
    await focusTitle()
  } catch (e) {
    if (!(await handleConflict(e))) {
      show('error', duesErrorMessage(e))
      await focusTitle()
    }
  } finally {
    busy.value = null
  }
}

/** "İptal et" first checks the reason, then asks once. */
async function askCancel(): Promise<void> {
  clear()
  const problem = checkReason(reason.value)
  reasonError.value = problem === 'required' ? t.dues.record.reasonRequired : problem === 'tooLong' ? t.dues.record.reasonTooLong(REASON_MAX) : ''
  if (problem) {
    await focusFirstError(document.getElementById('main'))
    return
  }
  confirmOpen.value = true
}

async function confirmCancel(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  const r = record.value
  if (!id || !cid || !r || busy.value) return
  busy.value = 'cancel'
  try {
    fill(await duesApi.cancel(id, cid, r.id, { version: r.version, reason: reason.value.trim() }))
    show('success', t.dues.record.cancelled)
  } catch (e) {
    if (!(await handleConflict(e))) show('error', duesErrorMessage(e))
  } finally {
    busy.value = null
    confirmOpen.value = false
  }
  await focusTitle()
}
</script>

<template>
  <div v-if="course && pid" class="dues-record">
    <BackLink :to="backTo" :label="t.dues.record.back" />

    <SkeletonRows v-if="state === 'loading'" :rows="4" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load()" />
    <EmptyState v-else-if="state === 'missing'" :title="t.dues.record.notFoundTitle" :text="t.dues.record.notFoundText">
      <RouterLink :to="listBase" class="btn">{{ t.dues.record.back }}</RouterLink>
    </EmptyState>

    <template v-else-if="record">
      <h2>{{ t.dues.record.title }}</h2>
      <NoticeBar :notice="notice" :reload-label="t.courses.reloadLatest" />
      <DuesPlanNotice v-if="showPlanNotice" />
      <p v-if="cancelled" class="alert info" role="note" data-test="cancelled-note">{{ t.dues.record.cancelledNote }}</p>

      <dl class="facts surface" data-test="facts">
        <dt>{{ t.dues.record.student }}</dt>
        <dd><RouterLink :to="`/panel/students/${encodeURIComponent(record.studentId)}`">{{ name }}</RouterLink></dd>
        <dt>{{ t.dues.record.course }}</dt>
        <dd>{{ record.courseName }}</dd>
        <dt>{{ t.dues.record.period }}</dt>
        <dd data-test="period">{{ words }}</dd>
        <dt>{{ t.dues.record.amount }}</dt>
        <dd>
          <span data-test="amount-text">{{ formatLira(record.amount) }}</span>
          <template v-if="record.differentAmountEntered">
            <br />
            <span class="muted" data-test="different">{{ t.dues.record.differentAmount }}. {{ t.dues.record.prefillWas(formatLira(record.prefillAmount)) }}</span>
          </template>
        </dd>
        <dt>{{ t.dues.record.paidOn }}</dt>
        <dd>{{ formatDay(record.paidOn) }}</dd>
        <dt>{{ t.dues.record.note }}</dt>
        <dd>{{ record.note || t.dues.record.noNote }}</dd>
        <dt>{{ t.dues.record.status }}</dt>
        <dd><StatusText :kind="cancelled ? 'cancelled' : 'paid'" /></dd>
        <template v-if="cancelled">
          <dt>{{ t.dues.record.cancelReason }}</dt>
          <dd data-test="cancel-reason">{{ record.cancelReason }}</dd>
          <dt>{{ t.dues.record.cancelledBy }}</dt>
          <dd>{{ who(record.cancelledByName) }}<template v-if="record.cancelledAt">, {{ formatDateTime(record.cancelledAt) }}</template></dd>
        </template>
        <dt>{{ t.dues.record.recordedBy }}</dt>
        <dd>{{ who(record.recordedByName) }}, {{ formatDateTime(record.createdAt) }}</dd>
        <template v-if="record.updatedByName && record.updatedAt !== record.createdAt">
          <dt>{{ t.dues.record.updatedBy }}</dt>
          <dd>{{ record.updatedByName }}, {{ formatDateTime(record.updatedAt) }}</dd>
        </template>
      </dl>

      <section v-if="canWrite && !cancelled" aria-labelledby="dues-correct" class="block">
        <h3 id="dues-correct">{{ t.dues.record.correctTitle }}</h3>
        <div class="surface">
          <form class="form" novalidate data-test="correct-form" @submit.prevent="correct">
            <DuesFields :fields="fields" :prefill="record.prefillAmount" />
            <button type="submit" class="btn" :disabled="busy !== null" data-test="correct">{{ busy === 'correct' ? t.dues.record.correcting : t.dues.record.correct }}</button>
          </form>
        </div>
      </section>

      <section v-if="canWrite && !cancelled" aria-labelledby="dues-cancel" class="block">
        <h3 id="dues-cancel">{{ t.dues.record.cancelTitle }}</h3>
        <div class="surface">
          <p class="muted">{{ t.dues.record.cancelIntro }}</p>
          <form class="form" novalidate data-test="cancel-form" @submit.prevent="askCancel">
            <FormField :label="t.dues.record.reason" :hint="t.dues.record.reasonHint" :error="reasonError" v-slot="f">
              <textarea :id="f.id" v-model="reason" rows="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="reason" />
            </FormField>
            <button type="submit" class="btn danger" :disabled="busy !== null" data-test="cancel">{{ t.dues.record.cancelButton }}</button>
          </form>
        </div>
      </section>

      <ConfirmDialog
        :open="confirmOpen"
        :title="t.dues.record.confirmTitle"
        :text="t.dues.record.confirmText"
        :confirm-label="t.dues.record.confirm"
        undoable
        :busy="busy === 'cancel'"
        @confirm="confirmCancel"
        @cancel="confirmOpen = false"
      />
    </template>
  </div>
</template>

<style scoped>
.facts { display: grid; grid-template-columns: minmax(8rem, max-content) minmax(0, 1fr); gap: var(--s1) var(--s4); margin: 0 0 var(--s4); }
.facts dt { color: var(--muted); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.block { margin-bottom: var(--s4); }
.block h3 { font-size: var(--fs-section); margin-bottom: var(--s3); }
.form { max-width: var(--w-form); }
@media (max-width: 599px) {
  .facts { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .facts dd { margin-bottom: var(--s2); }
}
</style>
