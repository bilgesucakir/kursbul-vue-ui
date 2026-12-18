<script setup lang="ts">
/**
 * One application of the signed-in user (docs/tabs/my-applications.md section 2, API doc 19): every answer as sent (health in its
 * own block), the dates, the tryout while it waits, the kurum's reason and note when it said no, and the actions that fit the status:
 * withdraw, leave, withdraw the health consent (the health answers are deleted, the application stays). Each asks "are you sure".
 */
import BackLink from '@/components/ui/BackLink.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { applicationApi } from '@/api/applications'
import { ApiError } from '@/api/client'
import type { ApplicationDetail } from '@/api/types'
import ApplicationAnswers from '@/components/applications/ApplicationAnswers.vue'
import ApplicationOutcome from '@/components/applications/ApplicationOutcome.vue'
import ApplicationTimeline from '@/components/applications/ApplicationTimeline.vue'
import MessageEntry from '@/components/entry/MessageEntry.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { applicationErrorMessage } from '@/applications/display'
import { canWithdrawHealth, statusKind, userActions } from '@/applications/status'
import { errorMessage, t } from '@/i18n'

const route = useRoute()
const { notice, show, clear, focusTitle } = useNotice()

const app = ref<ApplicationDetail | null>(null)
const state = ref<'loading' | 'ready' | 'notfound' | 'error'>('loading')
const loadError = ref<string | null>(null)
const busy = ref(false)
const confirm = ref<null | 'withdraw' | 'leave' | 'health'>(null)
let token = 0

usePageTitle(() => app.value?.courseName ?? t.pages.applications)

// After sending: "Başvurunuz gönderildi." (kept in memory for one page change, never in the address)
const flash = takeFlash()
if (flash) show('success', flashText(flash))

const applicationId = computed(() => String(route.params.id ?? ''))

async function load(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await applicationApi.get(accountId, applicationId.value)
    if (mine !== token) return
    app.value = res
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    if (e instanceof ApiError && e.status === 404) state.value = 'notfound'
    else {
      loadError.value = errorMessage(e)
      state.value = 'error'
    }
  }
}
watch(applicationId, () => void load(), { immediate: true })

const actions = computed(() => (app.value ? userActions(app.value.status) : { withdraw: false, leave: false }))
const canHealth = computed(() => (app.value ? canWithdrawHealth(app.value) : false))
const anyAction = computed(() => actions.value.withdraw || actions.value.leave || canHealth.value)

async function run(): Promise<void> {
  const accountId = session.state.accountId
  const current = app.value
  const what = confirm.value
  if (!accountId || !current || !what || busy.value) return
  busy.value = true
  clear()
  try {
    if (what === 'withdraw') {
      app.value = await applicationApi.withdraw(accountId, current.id)
      show('success', t.myApps.withdrawn)
    } else if (what === 'leave') {
      app.value = await applicationApi.leave(accountId, current.id)
      show('success', t.myApps.left)
    } else {
      await applicationApi.withdrawHealthConsent(accountId, current.id)
      // the API deletes the health answers and keeps the application: read it again so the block is gone
      app.value = await applicationApi.get(accountId, current.id)
      show('success', t.myApps.healthWithdrawn)
    }
  } catch (e) {
    show('error', applicationErrorMessage(e))
    // the status may have moved (the kurum answered meanwhile): show the real state
    if (e instanceof ApiError && (e.code === 'INVALID_STATUS_TRANSITION' || e.code === 'HEALTH_CONSENT_NOT_FOUND')) {
      try {
        app.value = await applicationApi.get(accountId, current.id)
      } catch {
        // the error above stays
      }
    }
  } finally {
    busy.value = false
    confirm.value = null
  }
  await focusTitle()
}

const dialog = computed(() => {
  const name = app.value?.courseName ?? ''
  if (confirm.value === 'withdraw') return { title: t.myApps.withdrawTitle, text: t.myApps.withdrawText(name), label: t.myApps.withdrawConfirm }
  if (confirm.value === 'leave') return { title: t.myApps.leaveTitle, text: t.myApps.leaveText(name), label: t.myApps.leaveConfirm }
  return { title: t.myApps.healthWithdrawTitle, text: t.myApps.healthWithdrawText, label: t.myApps.healthWithdrawConfirm }
})
</script>

<template>
  <BackLink to="/applications" :label="t.myApps.back" />
  <SkeletonRows v-if="state === 'loading'" :rows="5" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="state === 'notfound'" :title="t.appView.notFoundTitle" :text="t.appView.notFoundText" :level="1" data-test="notfound">
    <RouterLink to="/applications" class="btn">{{ t.myApps.back }}</RouterLink>
  </EmptyState>

  <article v-else-if="app" class="detail">
    <header class="head">
      <!-- The course name is the link to the course (no separate "Kursa bak"); the kurum name links to the kurum page. -->
      <h1>
        <RouterLink v-if="app.courseId" :to="`/courses/${encodeURIComponent(app.courseId)}`" class="name-link" data-test="course-link">{{ app.courseName }}</RouterLink>
        <template v-else>{{ app.courseName }}</template>
      </h1>
      <p class="line meta">
        <RouterLink v-if="app.providerId" :to="`/providers/${encodeURIComponent(app.providerId)}`" class="name-link" data-test="provider-link">{{ app.providerName }}</RouterLink>
        <span v-else>{{ app.providerName }}</span>
        <StatusText :kind="statusKind(app.status)" data-test="status" />
      </p>
      <p v-if="app.conversationId" class="line entry"><RouterLink :to="`/messages/${encodeURIComponent(app.conversationId)}`" class="btn secondary" data-test="thread-link">{{ t.chatEntry.openThread }}</RouterLink></p>
      <p v-else-if="app.courseId" class="line entry"><MessageEntry :course-id="app.courseId" /></p>
    </header>

    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <ApplicationOutcome :app="app" />
    <ApplicationAnswers :app="app" side="user" />
    <ApplicationTimeline :app="app" :provider="false" />

    <section v-if="anyAction" aria-labelledby="act-title">
      <h2 id="act-title">{{ t.appView.actions }}</h2>
      <div class="surface">
        <div class="btn-row">
          <button v-if="actions.withdraw" type="button" class="btn secondary" :disabled="busy" data-test="withdraw" @click="confirm = 'withdraw'">{{ t.myApps.withdraw }}</button>
          <button v-if="actions.leave" type="button" class="btn secondary" :disabled="busy" data-test="leave" @click="confirm = 'leave'"><AppIcon name="leave" />{{ t.myApps.leave }}</button>
          <button v-if="canHealth" type="button" class="btn secondary" :disabled="busy" data-test="health-withdraw" @click="confirm = 'health'">{{ t.myApps.healthWithdraw }}</button>
        </div>
      </div>
    </section>

    <ConfirmDialog
      :open="confirm !== null"
      :title="dialog.title"
      :text="dialog.text"
      :confirm-label="dialog.label"
      :busy="busy"
      @confirm="run"
      @cancel="confirm = null"
    />
  </article>
</template>

<style scoped>
.name-link { color: inherit; }
.name-link:hover { color: var(--primary-hover); }
.meta .name-link { color: var(--primary); }
.detail { max-width: var(--w-text); padding-bottom: var(--gap-section); display: flex; flex-direction: column; gap: var(--s4); }
.head h1 { overflow-wrap: anywhere; margin-bottom: var(--s2); }
.line { margin: 0; overflow-wrap: anywhere; }
.entry { margin-top: var(--s3); }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
.detail h2 { font-size: var(--fs-item); margin: 0 0 var(--s3); }
.detail :deep(.page-message:empty) { display: none; }
</style>
