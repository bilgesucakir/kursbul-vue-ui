<script setup lang="ts">
/**
 * One application as the kurum sees it (docs/tabs/panel-applications.md section 2, API doc 19), for OWNER and STAFF alike. Opening it
 * marks it seen for the whole kurum (the API does that on the read); the menu count is read again. Left: the applicant, the guardian,
 * the note, the health block (only when present, with nothing else beside it), the dates. Right (below on phones): the actions
 * that fit the status. Every action sends the `version`; a colleague's earlier change (409) reloads the page with the new state.
 * Reason and notes are shown to the applicant, and the form says so. Nothing is logged or stored.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import BackLink from '@/components/ui/BackLink.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { providerApplicationApi } from '@/api/applications'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import type { ApplicationDetail } from '@/api/types'
import ApplicationAnswers from '@/components/applications/ApplicationAnswers.vue'
import ApplicationOutcome from '@/components/applications/ApplicationOutcome.vue'
import ApplicationTimeline from '@/components/applications/ApplicationTimeline.vue'
import ProviderMessageDialog from '@/components/entry/ProviderMessageDialog.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import DateField from '@/components/ui/DateField.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import TimeField from '@/components/ui/TimeField.vue'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { applicationErrorMessage, fullName } from '@/applications/display'
import { hasProviderActions, providerActions, statusKind } from '@/applications/status'
import { errorMessage, t } from '@/i18n'
import { applicationCount } from '@/panel/applicationCount'
import {
  ACTION_LIMITS,
  checkNote,
  emptyDecisionForm,
  emptyTryoutForm,
  REJECTION_REASONS,
  toRejectRequest,
  toRemoveRequest,
  toTryoutRequest,
  validateTryout,
} from '@/panel/applicationActions'
import type { TryoutErrors } from '@/panel/applicationActions'
import { turkishNow } from '@/panel/attendanceTime'
import { planAccess } from '@/panel/planAccess'
import { useProviderId } from '@/panel/useProviderId'

const route = useRoute()
const pid = useProviderId()
const { notice, show, clear, focusTitle } = useNotice()

const app = ref<ApplicationDetail | null>(null)
/** Whether the course has tryouts (decides Seçmeye çağır and Kabul et); read from the course. */
const tryoutRequired = ref(false)
const state = ref<'loading' | 'ready' | 'notfound' | 'error'>('loading')
const loadError = ref<string | null>(null)
const busy = ref(false)
let token = 0

const applicationId = computed(() => String(route.params.id ?? ''))
const name = computed(() => (app.value ? fullName(app.value.applicant) : ''))
usePageTitle(() => (app.value ? name.value : t.pages.panelApplications))

async function load(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await providerApplicationApi.get(id, applicationId.value)
    // a course that is gone has no tryouts to ask about; a failed course read is a failed page (the actions depend on it)
    const course = res.courseId ? await courseApi.get(id, res.courseId) : null
    if (mine !== token) return
    app.value = res
    tryoutRequired.value = course?.tryoutRequired === true
    state.value = 'ready'
    // opening it marked it seen for the whole kurum: the number next to Başvurular goes down
    void applicationCount.refresh(id)
  } catch (e) {
    if (mine !== token) return
    if (e instanceof ApiError && e.status === 404 && e.code === 'APPLICATION_NOT_FOUND') state.value = 'notfound'
    else {
      loadError.value = errorMessage(e)
      state.value = 'error'
    }
  }
}
watch([applicationId, pid], () => void load(), { immediate: true })

const actions = computed(() => (app.value ? providerActions(app.value.status, tryoutRequired.value) : null))
/** A kurum starts a thread from an application only while it is active (API doc 21); later the thread is found under Mesajlar. */
const MESSAGE_STATUSES = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED']
const canMessage = computed(() => !!app.value && MESSAGE_STATUSES.includes(app.value.status))
const composing = ref(false)
const anyAction = computed(() => (actions.value ? hasProviderActions(actions.value) : false))

// ---- the three small forms ----

const openForm = ref<null | 'tryout' | 'reject' | 'remove'>(null)
const tryout = ref(emptyTryoutForm())
const tryoutErrors = ref<TryoutErrors>({})
const decision = ref(emptyDecisionForm())
const removalNote = ref('')
const noteError = ref<string | null>(null)
const removeConfirm = ref(false)
const minDate = computed(() => turkishNow().date)

function toggle(form: 'tryout' | 'reject' | 'remove'): void {
  clear()
  openForm.value = openForm.value === form ? null : form
}
function closeForms(): void {
  openForm.value = null
  tryout.value = emptyTryoutForm()
  tryoutErrors.value = {}
  decision.value = emptyDecisionForm()
  removalNote.value = ''
  noteError.value = null
  removeConfirm.value = false
}

/** Runs one action with the version that was read; on success shows the new state and the words for it. */
async function act(run: (version: number) => Promise<ApplicationDetail>, ok: string): Promise<boolean> {
  const current = app.value
  const id = pid.value
  if (!current || !id || busy.value) return false
  busy.value = true
  clear()
  try {
    app.value = await run(current.version)
    closeForms()
    show('success', ok)
    void applicationCount.refresh(id)
    return true
  } catch (e) {
    await failed(e, id, current.id)
    return false
  } finally {
    busy.value = false
    removeConfirm.value = false
    await focusTitle()
  }
}

/** A colleague changed it first, or the status moved: show the real state and say so. Every other code in words. */
async function failed(e: unknown, providerId: string, applicationId: string): Promise<void> {
  const code = e instanceof ApiError ? e.code : ''
  if (code === 'STALE_VERSION' || code === 'INVALID_STATUS_TRANSITION') {
    try {
      app.value = await providerApplicationApi.get(providerId, applicationId)
      closeForms()
    } catch {
      // the old state stays; the message below still says what happened
    }
    show('error', code === 'STALE_VERSION' ? `${t.panelApps.stale} ${t.panelApps.staleState}` : t.panelApps.notAllowed)
  } else if (code === 'TRYOUT_DATE_IN_PAST') {
    tryoutErrors.value = { date: t.panelApps.tryoutErrors.past }
    show('error', t.validation.fixFields)
  } else {
    show('error', applicationErrorMessage(e))
  }
}

function review(): void {
  const id = pid.value
  const current = app.value
  if (id && current) void act((v) => providerApplicationApi.review(id, current.id, v), t.panelApps.reviewed)
}
function accept(): void {
  const id = pid.value
  const current = app.value
  // Öğrenciler and Üyeler are Pro pages: Başlangıç only hears that it is accepted
  const done = planAccess.hides('STUDENT_MANAGEMENT') ? t.panelApps.acceptedStarter : t.panelApps.accepted
  if (id && current) void act((v) => providerApplicationApi.accept(id, current.id, v), done)
}
function sendTryout(): void {
  const id = pid.value
  const current = app.value
  if (!id || !current) return
  tryoutErrors.value = validateTryout(tryout.value)
  if (Object.keys(tryoutErrors.value).length) {
    show('error', t.validation.fixFields)
    return
  }
  void act((v) => providerApplicationApi.tryoutInvitation(id, current.id, toTryoutRequest(tryout.value, v)), t.panelApps.tryoutDone)
}
function sendReject(): void {
  const id = pid.value
  const current = app.value
  if (!id || !current) return
  noteError.value = checkNote(decision.value.note)
  if (noteError.value) return
  void act((v) => providerApplicationApi.reject(id, current.id, toRejectRequest(decision.value, v)), t.panelApps.rejected)
}
/** "Kurstan çıkar" asks once more: it ends the enrolment. */
function askRemove(): void {
  noteError.value = checkNote(removalNote.value)
  if (!noteError.value) removeConfirm.value = true
}
function sendRemove(): void {
  const id = pid.value
  const current = app.value
  if (id && current) void act((v) => providerApplicationApi.remove(id, current.id, toRemoveRequest(removalNote.value, v)), t.panelApps.removed)
}
</script>

<template>
  <BackLink to="/panel/applications" :label="t.panelApps.back" />
  <SkeletonRows v-if="state === 'loading'" :rows="5" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="state === 'notfound'" :title="t.appView.notFoundTitle" :text="t.appView.notFoundText" :level="1" data-test="notfound">
    <RouterLink to="/panel/applications" class="btn">{{ t.panelApps.back }}</RouterLink>
  </EmptyState>

  <article v-else-if="app" class="detail">
    <header class="top">
      <h1>{{ name }}</h1>
      <p class="line">
        <RouterLink v-if="app.courseId" :to="`/panel/courses/${encodeURIComponent(app.courseId)}/applications`" class="tap" data-test="course-link">{{ app.courseName }}</RouterLink>
        <span v-else>{{ app.courseName }}</span>
      </p>
      <!-- the status at the left, the conversation button at the right of the same row -->
      <div class="status-row">
        <p class="line status"><StatusText :kind="statusKind(app.status)" data-test="status" /></p>
        <RouterLink v-if="app.conversationId" :to="`/panel/messages/${encodeURIComponent(app.conversationId)}`" class="btn secondary msg" data-test="thread-link"><AppIcon name="send" />{{ t.chatEntry.openThread }}</RouterLink>
        <button v-else-if="canMessage && pid" type="button" class="btn secondary msg" data-test="message-open" @click="composing = true"><AppIcon name="send" />{{ t.chatEntry.message }}</button>
      </div>
    </header>

    <NoticeBar :notice="notice" />

    <div class="cols">
      <div class="left">
        <ApplicationAnswers :app="app" side="provider" />
        <ApplicationOutcome :app="app" />
        <ApplicationTimeline :app="app" />
      </div>

      <aside aria-labelledby="act-title">
        <h2 id="act-title">{{ t.panelApps.actionsTitle }}</h2>
        <div class="surface right">
          <p v-if="!anyAction" class="muted" data-test="no-actions">{{ t.panelApps.noActions }}</p>
          <div v-else class="buttons">
            <button v-if="actions?.accept" type="button" class="btn go" :disabled="busy" data-test="accept" @click="accept"><AppIcon name="check" />{{ t.panelApps.accept }}</button>
            <button v-if="actions?.tryout" type="button" :class="['btn', { secondary: actions?.accept }]" :disabled="busy" data-test="tryout-open" @click="toggle('tryout')"><AppIcon name="calendar" />{{ t.panelApps.tryoutOpen }}</button>
            <button v-if="actions?.review" type="button" class="btn secondary" :disabled="busy" data-test="review" @click="review"><AppIcon name="clock" />{{ t.panelApps.review }}</button>
            <button v-if="actions?.reject" type="button" class="btn danger" :disabled="busy" data-test="reject-open" @click="toggle('reject')"><AppIcon name="x-circle" />{{ t.panelApps.rejectOpen }}</button>
            <button v-if="actions?.remove" type="button" class="btn danger" :disabled="busy" data-test="remove-open" @click="toggle('remove')"><AppIcon name="leave" />{{ t.panelApps.removeOpen }}</button>
          </div>

          <!-- Seçmeye çağır: date and time on the Turkish clock, place, a note -->
          <form v-if="openForm === 'tryout' && actions?.tryout" class="mini" novalidate data-test="tryout-form" @submit.prevent="sendTryout">
            <h3>{{ t.panelApps.tryoutTitle }}</h3>
            <div class="field-row when">
              <FormField :label="t.panelApps.tryoutDate" :error="tryoutErrors.date" width="date" v-slot="f">
                <DateField v-model="tryout.date" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" :min="minDate" data-test="tryout-date" />
              </FormField>
              <FormField :label="t.panelApps.tryoutTime" :error="tryoutErrors.time" width="time" v-slot="f">
                <TimeField v-model="tryout.time" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" data-test="tryout-time" />
              </FormField>
            </div>
            <FormField :label="t.panelApps.tryoutPlace" :error="tryoutErrors.place" v-slot="f">
              <input :id="f.id" v-model="tryout.place" type="text" :maxlength="ACTION_LIMITS.place" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="tryout-place" />
            </FormField>
            <FormField :label="t.panelApps.tryoutNotes" optional :error="tryoutErrors.notes" v-slot="f">
              <textarea :id="f.id" v-model="tryout.notes" rows="2" :maxlength="ACTION_LIMITS.tryoutNotes" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <p class="seen" data-test="tryout-seen">{{ t.panelApps.tryoutSeen }}</p>
            <div class="btn-row">
              <button type="submit" class="btn" :disabled="busy" data-test="tryout-send"><AppIcon name="check" />{{ busy ? t.panelApps.tryoutSending : t.panelApps.tryoutSend }}</button>
              <button type="button" class="btn quiet" :disabled="busy" @click="closeForms">{{ t.panelApps.cancel }}</button>
            </div>
          </form>

          <!-- Kabul etme: an optional reason and note, which the applicant sees -->
          <form v-if="openForm === 'reject' && actions?.reject" class="mini" novalidate data-test="reject-form" @submit.prevent="sendReject">
            <h3>{{ t.panelApps.rejectTitle }}</h3>
            <FormField :label="t.panelApps.reason" optional v-slot="f">
              <select :id="f.id" v-model="decision.reason" data-test="reject-reason">
                <option value="">{{ t.panelApps.reasonNone }}</option>
                <option v-for="r in REJECTION_REASONS" :key="r" :value="r">{{ t.appView.reasons[r] }}</option>
              </select>
            </FormField>
            <FormField :label="t.panelApps.note" optional :error="noteError" v-slot="f">
              <textarea :id="f.id" v-model="decision.note" rows="2" :maxlength="ACTION_LIMITS.note" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="reject-note" />
            </FormField>
            <p class="seen" data-test="reject-seen">{{ t.panelApps.seenByApplicant }}</p>
            <div class="btn-row">
              <button type="submit" class="btn danger" :disabled="busy" data-test="reject-send"><AppIcon name="x-circle" />{{ busy ? t.panelApps.rejectSending : t.panelApps.rejectSend }}</button>
              <button type="button" class="btn quiet" :disabled="busy" @click="closeForms">{{ t.panelApps.cancel }}</button>
            </div>
          </form>

          <!-- Kurstan çıkar: an optional note (seen by the person), then one more question -->
          <form v-if="openForm === 'remove' && actions?.remove" class="mini" novalidate data-test="remove-form" @submit.prevent="askRemove">
            <h3>{{ t.panelApps.removeOpen }}</h3>
            <FormField :label="t.panelApps.note" optional :error="noteError" v-slot="f">
              <textarea :id="f.id" v-model="removalNote" rows="2" :maxlength="ACTION_LIMITS.note" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="remove-note" />
            </FormField>
            <p class="seen" data-test="remove-seen">{{ t.panelApps.removeSeen }}</p>
            <div class="btn-row">
              <button type="submit" class="btn danger" :disabled="busy" data-test="remove-send"><AppIcon name="x-circle" />{{ t.panelApps.removeOpen }}</button>
              <button type="button" class="btn quiet" :disabled="busy" @click="closeForms">{{ t.panelApps.cancel }}</button>
            </div>
          </form>
        </div>
      </aside>
    </div>

    <ProviderMessageDialog v-if="pid" :open="composing" :provider-id="pid" :application-id="app.id" @close="composing = false" />

    <ConfirmDialog
      :open="removeConfirm"
      :title="t.panelApps.removeTitle(name)"
      :text="planAccess.hides('STUDENT_MANAGEMENT') ? t.panelApps.removeTextStarter : t.panelApps.removeText"
      :confirm-label="t.panelApps.removeConfirm"
      :busy="busy"
      @confirm="sendRemove"
      @cancel="removeConfirm = false"
    />
  </article>
</template>

<style scoped>
.tap { display: inline-flex; align-items: center; min-height: var(--target); }
.detail { padding-bottom: var(--gap-section); }
.detail h1 { overflow-wrap: anywhere; }
.top { margin-bottom: var(--gap-block); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s2); margin: 0 0 var(--s1); overflow-wrap: anywhere; }
.line.status { margin: 0; }
.status-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); margin-top: var(--s2); }
.cols { display: grid; grid-template-columns: minmax(0, 1fr) var(--w-aside); gap: var(--s6); align-items: start; margin-top: 0; }
.right { padding: var(--s4); border-radius: var(--d3-radius-card); }
aside h2 { display: flex; align-items: center; gap: var(--s2); font-size: var(--fs-item); }
aside h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--d3-type-education); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--s2); }
.mini { margin-top: var(--s4); padding: var(--s4); background: var(--field); border-radius: var(--d3-radius-card); }
.mini h3 { font-size: var(--fs-item); }
.when { margin-bottom: var(--gap-block); }
.when > :deep(.form-field) { margin-bottom: 0; }
.seen { margin: 0 0 var(--s3); font-size: var(--fs-small); color: var(--muted); }
@media (max-width: 959px) {
  .cols { grid-template-columns: minmax(0, 1fr); gap: var(--s5); }
}
</style>
