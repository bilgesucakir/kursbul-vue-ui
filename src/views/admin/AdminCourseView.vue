<script setup lang="ts">
/**
 * One course (docs/admin-panel.md 3.5): every field and selected option, the hold note, counts. Actions: Düzenle, Yayından kaldır
 * (unpublish + hold; the note is shown to the kurum's team), Askıyı kaldır, Kursu sil (red, last; 409 COURSE_HAS_APPLICATIONS in words).
 * Düzenle reuses the kurum's own course form parts (Bilgiler and Program ve ücret, including İndirim): the page provides the same
 * editor context the kurum's course page does (src/panel/courseEditor.ts). Conversations are not shown (owner decision A5).
 */
import { computed, onMounted, provide, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminCourseDetail } from '@/api/adminTypes'
import { ApiError } from '@/api/client'
import { providerApi } from '@/api/providers'
import type { Course, ProviderLocation, ProviderType } from '@/api/types'
import AdminActionDialog from '@/components/admin/AdminActionDialog.vue'
import NoteField from '@/components/admin/NoteField.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import CourseInfoTab from '@/views/panel/course/CourseInfoTab.vue'
import CourseScheduleTab from '@/views/panel/course/CourseScheduleTab.vue'
import { courseSections } from '@/admin/courseFacts'
import { adminErrorMessage } from '@/admin/errors'
import { noteTooLong } from '@/admin/note'
import { changesOf, setNotice, useActionDialog } from '@/admin/records'
import { usePageTitle } from '@/composables/usePageTitle'
import { errorMessage, t } from '@/i18n'
import { COURSE_EDITOR } from '@/panel/courseEditor'
import { courseToForm, emptyCourseForm, fieldForCourseErrorCode, formToRequest, validateCourse } from '@/panel/courseForm'
import type { CourseErrors } from '@/panel/courseForm'

type Action = 'unpublish' | 'release' | 'delete'

const route = useRoute()
const router = useRouter()
const courseId = computed(() => String(route.params.id ?? ''))
const L = computed(() => t.adminRecords.course)

const detail = ref<AdminCourseDetail | null>(null)
const locations = ref<ProviderLocation[] | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const notice = ref<string | null>(null)
const editing = ref(false)

const course = computed(() => detail.value?.course ?? null)
usePageTitle(() => course.value?.name || L.value.title)

// ---- the kurum's course form, provided for the reused parts
const form = reactive(emptyCourseForm())
const errors = ref<CourseErrors>({})
const providerType = ref<ProviderType | null>(null)
const locationList = ref<ProviderLocation[]>([])
const locationsStatus = ref<'loading' | 'ready' | 'error'>('loading')
const courseRef = ref<Course | null>(null)
const readOnly = ref(false)
provide(COURSE_EDITOR, { course: courseRef, form, errors, readOnly, providerType, locations: locationList, locationsStatus, save: () => void submit() })

async function load(quiet = false): Promise<void> {
  if (!quiet) loading.value = true
  loadError.value = null
  try {
    const d = await adminApi.course(courseId.value)
    detail.value = d
    courseRef.value = d.course
    Object.assign(form, courseToForm(d.course))
    errors.value = {}
    locationsStatus.value = 'loading'
    const [p, l] = await Promise.allSettled([providerApi.get(d.providerId), providerApi.locations(d.providerId)])
    providerType.value = p.status === 'fulfilled' ? p.value.providerType : null
    locations.value = l.status === 'fulfilled' ? l.value : null
    locationList.value = l.status === 'fulfilled' ? l.value : []
    locationsStatus.value = l.status === 'fulfilled' ? 'ready' : 'error'
  } catch (e) {
    loadError.value = adminErrorMessage(e)
  } finally {
    loading.value = false
  }
}
onMounted(() => load())
watch(courseId, (id, old) => {
  if (id !== old) void load()
})

const sections = computed(() => (course.value ? courseSections(course.value, locations.value) : []))
const accepted = computed(() => detail.value?.counts.applications.ACCEPTED ?? 0)

// ---- edit
const note = ref('')
const noteError = ref<string | null>(null)
const formMessage = ref<string | null>(null)
const saving = ref(false)

function startEdit(): void {
  if (course.value) Object.assign(form, courseToForm(course.value))
  errors.value = {}
  note.value = ''
  noteError.value = null
  formMessage.value = null
  notice.value = null
  editing.value = true
}
function stopEdit(): void {
  editing.value = false
}

async function submit(): Promise<void> {
  const c = course.value
  if (!c || saving.value) return
  formMessage.value = null
  errors.value = validateCourse(form)
  noteError.value = !note.value.trim() ? t.adminRecords.noteRequired : noteTooLong(note.value) ? t.admin.note.tooLong(500) : null
  if (Object.keys(errors.value).length) {
    formMessage.value = t.validation.fixFields
    return
  }
  if (noteError.value) return
  const changes = changesOf(formToRequest(courseToForm(c)), formToRequest(form))
  if (Object.keys(changes).length === 0) {
    formMessage.value = t.admin.errors.NO_CHANGES ?? ''
    return
  }
  saving.value = true
  try {
    await adminApi.editCourse(c.id, { note: note.value.trim(), version: c.version, changes })
    editing.value = false
    notice.value = L.value.saved
    await load(true)
  } catch (e) {
    const field = e instanceof ApiError ? fieldForCourseErrorCode(e.code) : null
    if (field) errors.value = { [field]: errorMessage(e) }
    formMessage.value = adminErrorMessage(e)
  } finally {
    saving.value = false
  }
}

// ---- unpublish, release the hold, delete
const dlg = useActionDialog<Action>()
const dialog = computed(() => {
  const n = course.value?.name ?? ''
  switch (dlg.pending.value) {
    case 'unpublish':
      return { title: L.value.dialog.unpublishTitle(n), text: L.value.dialog.unpublishText, confirm: L.value.dialog.confirmUnpublish, undoable: true, team: true }
    case 'release':
      return { title: L.value.dialog.releaseTitle(n), text: L.value.dialog.releaseText, confirm: L.value.dialog.confirmRelease, undoable: true, team: true }
    case 'delete':
      return {
        title: L.value.dialog.deleteTitle(n),
        text: L.value.dialog.deleteText(detail.value?.counts.applicationsTotal ?? 0, accepted.value),
        confirm: L.value.dialog.confirmDelete,
        undoable: false,
        team: false,
      }
    default:
      return { title: '', text: '', confirm: '', undoable: true, team: false }
  }
})

async function confirm(n: string): Promise<void> {
  let deleted = false
  const ok = await dlg.confirm(n, async (action, text) => {
    if (action === 'delete') {
      await adminApi.deleteCourse(courseId.value, text)
      setNotice(L.value.deleted(course.value?.name ?? ''))
      deleted = true
      return
    }
    if (action === 'unpublish') await adminApi.unpublishCourse(courseId.value, text)
    else await adminApi.releaseCourseHold(courseId.value, text)
    notice.value = action === 'unpublish' ? L.value.unpublished : L.value.released
    await load(true)
  })
  if (ok && deleted) await router.push('/admin/courses')
}
</script>

<template>
  <p><RouterLink to="/admin/courses">{{ L.backToList }}</RouterLink></p>
  <SkeletonRows v-if="loading" :rows="6" />
  <ErrorState v-else-if="loadError" :message="loadError" @retry="load()" />
  <template v-else-if="detail && course">
    <h1>{{ course.name }}</h1>
    <PageMessage kind="success" :message="notice" />

    <div v-if="course.onAdminHold" class="alert warning" role="note" data-test="hold">
      <p>{{ L.holdBanner }}</p>
      <p>{{ L.holdNote }} {{ course.adminHoldNote || t.admin.none }}</p>
    </div>

    <section class="block" aria-labelledby="crs-links">
      <h2 id="crs-links">{{ L.overview }}</h2>
      <div class="surface">
        <dl class="facts">
          <div><dt>{{ L.provider }}</dt><dd><RouterLink :to="`/admin/providers/${detail.providerId}`">{{ detail.providerName }}</RouterLink></dd></div>
          <div><dt>{{ L.providerActive }}</dt><dd>{{ detail.providerActive ? t.admin.yes : t.admin.no }}</dd></div>
          <div><dt>{{ L.visible }}</dt><dd>{{ detail.publiclyVisible ? t.admin.yes : t.admin.no }}</dd></div>
        </dl>
        <h3 class="sub">{{ L.counts }}</h3>
        <dl class="facts">
          <div><dt>{{ L.applicationsTotal }}</dt><dd>{{ detail.counts.applicationsTotal }}</dd></div>
          <div v-for="(n, s) in detail.counts.applications" :key="s"><dt>{{ t.adminCatalog.applications.statuses[s] ?? s }}</dt><dd>{{ n }}</dd></div>
          <div><dt>{{ L.savedBy }}</dt><dd>{{ detail.counts.savedBy }}</dd></div>
          <div><dt>{{ L.conversations }}</dt><dd>{{ detail.counts.conversations }}</dd></div>
        </dl>
        <p class="links">
          <RouterLink :to="{ path: '/admin/applications', query: { courseId: course.id } }">{{ L.applicationsLink }}</RouterLink>
          <RouterLink :to="{ path: '/admin/activity', query: { targetType: 'COURSE', targetId: course.id } }" data-test="link-activity">{{ L.activityLink }}</RouterLink>
        </p>
        <p class="muted">{{ L.noMessages }}</p>
      </div>
    </section>

    <template v-if="editing">
      <h2>{{ L.editTitle }}</h2>
      <p class="muted">{{ L.editHint }}</p>
      <div class="course-parts" data-test="edit-form">
        <CourseInfoTab />
        <CourseScheduleTab />
      </div>
      <form class="surface block note" novalidate @submit.prevent="submit">
        <NoteField v-model="note" :optional="false" team />
        <p v-if="noteError" class="field-error" role="alert" data-test="note-error">{{ noteError }}</p>
        <PageMessage kind="error" :message="formMessage" />
        <div class="btn-row">
          <button type="submit" class="btn" :disabled="saving" data-test="edit-save">{{ saving ? t.provider.saving : t.provider.save }}</button>
          <button type="button" class="btn quiet" :disabled="saving" @click="stopEdit">{{ t.provider.cancel }}</button>
        </div>
      </form>
    </template>
    <template v-else>
      <section class="block" v-for="s in sections" :key="s.key" :aria-label="s.title">
        <h2>{{ s.title }}</h2>
        <div class="surface">
          <dl class="facts">
            <div v-for="[k, v] in s.rows" :key="k"><dt>{{ k }}</dt><dd class="text">{{ v }}</dd></div>
          </dl>
        </div>
      </section>

      <h2>{{ L.actions }}</h2>
      <div class="btn-row">
        <button type="button" class="btn secondary" data-test="edit" @click="startEdit">{{ L.edit }}</button>
        <button v-if="course.status === 'PUBLISHED'" type="button" class="btn danger" data-test="unpublish" @click="dlg.ask('unpublish')">{{ L.unpublish }}</button>
        <button v-if="course.onAdminHold" type="button" class="btn secondary" data-test="release" @click="dlg.ask('release')">{{ L.release }}</button>
        <button type="button" class="btn danger" data-test="delete" @click="dlg.ask('delete')">{{ L.delete }}</button>
      </div>
    </template>
  </template>

  <AdminActionDialog
    :open="dlg.open.value"
    :title="dialog.title"
    :text="dialog.text"
    :confirm-label="dlg.busy.value ? L.dialog.working : dialog.confirm"
    :busy="dlg.busy.value"
    :undoable="dialog.undoable"
    :team="dialog.team"
    :error="dlg.error.value"
    @confirm="confirm"
    @cancel="dlg.cancel"
  />
</template>

<style scoped>
h2 { margin-top: var(--gap-section); }
.block { margin-top: var(--s4); }
.block > .surface { padding: var(--s4); }
.block h2 { margin-top: 0; font-size: var(--fs-section); }
.sub { font-size: var(--fs-text); color: var(--muted); margin: var(--s4) 0 var(--s2); }
.facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--w-field-short), 1fr)); gap: var(--s3) var(--s5); margin: 0; }
.facts dt { font-size: var(--fs-small); color: var(--faint); font-weight: var(--fw-label); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.text { white-space: pre-wrap; }
.links { display: flex; flex-wrap: wrap; gap: var(--s4); margin: var(--s3) 0 0; }
.note { max-width: var(--w-form); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
