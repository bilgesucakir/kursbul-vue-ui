<script setup lang="ts">
/**
 * The list of applications a kurum received (docs/tabs/panel-applications.md section 1), for all courses or for one (`courseId`).
 * Course, status, name search and sort are in the address (?course=&status=&q=&sort=&page=), so back and shared links work. The default view is
 * "Yeni" (nobody of the kurum has opened it), oldest first, so nobody waits longest.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { providerApplicationApi } from '@/api/applications'
import { courseApi } from '@/api/courses'
import type { ApplicationSort, ApplicationStatus, CourseSummary, ProviderApplicationSummary } from '@/api/types'
import ApplicationsExport from '@/components/panel/ApplicationsExport.vue'
import ProviderMessageDialog from '@/components/entry/ProviderMessageDialog.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import ListTools from '@/components/ui/ListTools.vue'
import type { FilterField } from '@/components/ui/filterFields'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SortSelect from '@/components/ui/SortSelect.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { fullName, statusLabel } from '@/applications/display'
import {
  APPLICATION_SORTS,
  defaultSort,
  DEFAULT_PROVIDER_STATUS,
  isNarrowed,
  parseProviderFilters,
  PROVIDER_STATUS_FILTERS,
  providerFilterQuery,
  statusKind,
  toProviderListParams,
} from '@/applications/status'
import type { ProviderFilters, ProviderStatusFilter } from '@/applications/status'
import { useNotice } from '@/composables/useNotice'
import { formatDate } from '@/format'
import { errorMessage, t } from '@/i18n'

/** `title`: the page title; with it the list draws its own PageHeader, so the phone filter button sits on the title row */
const props = defineProps<{ providerId: string; courseId?: string; title?: string }>()
const route = useRoute()
const router = useRouter()

const oneCourse = computed(() => !!props.courseId)
const filters = computed<ProviderFilters>(() => {
  const f = parseProviderFilters(route.query)
  return oneCourse.value ? { ...f, course: '' } : f
})
const narrowed = computed(() => isNarrowed(filters.value))

const items = ref<ProviderApplicationSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const courses = ref<CourseSummary[]>([])
let token = 0

async function load(): Promise<void> {
  const mine = ++token
  state.value = 'loading'
  try {
    const params = toProviderListParams(filters.value, !oneCourse.value)
    const res = props.courseId
      ? await providerApplicationApi.listForCourse(props.providerId, props.courseId, params)
      : await providerApplicationApi.list(props.providerId, params)
    if (mine !== token) return
    items.value = res.items
    totalPages.value = res.totalPages
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}

/** The course filter is an extra: a failure leaves it with the ids it already has. */
async function loadCourses(): Promise<void> {
  if (oneCourse.value) return
  try {
    courses.value = (await courseApi.list(props.providerId, { size: 100, sort: 'NAME_ASC' })).items
  } catch {
    courses.value = []
  }
}

onMounted(() => void loadCourses())
watch(() => [route.fullPath, props.providerId, props.courseId], () => void load(), { immediate: true })

function go(next: ProviderFilters): void {
  void router.push({ path: route.path, query: providerFilterQuery({ ...next, page: 1 }) })
}
/** Durum, then Kurs (not on the page of one course). A new status starts with that status's own sort (Yeni: oldest first, the rest: newest first). */
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'status', id: filterId('status'), name: t.panelApps.status, value: filters.value.status === DEFAULT_PROVIDER_STATUS ? '' : filters.value.status, test: 'status-filter',
    allLabel: t.panelApps.statusAll, options: PROVIDER_STATUS_FILTERS.filter((s) => s !== DEFAULT_PROVIDER_STATUS).map((s) => ({ value: s, label: s === 'NEW' ? t.panelApps.statusNew : statusLabel(s as ApplicationStatus) })),
    set: (v) => {
      const status: ProviderStatusFilter = PROVIDER_STATUS_FILTERS.find((s) => s === v) ?? DEFAULT_PROVIDER_STATUS
      go({ ...filters.value, status, sort: defaultSort(status) })
    },
  },
  ...(oneCourse.value ? [] : [{
    key: 'course', id: filterId('course'), name: t.panelApps.course, value: filters.value.course, test: 'course-filter', allLabel: t.panelApps.allCourses,
    options: courses.value.map((c) => ({ value: c.id, label: c.name })), set: (v: string) => go({ ...filters.value, course: v }),
  }]),
])
const clear = (): void => go({ ...filters.value, course: '', q: '', status: DEFAULT_PROVIDER_STATUS, sort: defaultSort(DEFAULT_PROVIDER_STATUS) })
const sortOptions = computed(() => APPLICATION_SORTS.map((s) => ({ value: s, label: t.panelApps.sorts[s]! })))
const setSort = (v: string): void => go({ ...filters.value, sort: v as ApplicationSort })
const ageText = (a: ProviderApplicationSummary): string => (a.courseType === 'EDUCATION' && a.applicantGrade !== null ? t.panelApps.gradeValue(a.applicantGrade) : t.panelApps.ageValue(a.applicantAge))
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
/** "Mesaj gönder" per row, only while the application is open (same statuses as the application page). */
const MESSAGE_STATUSES = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED']
const messaging = ref<string | null>(null)
/** Excel: the form opens under the title row; the result is said in the page message */
const exportOpen = ref(false)
const exportCourses = computed(() => courses.value.filter((c) => c.status !== 'DRAFT'))
const { notice, show, focusTitle } = useNotice()
function onExportNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
  void focusTitle()
}
const filterId = (n: string): string => `app-filter-${n}`
</script>

<template>
  <PageHeader v-if="title" :title="title">
    <button type="button" class="btn excel" :disabled="empty && !narrowed" :aria-expanded="exportOpen" aria-controls="apps-export" data-test="export-toggle" @click="exportOpen = !exportOpen">
      <AppIcon name="download" />{{ t.panelApps.export.open }}
    </button>
  </PageHeader>
  <div v-else class="fold-bar">
    <button type="button" class="btn excel" :disabled="empty && !narrowed" :aria-expanded="exportOpen" aria-controls="apps-export" data-test="export-toggle" @click="exportOpen = !exportOpen">
      <AppIcon name="download" />{{ t.panelApps.export.open }}
    </button>
  </div>
  <NoticeBar :notice="notice" />
  <div id="apps-export">
    <ApplicationsExport v-if="exportOpen && (!empty || narrowed)" :provider-id="providerId" :course-id="courseId" :courses="exportCourses" :chosen="filters.course" @notice="onExportNotice" />
  </div>
  <!-- nothing in the list, nothing to filter (owner 2026-12-27) -->
  <ListTools
    v-if="!empty || narrowed"
    id="app"
    :fields="filterFields"
    :search="{ value: filters.q, label: t.panelApps.searchLabel, placeholder: t.panelApps.searchPlaceholder, button: t.panelApps.search }"
    @search="(q) => go({ ...filters, q })"
    @clear="clear"
  >
    <template #sort><SortSelect :id="filterId('sort')" :label="t.panelApps.sort" :value="filters.sort" :options="sortOptions" data-test="sort" @change="setSort" /></template>
  </ListTools>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && filters.status === 'NEW' && !filters.course && !filters.q" :title="t.panelApps.emptyFilterTitle" data-test="empty-new" />
  <EmptyState v-else-if="empty && !narrowed" :title="t.panelApps.emptyTitle" :text="t.panelApps.emptyText" data-test="empty" />
  <EmptyState v-else-if="empty" :title="t.panelApps.emptyFilterTitle" data-test="empty-filter" />
  <template v-else>
    <div class="table-frame">
      <table v-stack class="rows">
        <caption class="visually-hidden">{{ t.panelApps.listLabel }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.panelApps.cols.applicant }}</th>
            <th scope="col">{{ t.panelApps.cols.age }}</th>
            <th v-if="!oneCourse" scope="col">{{ t.panelApps.cols.course }}</th>
            <th scope="col">{{ t.panelApps.cols.status }}</th>
            <th scope="col">{{ t.panelApps.cols.date }}</th>
            <th scope="col" class="act"><span class="visually-hidden">{{ t.panelApps.cols.actions }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in items" :key="a.id" data-test="row">
            <td class="name">
              <template v-if="a.unseen"><span class="new-dot" aria-hidden="true" data-test="unseen-dot" /><span class="visually-hidden">{{ t.panelApps.unseen }}</span></template><RouterLink :to="`/panel/applications/${encodeURIComponent(a.id)}`" class="link" data-test="row-link">{{ fullName({ firstName: a.applicantFirstName, lastName: a.applicantLastName }) }}</RouterLink>
            </td>
            <td class="age">{{ ageText(a) }}</td>
            <td v-if="!oneCourse" class="course"> {{ a.courseName }}</td>
            <td><div class="status">
              <StatusText :kind="statusKind(a.status)" data-test="row-status" />
            </div></td>
            <td><time :datetime="a.submittedAt" >{{ formatDate(a.submittedAt) }}</time></td>
            <td class="act">
              <button v-if="MESSAGE_STATUSES.includes(a.status)" type="button" class="btn quiet msg" data-test="row-message" @click="messaging = a.id"><AppIcon name="send" /><span class="msg-label">{{ t.chatEntry.message }}</span></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :total-pages="totalPages" />
    <ProviderMessageDialog v-if="messaging" :open="true" :provider-id="providerId" :application-id="messaging" @close="messaging = null" />
  </template>
</template>

<style scoped>
.fold-bar { display: flex; justify-content: flex-end; gap: var(--s2); margin-bottom: var(--s3); }
.rows td { white-space: nowrap; }
/* The table fits the panel without a side scroll (owner 2026-12-23): the name and the course may take two lines, the rest stays on one. */
.rows td.name, .rows td.course, .rows td.age { white-space: normal; }
.rows td.course { min-width: var(--w-day); }
/* Narrower than the wide layout: the message button keeps its icon and its name for screen readers, so the card still fits. */
@media (max-width: 959px) {
  .msg-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}
.link { font-weight: var(--fw-label); }
.course { color: var(--muted); }
.act { text-align: right; }
.status { display: flex; flex-wrap: nowrap; gap: var(--s2); }
/* Not opened by anyone in the kurum yet: only a dot before the name, no row tint (owner 2026-12-27). It stands in the cell's padding, so the names stay in line. */
.rows td.name { position: relative; }
.new-dot { position: absolute; inset-block-start: calc(50% - var(--size-dot) / 2); inset-inline-start: 0; width: var(--size-dot); height: var(--size-dot); border-radius: 50%; background: var(--error); }
@media (max-width: 599px) {
  .new-dot { position: static; display: inline-block; margin-inline-end: var(--s2); vertical-align: middle; }
}
</style>
