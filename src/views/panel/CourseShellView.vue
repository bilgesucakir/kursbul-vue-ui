<script setup lang="ts">
/**
 * One course (docs/tabs/panel-courses.md sections 2 and 3): the header (name, status line, the one main action for
 * the status, a menu with the rest), the tabs (each a route), and the one form the two form tabs share.
 * `/panel/courses/new` is the same page without a saved course. The tabs inject the form (src/panel/courseEditor.ts).
 */
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { providerApplicationApi } from '@/api/applications'
import { ApiError } from '@/api/client'
import { courseApi } from '@/api/courses'
import { courseJoinApi } from '@/api/courseJoins'
import { providerApi } from '@/api/providers'
import type { Course, ProviderLocation, ProviderType } from '@/api/types'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import type { StatusKind } from '@/components/ui/StatusText.vue'
import TabNav from '@/components/ui/TabNav.vue'
import UnsavedDialog from '@/components/ui/UnsavedDialog.vue'
import type { TabItem } from '@/components/ui/TabNav.vue'
import { flashText, setFlash, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { useUnsavedGuard } from '@/composables/useUnsavedGuard'
import { errorMessage, lang, t } from '@/i18n'
import { COURSE_EDITOR } from '@/panel/courseEditor'
import { planAccess } from '@/panel/planAccess'
import { JOIN_COUNT } from '@/panel/joinCount'
import {
  changedFields,
  courseToForm,
  emptyCourseForm,
  fieldForCourseErrorCode,
  firstTabWithErrors,
  formToRequest,
  restoreFields,
  shortValue,
  snapshot,
  tabOfField,
  validateCourse,
} from '@/panel/courseForm'
import type { CourseErrors, CourseForm, CourseTab, FormKey } from '@/panel/courseForm'
import { currentProvider } from '@/panel/currentProvider'
import { canManageCourses } from '@/panel/permissions'
import { useProviderId } from '@/panel/useProviderId'

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const courseId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null))
const isNew = computed(() => courseId.value === null)
const base = computed(() => (courseId.value ? `/panel/courses/${encodeURIComponent(courseId.value)}` : '/panel/courses/new'))

// After "Kaydet" on a new course, or "Kopyala", the person lands here with a message.
const flash = takeFlash()
if (flash) show('success', flashText(flash))

const status = ref<'loading' | 'ready' | 'error' | 'missing'>('loading')
const loadError = ref<string | null>(null)
const course = ref<Course | null>(null)
const form = reactive(emptyCourseForm())
const baseline = ref(snapshot(form))
const errors = ref<CourseErrors>({})
const attempted = ref(false)
const busy = ref<null | 'save' | 'publish' | 'accepting' | 'other'>(null)

const providerType = ref<ProviderType | null>(null)
const locations = ref<ProviderLocation[]>([])
const locationsStatus = ref<'loading' | 'ready' | 'error'>('loading')

/** Your own input, kept while the latest saved version is shown (after a 409). */
const conflict = ref<{ mine: CourseForm; keys: FormKey[] } | null>(null)

const role = computed(() => currentProvider.role.value)
const canManage = computed(() => canManageCourses(role.value))
const archived = computed(() => course.value?.status === 'ARCHIVED')
const readOnly = computed(() => !canManage.value || archived.value)
const dirty = computed(() => snapshot(form) !== baseline.value)
/** Asks before the page is left; moving between the tabs keeps the form and does not ask. */
const unsaved = useUnsavedGuard(() => dirty.value && !readOnly.value)

function fill(c: Course): void {
  course.value = c
  Object.assign(form, courseToForm(c))
  baseline.value = snapshot(form)
  errors.value = {}
  attempted.value = false
}

/** The server's answer to a status change: only the course and its version, so unsaved input stays. */
function applyMeta(c: Course): void {
  course.value = c
  form.version = c.version
}

async function loadLists(): Promise<void> {
  const id = pid.value
  if (!id) return
  locationsStatus.value = 'loading'
  const [p, l] = await Promise.allSettled([providerApi.get(id), providerApi.locations(id)])
  providerType.value = p.status === 'fulfilled' ? p.value.providerType : null
  locations.value = l.status === 'fulfilled' ? l.value : []
  locationsStatus.value = l.status === 'fulfilled' ? 'ready' : 'error'
}

/** Pending joins of this course for the badge on the Üyeler tab (the API's per-course count). */
const pendingJoins = ref<number | null>(null)
async function refreshJoinCount(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) {
    pendingJoins.value = null
    return
  }
  try {
    pendingJoins.value = (await courseJoinApi.count(id, cid)).pending
  } catch {
    pendingJoins.value = null // no badge; the tab itself shows its own error
  }
}
provide(JOIN_COUNT, { pending: pendingJoins, refresh: refreshJoinCount })

/** New applications of this course (nobody opened them yet) for the number on the Başvurular tab: one request with one row. */
const newApplications = ref<number | null>(null)
async function refreshApplicationCount(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) {
    newApplications.value = null
    return
  }
  try {
    newApplications.value = (await providerApplicationApi.listForCourse(id, cid, { unseen: true, size: 1 })).totalElements
  } catch {
    newApplications.value = null // no number; the tab shows its own error
  }
}

async function load(): Promise<void> {
  const id = pid.value
  if (!id) return
  conflict.value = null
  void loadLists()
  void refreshJoinCount()
  void refreshApplicationCount()
  if (courseId.value === null) {
    course.value = null
    Object.assign(form, emptyCourseForm())
    baseline.value = snapshot(form)
    errors.value = {}
    status.value = 'ready'
    return
  }
  status.value = 'loading'
  try {
    fill(await courseApi.get(id, courseId.value))
    status.value = 'ready'
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      status.value = 'missing'
    } else {
      loadError.value = errorMessage(e)
      status.value = 'error'
    }
  }
}
onMounted(load)
watch([pid, courseId], load)

// While the person has tried to save once, the checks run again as they type, so a fixed field loses its message.
watch(
  form,
  () => {
    if (attempted.value) errors.value = validateCourse(form)
  },
  { deep: true },
)

provide(COURSE_EDITOR, { course, form, errors, readOnly, providerType, locations, locationsStatus, save: () => void save() })

// ---- header ----

const title = computed(() => (isNew.value ? t.courses.newTitle : course.value?.name || t.courses.unnamed))
const statusKind = computed<StatusKind>(() => {
  const c = course.value
  if (!c) return 'draft'
  if (c.onAdminHold) return 'hold'
  return c.status === 'PUBLISHED' ? 'published' : c.status === 'ARCHIVED' ? 'archived' : 'draft'
})
const branchName = (c: Course): string => (c.branch ? (lang.value === 'en' ? c.branch.nameEn : c.branch.nameTr) : (c.customBranchName ?? ''))
const kindLine = computed(() => {
  const c = course.value
  if (!c) return ''
  const left = [t.courses.types[c.type], branchName(c)].filter(Boolean).join(' › ')
  return [left, t.courses.formats[c.lessonFormat]].filter(Boolean).join(' · ')
})

const tabItems = computed<TabItem[]>(() => {
  const items: TabItem[] = [
    { to: base.value, label: t.courses.tabs.info },
    { to: `${base.value}/schedule`, label: t.courses.tabs.schedule },
  ]
  if (!isNew.value) {
    items.push(
      { to: `${base.value}/applications`, label: newApplications.value ? `${t.courses.tabs.applications} ${newApplications.value}` : t.courses.tabs.applications },
      ...(planAccess.hides('STUDENT_MANAGEMENT') ? [] : [{ to: `${base.value}/members`, label: pendingJoins.value ? `${t.courses.tabs.members} ${pendingJoins.value}` : t.courses.tabs.members }]),
      ...(planAccess.hides('ATTENDANCE') ? [] : [{ to: `${base.value}/attendance`, label: t.courses.tabs.attendance, exact: false }]),
      ...(planAccess.hides('DUES') ? [] : [{ to: `${base.value}/dues`, label: t.courses.tabs.dues, exact: false }]),
      { to: `${base.value}/space`, label: t.courses.tabs.space },
      { to: `${base.value}/calendar`, label: t.courses.tabs.calendar },
    )
  }
  return items
})

const currentTab = computed<CourseTab | 'other'>(() =>
  route.path === base.value ? 'info' : route.path === `${base.value}/schedule` ? 'schedule' : 'other',
)

/** The one main action for the status (docs/tabs/panel-courses.md section 2). */
const mainAction = computed<{ label: string; busyLabel: string; icon: IconName; run: () => void; danger?: boolean; go?: boolean } | null>(() => {
  const c = course.value
  if (!c || !canManage.value) return null
  // Yayınla is green (owner 2026-12-23)
  if (c.status === 'DRAFT' && !c.onAdminHold) return { label: t.courses.publish, busyLabel: t.courses.publishing, icon: 'check', run: () => void publish(), go: true }
  if (c.status === 'PUBLISHED') {
    return {
      label: c.acceptingApplications ? t.courses.closeApps : t.courses.openApps,
      busyLabel: t.courses.working,
      icon: c.acceptingApplications ? 'x-circle' : 'apply',
      // closing is the step that stops people: red (owner 2026-12-23)
      danger: c.acceptingApplications,
      run: () => void toggleAccepting(),
    }
  }
  return null
})
const mainBusy = computed(() => busy.value === 'publish' || busy.value === 'accepting')

// ---- the menu ----

const menuOpen = ref(false)
const moreEl = ref<HTMLElement | null>(null)

interface MenuItem {
  key: string
  label: string
  run: () => void
  /** Taslağa al and Arşivle are yellow, Sil red (owner 2026-12-23) */
  tone?: 'danger'
}
const menuItems = computed<MenuItem[]>(() => {
  const c = course.value
  if (!c || !canManage.value) return []
  const items: MenuItem[] = [{ key: 'duplicate', label: t.courses.duplicate, run: () => void duplicate() }]
  if (c.status === 'PUBLISHED') items.push({ key: 'unpublish', label: t.courses.unpublish, run: () => void unpublish() })
  if (c.status !== 'ARCHIVED') items.push({ key: 'archive', label: t.courses.archive, run: () => (confirm.value = 'archive') })
  items.push({ key: 'delete', label: t.dialog.delete, run: () => (confirm.value = 'delete'), tone: 'danger' })
  return items
})

async function toggleMenu(): Promise<void> {
  menuOpen.value = !menuOpen.value
  if (menuOpen.value) {
    await nextTick()
    moreEl.value?.querySelector<HTMLElement>('.more-list button')?.focus()
  }
}
function closeMenu(returnFocus = false): void {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (returnFocus) moreEl.value?.querySelector<HTMLElement>('.more-button')?.focus()
}
function runItem(item: MenuItem): void {
  closeMenu()
  item.run()
}
function onDocClick(e: MouseEvent): void {
  if (menuOpen.value && moreEl.value && !moreEl.value.contains(e.target as Node)) closeMenu()
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

// ---- saving ----

async function showErrors(): Promise<void> {
  const tabs = new Set(Object.keys(errors.value).map(tabOfField))
  let here: CourseTab | 'other' = currentTab.value
  if (here === 'other' || !tabs.has(here)) {
    const first = firstTabWithErrors(errors.value)
    if (first) {
      await router.push(first === 'info' ? base.value : `${base.value}/schedule`)
      here = first
    }
  }
  const other: CourseTab = here === 'info' ? 'schedule' : 'info'
  const text = tabs.has(other) ? `${t.validation.fixFields} ${t.courses.fixOtherTab(t.courses.tabs[other])}` : t.validation.fixFields
  show('error', text)
  await focusFirstError(document.getElementById('main'))
}

/** Saves the form (POST for a new course, PUT with the version otherwise). Returns true when it was saved. */
async function save(): Promise<boolean> {
  const id = pid.value
  if (!id || readOnly.value || busy.value) return false
  clear()
  attempted.value = true
  errors.value = validateCourse(form)
  if (Object.keys(errors.value).length) {
    await showErrors()
    return false
  }
  busy.value = 'save'
  try {
    const body = formToRequest(form)
    if (courseId.value === null) {
      const created = await courseApi.create(id, body)
      setFlash('courseCreated')
      unsaved.release()
      const tab = currentTab.value === 'schedule' ? '/schedule' : ''
      await router.replace(`/panel/courses/${encodeURIComponent(created.id)}${tab}`)
      return true
    }
    fill(await courseApi.update(id, courseId.value, body))
    conflict.value = null
    show('success', t.courses.saved)
    await focusTitle()
    return true
  } catch (e) {
    const code = e instanceof ApiError ? e.code : ''
    const field = fieldForCourseErrorCode(code)
    if (code === 'STALE_VERSION') {
      show('error', t.courses.stale, true)
      await focusTitle()
    } else if (field) {
      errors.value = { [field]: errorMessage(e) }
      await showErrors()
    } else {
      show('error', errorMessage(e))
      await focusTitle()
    }
    return false
  } finally {
    busy.value = null
  }
}

/** "Son hâlini yükle": the latest saved version is shown; what the person typed is kept to bring back. */
async function reloadLatest(): Promise<void> {
  const id = pid.value
  if (!id || !courseId.value) return
  const mine = JSON.parse(JSON.stringify(form)) as CourseForm
  clear()
  try {
    const latest = await courseApi.get(id, courseId.value)
    fill(latest)
    const keys = changedFields(form, mine)
    conflict.value = keys.length ? { mine, keys } : null
    show('info', t.courses.reloaded)
  } catch (e) {
    show('error', errorMessage(e))
  }
  await focusTitle()
}

function restoreMine(): void {
  const c = conflict.value
  if (!c) return
  restoreFields(form, c.mine, c.keys)
  conflict.value = null
  show('info', t.courses.mineRestored)
}

function discard(): void {
  clear()
  conflict.value = null
  if (course.value) fill(course.value)
  else {
    Object.assign(form, emptyCourseForm())
    baseline.value = snapshot(form)
    errors.value = {}
    attempted.value = false
  }
}

// ---- status changes ----

async function act(kind: 'publish' | 'accepting' | 'other', fn: () => Promise<Course>, okText: string, mode: 'fill' | 'meta'): Promise<void> {
  if (busy.value) return
  clear()
  busy.value = kind
  try {
    const c = await fn()
    if (mode === 'fill') fill(c)
    else applyMeta(c)
    show('success', okText)
  } catch (e) {
    const stale = e instanceof ApiError && e.code === 'STALE_VERSION'
    show('error', stale ? t.courses.stale : errorMessage(e), stale) // PLAN_LIMIT_REACHED names the Başlangıç limit (planLimitMessage)
  } finally {
    busy.value = null
  }
  await focusTitle()
}

async function publish(): Promise<void> {
  const id = pid.value
  const c = course.value
  if (!id || !c) return
  if (dirty.value && !(await save())) return
  await act('publish', () => courseApi.publish(id, c.id), t.courses.published, 'fill')
}

async function toggleAccepting(): Promise<void> {
  const id = pid.value
  const c = course.value
  if (!id || !c) return
  const open = !c.acceptingApplications
  await act('accepting', () => courseApi.setAccepting(id, c.id, open, c.version), open ? t.courses.appsOpened : t.courses.appsClosedDone, 'meta')
}

async function unpublish(): Promise<void> {
  const id = pid.value
  const c = course.value
  if (id && c) await act('other', () => courseApi.unpublish(id, c.id), t.courses.unpublished, 'meta')
}

async function duplicate(): Promise<void> {
  const id = pid.value
  const c = course.value
  if (!id || !c || busy.value) return
  clear()
  busy.value = 'other'
  try {
    const copy = await courseApi.duplicate(id, c.id)
    setFlash('courseDuplicated')
    await router.push(`/panel/courses/${encodeURIComponent(copy.id)}`)
  } catch (e) {
    show('error', errorMessage(e))
    await focusTitle()
  } finally {
    busy.value = null
  }
}

const confirm = ref<null | 'archive' | 'delete'>(null)
const confirmBusy = ref(false)

async function confirmed(): Promise<void> {
  const id = pid.value
  const c = course.value
  const what = confirm.value
  if (!id || !c || !what) return
  confirmBusy.value = true
  clear()
  try {
    if (what === 'archive') {
      fill(await courseApi.archive(id, c.id))
      show('success', t.courses.archived)
    } else {
      await courseApi.remove(id, c.id)
      setFlash('courseDeleted')
      unsaved.release()
      confirm.value = null
      await router.push('/panel/courses')
      return
    }
  } catch (e) {
    show('error', errorMessage(e)) // for example COURSE_HAS_APPLICATIONS, said in words
  } finally {
    confirmBusy.value = false
    confirm.value = null
  }
  await focusTitle()
}

const confirmTitle = computed(() => {
  const name = course.value?.name || t.courses.unnamed
  return confirm.value === 'archive' ? t.courses.archiveTitle(name) : t.courses.deleteTitle(name)
})

const mineList = computed(() =>
  (conflict.value?.keys ?? []).map((k) => ({ key: k, label: t.courses.fields[k] ?? k, value: conflict.value ? shortValue(conflict.value.mine, k) : '' })),
)
</script>

<template>
  <SkeletonRows v-if="status === 'loading'" :rows="3" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="status === 'missing'" :level="1" :title="t.courses.notFoundTitle" :text="t.courses.notFoundText">
    <RouterLink to="/panel/courses" class="btn">{{ t.courses.backToList }}</RouterLink>
  </EmptyState>

  <template v-else>
    <header class="course-head">
      <div class="titles">
        <h1>{{ title }}</h1>
        <p class="status-line">
          <StatusText :kind="statusKind" />
          <span v-if="course?.hasActiveDiscount" class="discount cbadge tone-eq">{{ t.courses.discounted }}</span>
          <span v-if="kindLine">{{ kindLine }}</span>
        </p>
      </div>
      <div v-if="mainAction || menuItems.length" class="actions">
        <button
          v-if="mainAction"
          type="button"
          :class="['btn', { secondary: dirty && course?.status === 'DRAFT', danger: mainAction.danger, strong: mainAction.danger, go: mainAction.go && !dirty }]"
          :data-test="mainAction.danger ? 'close-apps' : undefined"
          :disabled="busy !== null"
          @click="mainAction.run"
        >
          <AppIcon :name="mainAction.icon" />{{ mainBusy ? mainAction.busyLabel : mainAction.label }}
        </button>
        <div v-if="menuItems.length" ref="moreEl" class="more" @keydown.esc="closeMenu(true)">
          <button
            type="button"
            class="btn secondary more-button"
            aria-haspopup="true"
            aria-controls="course-menu"
            :aria-expanded="menuOpen"
            :disabled="busy !== null"
            @click="toggleMenu"
          >
            {{ t.courses.moreLabel }}
            <AppIcon name="chevron-down" />
          </button>
          <ul v-if="menuOpen" id="course-menu" class="more-list">
            <li v-for="item in menuItems" :key="item.key">
              <button type="button" :class="['btn quiet', item.tone ? `tone-${item.tone}` : null]" :data-test="`menu-${item.key}`" @click="runItem(item)">{{ item.label }}</button>
            </li>
          </ul>
        </div>
      </div>
    </header>

    <NoticeBar :notice="notice" :reload-label="t.courses.reloadLatest" @reload="reloadLatest" />

    <div v-if="course?.onAdminHold" class="alert warning" role="note">
      <p>{{ t.courses.holdBanner }}</p>
      <p v-if="course.adminHoldNote">{{ t.courses.holdNote }} {{ course.adminHoldNote }}</p>
    </div>
    <p v-if="archived" class="alert info" role="note">{{ t.courses.archivedNote }}</p>

    <section v-if="conflict" class="mine" aria-labelledby="mine-title">
      <h2 id="mine-title">{{ t.courses.mineTitle }}</h2>
      <div class="surface">
        <p>{{ t.courses.mineText }}</p>
        <ul>
          <li v-for="m in mineList" :key="m.key">
            <strong>{{ m.label }}</strong><template v-if="m.value">: {{ m.value }}</template>
          </li>
        </ul>
        <div class="btn-row">
          <button type="button" class="btn secondary" @click="restoreMine">{{ t.courses.mineRestore }}</button>
          <button type="button" class="btn quiet" @click="conflict = null">{{ t.courses.mineDrop }}</button>
        </div>
      </div>
    </section>

    <TabNav :items="tabItems" :label="t.courses.tabsLabel" />

    <RouterView />

    <div v-if="dirty && !readOnly" class="save-bar" role="region" :aria-label="t.courses.unsaved">
      <p>{{ t.courses.unsaved }}</p>
      <div class="btn-row">
        <button type="button" class="btn quiet" :disabled="busy !== null" @click="discard">{{ t.courses.discard }}</button>
        <button type="button" class="btn" :disabled="busy !== null" @click="save"><AppIcon name="check" />{{ busy === 'save' ? t.provider.saving : t.provider.save }}</button>
      </div>
    </div>

    <ConfirmDialog
      :open="confirm !== null"
      :title="confirmTitle"
      :text="confirm === 'archive' ? t.courses.archiveText : t.courses.deleteText"
      :confirm-label="confirm === 'archive' ? t.courses.archiveConfirm : t.dialog.delete"
      :undoable="false"
      :busy="confirmBusy"
      @confirm="confirmed"
      @cancel="confirm = null"
    />
    <UnsavedDialog :guard="unsaved" />
  </template>
</template>

<style scoped>
.more-list .btn.tone-danger { color: var(--error); }
.more-list .btn.tone-danger:hover:not(:disabled) { background: var(--error-soft); color: var(--error); }
.course-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--gap-block); }
.titles { flex: 1 1 var(--w-col); min-width: 0; }
/* Quiet Design 3.0: a work-sized title, small pill tabs (current one blue), a white card for the unsaved bar */
.titles h1 { margin: 0 0 var(--s1); overflow-wrap: anywhere; font-size: var(--d3-fs-h2); letter-spacing: normal; }
.status-line { margin: 0; color: var(--muted); display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s3); }
.discount { color: var(--ink); font-weight: var(--fw-label); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); }
.more { position: relative; }
.more-list {
  position: absolute;
  inset-inline-end: 0;
  z-index: 5;
  min-width: var(--w-dropdown);
  margin: var(--s1) 0 0;
  padding: var(--s1);
  list-style: none;
  background: var(--raised);
  border-radius: var(--card-radius);
  box-shadow: var(--shadow-pop);
}
.more-list .btn { width: 100%; justify-content: flex-start; }
/* Başvuruya kapat in the red of the menu count badge, with its dark text (owner 2026-12-24) */
.actions .btn.danger.strong { background: var(--d3-type-art); color: var(--d3-on-type); }
.actions .btn.danger.strong:hover:not(:disabled) { background: var(--d3-type-art); color: var(--d3-on-type); filter: brightness(1.08); }
.mine { margin-bottom: var(--gap-block); max-width: var(--w-form); }
.mine h2 { margin-bottom: var(--s2); }
.mine ul { margin: 0 0 var(--s3); padding-inline-start: var(--s5); }
.save-bar {
  position: sticky;
  bottom: 0;
  z-index: 4;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2) var(--s4);
  margin-top: var(--s4);
  padding: var(--s3) var(--s4);
  /* owner 2026-12-24: a yellowish bar, no stripe at the side; the soft yellow over --raised keeps it opaque while it sticks */
  background: linear-gradient(var(--warning-soft), var(--warning-soft)), var(--raised);
  border-radius: var(--card-radius);
}
.save-bar p { margin: 0; font-weight: var(--fw-label); }
</style>
