<script setup lang="ts">
/**
 * One report (docs/admin-panel.md 3.2). Shows the reported thing with its context (a message with up to 5 messages
 * before and after, a course card, a provider card, a picture), lets the admin close the report (Çözüldü / Yoksay, optional
 * note) and act on the target. Every action on the target opens the confirm step with a note; nothing is sent before confirming.
 * Closing a report never acts on the target. The API logs this view.
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminMessageItem, AdminReportDetail } from '@/api/adminTypes'
import { REMOVED_MESSAGE_MARKER } from '@/api/adminTypes'
import AdminActionDialog from '@/components/admin/AdminActionDialog.vue'
import NoteField from '@/components/admin/NoteField.vue'
import ReportStatusPill from '@/components/admin/ReportStatus.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { noteTooLong } from '@/admin/note'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'

type Action = 'removeMessage' | 'suspendSender' | 'unpublishCourse' | 'deactivateProvider' | 'deleteImage'

const route = useRoute()
const reportId = computed(() => String(route.params.id ?? ''))
usePageTitle(() => t.admin.reports.detailTitle)

const report = ref<AdminReportDetail | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const notice = ref<string | null>(null)
const actionError = ref<string | null>(null)

async function load(quiet = false): Promise<void> {
  if (!quiet) loading.value = true
  loadError.value = null
  try {
    report.value = await adminApi.report(reportId.value)
  } catch (e) {
    loadError.value = adminErrorMessage(e)
  } finally {
    loading.value = false
  }
}
onMounted(() => load())

const target = computed(() => report.value?.target ?? null)
const isOpen = computed(() => report.value?.status === 'OPEN')

// ---- Actions on the target
const pending = ref<Action | null>(null)
const busy = ref(false)
const dialogError = ref<string | null>(null)

/** Which actions the shortcuts offer for this report. */
const actions = computed<Action[]>(() => {
  const r = report.value
  const tg = target.value
  if (!r || !tg?.exists) return []
  const list: Action[] = []
  if (tg.message) {
    if (tg.message.reported.body !== REMOVED_MESSAGE_MARKER) list.push('removeMessage')
    list.push('suspendSender')
  }
  if (tg.course) {
    if (tg.course.status === 'PUBLISHED') list.push('unpublishCourse')
    if (tg.course.providerActive) list.push('deactivateProvider')
  }
  if (tg.provider?.active) list.push('deactivateProvider')
  if (tg.image) list.push('deleteImage')
  return list
})

const dialog = computed(() => {
  const tg = target.value
  switch (pending.value) {
    case 'removeMessage':
      return { title: t.admin.reports.dialog.removeMessageTitle, text: t.admin.reports.dialog.removeMessageText, confirm: t.admin.reports.dialog.confirmRemove, undoable: false, team: false }
    case 'suspendSender':
      return { title: t.admin.reports.dialog.suspendTitle(tg?.message?.reported.senderName ?? ''), text: t.admin.reports.dialog.suspendText, confirm: t.admin.reports.dialog.confirmSuspend, undoable: true, team: false }
    case 'unpublishCourse':
      return { title: t.admin.reports.dialog.unpublishTitle(tg?.course?.name ?? ''), text: t.admin.reports.dialog.unpublishText, confirm: t.admin.reports.dialog.confirmUnpublish, undoable: true, team: true }
    case 'deactivateProvider':
      return {
        title: t.admin.reports.dialog.deactivateTitle(tg?.provider?.name ?? tg?.course?.providerName ?? ''),
        text: t.admin.reports.dialog.deactivateText,
        confirm: t.admin.reports.dialog.confirmDeactivate,
        undoable: true,
        team: true,
      }
    case 'deleteImage':
      return { title: t.admin.reports.dialog.deleteImageTitle, text: t.admin.reports.dialog.deleteImageText, confirm: t.admin.reports.dialog.confirmDeleteImage, undoable: false, team: false }
    default:
      return { title: '', text: '', confirm: '', undoable: false, team: false }
  }
})

function ask(action: Action): void {
  dialogError.value = null
  notice.value = null
  actionError.value = null
  pending.value = action
}

function cancel(): void {
  if (!busy.value) pending.value = null
}

async function perform(action: Action, note: string): Promise<string> {
  const tg = target.value!
  switch (action) {
    case 'removeMessage':
      await adminApi.removeMessage(tg.message!.reported.id, note)
      return t.admin.reports.done.messageRemoved
    case 'suspendSender':
      await adminApi.suspendAccount(tg.message!.reported.senderAccountId, note)
      return t.admin.reports.done.accountSuspended
    case 'unpublishCourse':
      await adminApi.unpublishCourse(tg.course!.id, note)
      return t.admin.reports.done.courseUnpublished
    case 'deactivateProvider':
      await adminApi.deactivateProvider((tg.provider?.id ?? tg.course!.providerId), note)
      return t.admin.reports.done.providerDeactivated
    case 'deleteImage':
      await adminApi.deleteImage(tg.image!.id, note)
      return t.admin.reports.done.imageDeleted
  }
}

async function confirm(note: string): Promise<void> {
  const action = pending.value
  if (!action || busy.value) return
  busy.value = true
  dialogError.value = null
  try {
    notice.value = await perform(action, note)
    pending.value = null
    await load(true)
  } catch (e) {
    dialogError.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}

// ---- Closing the report
const closeNote = ref('')
const closing = ref(false)

async function close(kind: 'resolve' | 'dismiss'): Promise<void> {
  if (closing.value || noteTooLong(closeNote.value)) return
  closing.value = true
  notice.value = null
  actionError.value = null
  try {
    if (kind === 'resolve') await adminApi.resolveReport(reportId.value, closeNote.value)
    else await adminApi.dismissReport(reportId.value, closeNote.value)
    notice.value = kind === 'resolve' ? t.admin.reports.done.resolved : t.admin.reports.done.dismissed
    closeNote.value = ''
    await load(true)
  } catch (e) {
    actionError.value = adminErrorMessage(e)
  } finally {
    closing.value = false
  }
}

function body(m: AdminMessageItem): string {
  return m.body === REMOVED_MESSAGE_MARKER ? t.admin.reports.removedMarker : m.body
}
</script>

<template>
  <p><RouterLink to="/admin/reports">{{ t.admin.reports.backToList }}</RouterLink></p>
  <h1>{{ t.admin.reports.detailTitle }}</h1>
  <SkeletonRows v-if="loading" :rows="4" />
  <ErrorState v-else-if="loadError" :message="loadError" @retry="load()" />
  <template v-else-if="report">
    <PageMessage kind="success" :message="notice" />
    <PageMessage kind="error" :message="actionError" />
    <p class="muted" data-test="logged">{{ t.admin.logged }}</p>

    <section class="surface block">
      <dl class="facts">
        <div><dt>{{ t.admin.reports.cols.status }}</dt><dd><ReportStatusPill :status="report.status" /></dd></div>
        <div><dt>{{ t.admin.reports.targetType }}</dt><dd>{{ t.admin.reports.targetTypes[report.targetType] ?? report.targetType }}</dd></div>
        <div><dt>{{ t.admin.reports.createdAt }}</dt><dd>{{ formatDateTime(report.createdAt) }}</dd></div>
        <div>
          <dt>{{ t.admin.reports.reporter }}</dt>
          <dd>
            <RouterLink v-if="report.reporter" :to="`/admin/accounts/${report.reporter.accountId}`">{{ report.reporter.name }}</RouterLink>
            <template v-else>{{ t.admin.reports.reporterGone }}</template>
          </dd>
        </div>
        <div class="wide"><dt>{{ t.admin.reports.reason }}</dt><dd class="text">{{ report.reason }}</dd></div>
        <template v-if="report.status !== 'OPEN'">
          <div><dt>{{ t.admin.reports.closedAt }}</dt><dd>{{ report.resolvedAt ? formatDateTime(report.resolvedAt) : t.admin.none }}</dd></div>
          <div><dt>{{ t.admin.reports.closedBy }}</dt><dd>{{ report.resolvedBy?.name ?? t.admin.none }}</dd></div>
          <div class="wide"><dt>{{ t.admin.reports.closeNote }}</dt><dd class="text">{{ report.resolutionNote || t.admin.none }}</dd></div>
        </template>
      </dl>
    </section>

    <h2>{{ t.admin.reports.targetTitle }}</h2>
    <section class="surface block" data-test="target">
      <p v-if="!target?.exists" class="muted">{{ t.admin.reports.gone }}</p>

      <template v-else-if="target.message">
        <p class="muted">{{ t.admin.reports.conversation(target.message.providerName, target.message.user.name) }}</p>
        <h3 class="sub">{{ t.admin.reports.before }}</h3>
        <p v-if="target.message.before.length === 0" class="muted">{{ t.admin.reports.noMessages }}</p>
        <ul class="thread">
          <li v-for="m in target.message.before" :key="m.id" class="msg">
            <p class="who">{{ m.senderName }} <span class="muted">({{ t.admin.reports.sides[m.side] }}) {{ formatDateTime(m.createdAt) }}</span></p>
            <p class="text">{{ body(m) }}</p>
          </li>
        </ul>
        <div class="msg reported" data-test="reported-message">
          <p class="who">{{ t.admin.reports.reportedMark }}: {{ target.message.reported.senderName }} <span class="muted">({{ t.admin.reports.sides[target.message.reported.side] }}) {{ formatDateTime(target.message.reported.createdAt) }}</span></p>
          <p class="text">{{ body(target.message.reported) }}</p>
        </div>
        <h3 class="sub">{{ t.admin.reports.after }}</h3>
        <p v-if="target.message.after.length === 0" class="muted">{{ t.admin.reports.noMessages }}</p>
        <ul class="thread">
          <li v-for="m in target.message.after" :key="m.id" class="msg">
            <p class="who">{{ m.senderName }} <span class="muted">({{ t.admin.reports.sides[m.side] }}) {{ formatDateTime(m.createdAt) }}</span></p>
            <p class="text">{{ body(m) }}</p>
          </li>
        </ul>
      </template>

      <template v-else-if="target.course">
        <h3 class="sub">{{ target.course.name }}</h3>
        <dl class="facts">
          <div><dt>{{ t.admin.reports.courseFacts.type }}</dt><dd>{{ t.courses.types[target.course.type] ?? target.course.type }}</dd></div>
          <div><dt>{{ t.admin.reports.courseFacts.format }}</dt><dd>{{ t.admin.reports.formats[target.course.lessonFormat] ?? target.course.lessonFormat }}</dd></div>
          <div><dt>{{ t.admin.reports.courseFacts.status }}</dt><dd>{{ t.admin.reports.courseStatuses[target.course.status] ?? target.course.status }}</dd></div>
          <div><dt>{{ t.admin.reports.courseFacts.accepting }}</dt><dd>{{ target.course.acceptingApplications ? t.admin.yes : t.admin.no }}</dd></div>
          <div><dt>{{ t.admin.reports.courseFacts.visible }}</dt><dd>{{ target.course.publiclyVisible ? t.admin.yes : t.admin.no }}</dd></div>
          <div><dt>{{ t.admin.reports.courseFacts.provider }}</dt><dd>{{ target.course.providerName }}</dd></div>
          <div><dt>{{ t.admin.reports.courseFacts.providerActive }}</dt><dd>{{ target.course.providerActive ? t.admin.yes : t.admin.no }}</dd></div>
        </dl>
        <p class="links">
          <RouterLink :to="`/admin/courses/${target.course.id}`">{{ t.admin.reports.openCourse }}</RouterLink>
          <RouterLink :to="`/admin/providers/${target.course.providerId}`">{{ t.admin.reports.openProvider }}</RouterLink>
        </p>
      </template>

      <template v-else-if="target.provider">
        <h3 class="sub">{{ target.provider.name }}</h3>
        <dl class="facts">
          <div><dt>{{ t.admin.reports.providerFacts.type }}</dt><dd>{{ t.provider.types[target.provider.providerType] ?? target.provider.providerType }}</dd></div>
          <div><dt>{{ t.admin.reports.providerFacts.active }}</dt><dd>{{ target.provider.active ? t.admin.yes : t.admin.no }}</dd></div>
          <div><dt>{{ t.admin.reports.providerFacts.visible }}</dt><dd>{{ target.provider.publiclyVisible ? t.admin.yes : t.admin.no }}</dd></div>
        </dl>
        <p class="links"><RouterLink :to="`/admin/providers/${target.provider.id}`">{{ t.admin.reports.openProvider }}</RouterLink></p>
      </template>

      <template v-else-if="target.image">
        <img :src="target.image.image.urls.medium" :alt="t.admin.reports.imageAlt" class="picture" :width="target.image.image.width" :height="target.image.image.height" decoding="async" />
        <dl class="facts">
          <div><dt>{{ t.admin.reports.imageFacts.kind }}</dt><dd>{{ t.admin.reports.imageKinds[target.image.kind] ?? target.image.kind }}</dd></div>
          <div><dt>{{ t.admin.reports.imageFacts.provider }}</dt><dd><RouterLink :to="`/admin/providers/${target.image.providerId}`">{{ target.image.providerName }}</RouterLink></dd></div>
          <div><dt>{{ t.admin.reports.imageFacts.visible }}</dt><dd>{{ target.image.publiclyVisible ? t.admin.yes : t.admin.no }}</dd></div>
        </dl>
      </template>
    </section>

    <template v-if="actions.length">
      <h2>{{ t.admin.reports.actionsTitle }}</h2>
      <p class="muted">{{ t.admin.reports.actionsHint }}</p>
      <div class="btn-row" data-test="actions">
        <button v-for="act in actions" :key="act" type="button" class="btn danger" :data-test="`act-${act}`" @click="ask(act)">{{ t.admin.reports.actions[act] }}</button>
      </div>
    </template>

    <template v-if="isOpen">
      <h2>{{ t.admin.reports.closeTitle }}</h2>
      <form class="surface block close" @submit.prevent>
        <NoteField v-model="closeNote" :label="t.admin.reports.closeNote" :hint="t.admin.reports.closeNoteHint" />
        <div class="btn-row">
          <button type="button" class="btn" :disabled="closing || noteTooLong(closeNote)" data-test="resolve" @click="close('resolve')">{{ closing ? t.admin.reports.closing : t.admin.reports.resolve }}</button>
          <button type="button" class="btn secondary" :disabled="closing || noteTooLong(closeNote)" data-test="dismiss" @click="close('dismiss')">{{ t.admin.reports.dismiss }}</button>
        </div>
      </form>
    </template>
  </template>

  <AdminActionDialog
    :open="pending !== null"
    :title="dialog.title"
    :text="dialog.text"
    :confirm-label="busy ? t.admin.reports.dialog.working : dialog.confirm"
    :busy="busy"
    :undoable="dialog.undoable"
    :team="dialog.team"
    :error="dialogError"
    @confirm="confirm"
    @cancel="cancel"
  />
</template>

<style scoped>
h2 { margin-top: var(--gap-section); }
.block { padding: var(--s4); margin-top: var(--s3); }
.close { max-width: var(--w-form); }
.facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--w-field-short), 1fr)); gap: var(--s3) var(--s5); margin: 0; }
.facts dt { font-size: var(--fs-small); color: var(--faint); font-weight: var(--fw-label); }
.facts dd { margin: 0; }
.facts .wide { grid-column: 1 / -1; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; }
.sub { font-size: var(--fs-text); color: var(--muted); margin: var(--s3) 0 var(--s2); }
.thread { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.msg { background: var(--sunk); border-radius: var(--radius); padding: var(--s3); }
.msg .who { margin: 0 0 var(--s1); font-weight: var(--fw-label); }
.reported { background: var(--primary-soft); margin: var(--s3) 0; }
.picture { max-width: 100%; height: auto; border-radius: var(--radius); margin-bottom: var(--s3); }
.links { display: flex; flex-wrap: wrap; gap: var(--s4); margin: var(--s3) 0 0; }
</style>
