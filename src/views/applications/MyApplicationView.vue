<script setup lang="ts">
/**
 * One application of the signed-in user (docs/tabs/my-applications.md section 2, API doc 19): every answer as sent (health in its
 * own block), the dates, the tryout while it waits, the kurum's reason and note when it said no, and the actions that fit the status:
 * withdraw, leave, withdraw the health consent (the health answers are deleted, the application stays). Each asks "are you sure".
 */
import CourtLines from '@/components/ui/CourtLines.vue'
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
// "Başvurunuz gönderildi" gets its own green card (Design 3.0); any other flash is a normal message
const flash = takeFlash()
const justSent = ref(flash === 'applicationSent')
if (flash && !justSent.value) show('success', flashText(flash))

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
/** Two letters of the kurum name for its round mark (no logo in the application data) */
const initials = computed(() => {
  const words = (app.value?.providerName ?? '').replace(/^Demo\s*·\s*/, '').split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w[0]?.toLocaleUpperCase('tr')).join('')
})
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
  <!-- Design 3.0 (route meta design3): navy band with the course, the status and the kurum; answers in cards; a side card with the conversation and the actions -->
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap">
        <BackLink to="/applications" :label="t.myApps.back" class="back" />
        <header v-if="state === 'ready' && app" class="head">
          <p class="chips"><StatusText :kind="statusKind(app.status)" data-test="status" class="status-pill" /></p>
          <!-- The course name is the link to the course (no separate "Kursa bak"); the kurum name links to the kurum page. -->
          <h1>
            <RouterLink v-if="app.courseId" :to="`/courses/${encodeURIComponent(app.courseId)}`" class="name-link" data-test="course-link">{{ app.courseName }}</RouterLink>
            <template v-else>{{ app.courseName }}</template>
          </h1>
          <p class="by">
            <span class="logo" aria-hidden="true">{{ initials }}</span>
            <RouterLink v-if="app.providerId" :to="`/providers/${encodeURIComponent(app.providerId)}`" class="name-link provider" data-test="provider-link">{{ app.providerName }}</RouterLink>
            <span v-else class="provider">{{ app.providerName }}</span>
          </p>
        </header>
      </div>
    </div>

    <div class="wrap">
      <div v-if="state !== 'ready' || !app" class="layout">
        <div class="pane">
          <SkeletonRows v-if="state === 'loading'" :rows="5" />
          <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
          <EmptyState v-else-if="state === 'notfound'" :title="t.appView.notFoundTitle" :text="t.appView.notFoundText" :level="1" data-test="notfound">
            <RouterLink to="/applications" class="btn">{{ t.myApps.back }}</RouterLink>
          </EmptyState>
        </div>
      </div>

      <article v-else class="layout detail">
        <div class="main">
          <!-- Just sent: a green card that says what happens next, instead of a thin message bar (owner, 2026-12-19) -->
          <section v-if="justSent" class="sent" role="status" data-test="sent">
            <span class="sent-icon" aria-hidden="true"><AppIcon name="check" /></span>
            <div>
              <h2 class="sent-title">{{ t.appView.sentTitle }}</h2>
              <p class="sent-text">{{ t.appView.sentText(app.providerName) }}</p>
            </div>
            <button type="button" class="sent-close" :aria-label="t.filterUi.close" data-test="sent-close" @click="justSent = false"><AppIcon name="close" /></button>
          </section>

          <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

          <div class="pane outcome-pane"><ApplicationOutcome :app="app" /></div>
          <div class="pane"><ApplicationAnswers :app="app" side="user" /></div>
          <div class="pane"><ApplicationTimeline :app="app" :provider="false" /></div>
        </div>

        <aside class="side">
          <section class="pane side-card" aria-labelledby="act-title">
            <h2 id="act-title" class="side-h">{{ t.appView.actions }}</h2>
            <div class="acts">
              <RouterLink v-if="app.conversationId" :to="`/messages/${encodeURIComponent(app.conversationId)}`" class="btn talk" data-test="thread-link"><AppIcon name="send" />{{ t.chatEntry.openThread }}</RouterLink>
              <MessageEntry v-else-if="app.courseId" :course-id="app.courseId" icon />
            </div>
            <div v-if="anyAction" class="more">
              <div class="act-list">
                <button v-if="actions.withdraw" type="button" class="btn quiet" :disabled="busy" data-test="withdraw" @click="confirm = 'withdraw'"><AppIcon name="close" />{{ t.myApps.withdraw }}</button>
                <button v-if="actions.leave" type="button" class="btn quiet" :disabled="busy" data-test="leave" @click="confirm = 'leave'"><AppIcon name="leave" />{{ t.myApps.leave }}</button>
                <button v-if="canHealth" type="button" class="btn quiet" :disabled="busy" data-test="health-withdraw" @click="confirm = 'health'">{{ t.myApps.healthWithdraw }}</button>
              </div>
            </div>
          </section>
        </aside>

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
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding-bottom: var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.back { margin-top: var(--s4); }
.band :deep(.back), .band :deep(.back a) { color: var(--d3-on-band); font-weight: 700; }
.head { margin-top: var(--s3); }
.chips { margin: 0 0 var(--s3); }
.status-pill { display: inline-flex; align-items: center; min-height: var(--s6); padding: 0 var(--s3); border-radius: var(--radius-pill); font-weight: 800; }
h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); overflow-wrap: anywhere; }
.head .name-link { color: inherit; text-decoration: none; }
.head .name-link:hover { color: inherit; text-decoration: underline; text-decoration-thickness: var(--s1); }
.by { display: flex; align-items: center; gap: var(--s3); margin: var(--s4) 0 0; font-weight: 800; }
.logo { display: grid; place-items: center; flex: none; width: var(--d3-size-logo); height: var(--d3-size-logo); border-radius: var(--d3-radius-logo); background: var(--d3-type-sports); color: var(--d3-on-type); font-weight: 900; }
.provider { color: var(--d3-on-band); overflow-wrap: anywhere; }

.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); align-items: start; margin-top: calc(-1 * var(--d3-overlap-phone)); position: relative; }
.main { display: grid; gap: var(--s4); min-width: 0; }
.pane { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.outcome-pane:not(:has(section)) { display: none; }
.main :deep(.page-message:empty) { display: none; }
/* the shared parts keep their markup: their h2 gets the colour bar, their boxes lose the second background */
.main .pane :deep(h2) { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4) !important; font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: -0.025em; }
.main .pane :deep(h2)::before { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--d3-action); }
.pane :deep(.surface) { padding: 0; background: none; border-radius: 0; }
.pane :deep(.answers) { display: grid; gap: var(--s5); }

.sent { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: var(--s4); padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--d3-type-sports); color: var(--d3-on-type); }
.sent-icon { display: grid; place-items: center; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--d3-on-type); color: var(--d3-type-sports); }
.sent-title { margin: 0 0 var(--s1); font-size: var(--d3-fs-h2); font-weight: 900; color: inherit; }
.sent-text { margin: 0; }
.sent-close { display: grid; place-items: center; width: var(--target); height: var(--target); padding: 0; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; }
.sent-close:hover { background: color-mix(in srgb, var(--d3-on-type) 12%, transparent); }

.side { min-width: 0; }
/* İşlemler heads the side card, before Konuşmayı aç (owner, 2026-12-19) */
.side-h { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); font-size: var(--fs-item); font-weight: 900; }
.side-h::before { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--d3-type-sports); }
.side-label { margin: 0 0 var(--s1); color: var(--muted); font-size: var(--fs-small); font-weight: 700; }
.side-status { margin: 0 0 var(--s4); font-size: var(--fs-item); font-weight: 800; }
.acts { display: grid; }
.acts :deep(.btn) { width: 100%; min-height: var(--d3-h-field); border-radius: var(--radius-pill); }
.acts .talk, .acts :deep(.btn.contact) { background: var(--d3-type-sports); color: var(--d3-on-type); font-weight: var(--fw-label); }
.acts .talk:hover, .acts :deep(.btn.contact:hover) { background: color-mix(in srgb, var(--d3-type-sports) 85%, var(--d3-on-type)); color: var(--d3-on-type); }
.more { margin-top: var(--s2); }
.act-list { display: grid; gap: var(--s1); }
/* real buttons, not plain text: a filled pill each; Başvuruyu geri çek in red because it ends the application (owner, 2026-12-19) */
.act-list { gap: var(--s2); }
.act-list .btn { width: 100%; min-height: var(--d3-h-seg); border-radius: var(--radius-pill); background: var(--field); color: var(--ink); font-weight: 700; }
.act-list .btn:hover:not(:disabled) { background: var(--d3-field-hover); color: var(--ink); }
/* the ending actions in the theme's coral (Sanat), like Şikayet et on the course page */
.act-list .btn[data-test='withdraw'], .act-list .btn[data-test='leave'] { background: color-mix(in srgb, var(--d3-type-art) 16%, transparent); color: var(--d3-saved); font-weight: var(--fw-label); }
.act-list .btn[data-test='withdraw']:hover:not(:disabled), .act-list .btn[data-test='leave']:hover:not(:disabled) { background: var(--d3-type-art); color: var(--d3-on-type); }

@media (min-width: 960px) {
  .layout { grid-template-columns: minmax(0, 1fr) var(--d3-w-aside); margin-top: calc(-1 * var(--d3-overlap)); }
  .side { position: sticky; top: var(--s4); }
}
@media (max-width: 599px) {
  h1 { font-size: var(--d3-fs-h1-phone); }
  /* phone: the card starts right under the kurum line (the band's navy below the content is only a little more than the overlap) */
  .band { padding-bottom: var(--d3-band-bottom-phone); }
  .pane, .sent { padding: var(--s4); }
}
</style>
