<script setup lang="ts">
/**
 * One application (docs/admin-panel.md 3.6): every answer of the form and the status history, with links to the course and
 * the provider. No actions: deciding is the provider's job. Health data (height, weight, support needs) is never shown
 * (owner decision A6): the API leaves it out and this page reads a fixed list of fields, so nothing else can slip in.
 * The API logs this view.
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminApplicationDetail } from '@/api/adminTypes'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDate, formatDateTime, formatPhone } from '@/format'
import { t } from '@/i18n'

const route = useRoute()
const applicationId = computed(() => String(route.params.id ?? ''))
usePageTitle(() => t.adminCatalog.applications.detail.title)

const app = ref<AdminApplicationDetail | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    app.value = await adminApi.application(applicationId.value)
  } catch (e) {
    error.value = adminErrorMessage(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

function str(v: unknown): string {
  return typeof v === 'string' || typeof v === 'number' ? String(v) : ''
}
function nested(obj: Record<string, unknown> | null, key: string): unknown {
  return obj ? obj[key] : undefined
}
function dash(v: string): string {
  return v === '' ? t.admin.none : v
}
const d = computed(() => t.adminCatalog.applications.detail)

const applicantName = computed(() => `${str(nested(app.value?.applicant ?? null, 'firstName'))} ${str(nested(app.value?.applicant ?? null, 'lastName'))}`.trim())
const guardianName = computed(() => `${str(nested(app.value?.guardian ?? null, 'firstName'))} ${str(nested(app.value?.guardian ?? null, 'lastName'))}`.trim())

function day(v: unknown): string {
  const s = str(v)
  return s ? formatDate(s) : ''
}
function phone(v: unknown): string {
  const s = str(v)
  return s ? formatPhone(s) : ''
}

const timeline = computed(() => {
  const a = app.value
  if (!a) return []
  const rows: { key: string; at: string }[] = [
    { key: 'submittedAt', at: a.submittedAt },
    ...(a.firstResponseAt ? [{ key: 'firstResponseAt', at: a.firstResponseAt }] : []),
    ...(a.acceptedAt ? [{ key: 'acceptedAt', at: a.acceptedAt }] : []),
    ...(a.finalStatusAt ? [{ key: 'finalStatusAt', at: a.finalStatusAt }] : []),
    { key: 'updatedAt', at: a.updatedAt },
  ]
  return rows
})
</script>

<template>
  <p><RouterLink to="/admin/applications">{{ d.backToList }}</RouterLink></p>
  <h1>{{ d.title }}</h1>
  <SkeletonRows v-if="loading" :rows="4" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="app">
    <p class="muted" data-test="logged">{{ t.admin.logged }}</p>

    <section class="surface block">
      <dl class="facts">
        <div><dt>{{ d.status }}</dt><dd>{{ t.adminCatalog.applications.statuses[app.status] ?? app.status }}</dd></div>
        <div><dt>{{ d.course }}</dt><dd><RouterLink :to="`/admin/courses/${app.courseId}`" data-test="course-link">{{ app.courseName }}</RouterLink></dd></div>
        <div><dt>{{ d.provider }}</dt><dd><RouterLink :to="`/admin/providers/${app.providerId}`" data-test="provider-link">{{ app.providerName }}</RouterLink></dd></div>
        <div><dt>{{ d.account }}</dt><dd><RouterLink :to="`/admin/accounts/${app.accountId}`">{{ d.openAccount }}</RouterLink></dd></div>
        <div><dt>{{ d.relationship }}</dt><dd>{{ app.relationship ? (d.relationships[app.relationship] ?? app.relationship) : t.admin.none }}</dd></div>
        <div><dt>{{ d.warningsRead }}</dt><dd>{{ app.healthWarningsAcknowledged ? t.admin.yes : t.admin.no }}</dd></div>
      </dl>
    </section>

    <h2>{{ d.applicantTitle }}</h2>
    <section class="surface block" data-test="applicant">
      <dl class="facts">
        <div><dt>{{ d.name }}</dt><dd>{{ dash(applicantName) }}</dd></div>
        <div><dt>{{ d.birthDate }}</dt><dd>{{ dash(day(nested(app.applicant, 'birthDate'))) }}</dd></div>
        <div><dt>{{ d.age }}</dt><dd>{{ dash(str(nested(app.applicant, 'age'))) }}</dd></div>
        <div><dt>{{ d.gender }}</dt><dd>{{ dash(d.genders[str(nested(app.applicant, 'gender'))] ?? str(nested(app.applicant, 'gender'))) }}</dd></div>
        <div><dt>{{ d.phone }}</dt><dd>{{ dash(phone(nested(app.applicant, 'phone'))) }}</dd></div>
        <div><dt>{{ d.grade }}</dt><dd>{{ dash(str(nested(app.applicant, 'grade'))) }}</dd></div>
      </dl>
    </section>

    <template v-if="app.guardian">
      <h2>{{ d.guardianTitle }}</h2>
      <section class="surface block" data-test="guardian">
        <dl class="facts">
          <div><dt>{{ d.name }}</dt><dd>{{ dash(guardianName) }}</dd></div>
          <div><dt>{{ d.phone }}</dt><dd>{{ dash(phone(nested(app.guardian, 'phone'))) }}</dd></div>
          <div><dt>{{ d.guardianRelationship }}</dt><dd>{{ dash(d.guardianRelationships[str(nested(app.guardian, 'relationship'))] ?? str(nested(app.guardian, 'relationship'))) }}</dd></div>
        </dl>
      </section>
    </template>

    <h2>{{ d.notesTitle }}</h2>
    <section class="surface block"><p class="text">{{ app.notes || t.admin.none }}</p></section>

    <template v-if="app.tryout">
      <h2>{{ d.tryoutTitle }}</h2>
      <section class="surface block" data-test="tryout">
        <dl class="facts">
          <div><dt>{{ d.tryoutAt }}</dt><dd>{{ str(nested(app.tryout, 'at')) ? formatDateTime(str(nested(app.tryout, 'at'))) : t.admin.none }}</dd></div>
          <div><dt>{{ d.tryoutPlace }}</dt><dd>{{ dash(str(nested(app.tryout, 'place'))) }}</dd></div>
          <div class="wide"><dt>{{ d.tryoutNotes }}</dt><dd class="text">{{ dash(str(nested(app.tryout, 'notes'))) }}</dd></div>
        </dl>
      </section>
    </template>

    <template v-if="app.rejectionReason || app.rejectionNote || app.removalNote">
      <h2>{{ d.decisionTitle }}</h2>
      <section class="surface block" data-test="decision">
        <dl class="facts">
          <div><dt>{{ d.reason }}</dt><dd>{{ app.rejectionReason ? (d.reasons[app.rejectionReason] ?? app.rejectionReason) : t.admin.none }}</dd></div>
          <div class="wide"><dt>{{ d.reasonNote }}</dt><dd class="text">{{ app.rejectionNote || t.admin.none }}</dd></div>
          <div class="wide"><dt>{{ d.removalNote }}</dt><dd class="text">{{ app.removalNote || t.admin.none }}</dd></div>
        </dl>
      </section>
    </template>

    <h2>{{ d.historyTitle }}</h2>
    <section class="surface block" data-test="history">
      <ol class="timeline">
        <li v-for="row in timeline" :key="row.key"><span class="when">{{ formatDateTime(row.at) }}</span> {{ d.timeline[row.key] }}</li>
      </ol>
    </section>

    <p class="muted">{{ d.noActions }}</p>
  </template>
</template>

<style scoped>
h2 { margin-top: var(--gap-section); }
.block { padding: var(--s4); margin-top: var(--s3); }
.facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--w-field-short), 1fr)); gap: var(--s3) var(--s5); margin: 0; }
.facts dt { font-size: var(--fs-small); color: var(--faint); font-weight: var(--fw-label); }
.facts dd { margin: 0; }
.facts .wide { grid-column: 1 / -1; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; }
.timeline { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.when { color: var(--muted); margin-right: var(--s2); }
</style>
