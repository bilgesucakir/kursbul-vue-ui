<script setup lang="ts">
/**
 * The list of applications a kurum received (docs/tabs/panel-applications.md section 1), for all courses or for one (`courseId`).
 * Course, status and sort are in the address (?course=&status=&sort=&page=), so back and shared links work. The default view is
 * "Yeni" (nobody of the kurum has opened it), oldest first, so nobody waits longest. Rows show a name, so the address never does.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { providerApplicationApi } from '@/api/applications'
import { courseApi } from '@/api/courses'
import type { ApplicationSort, CourseSummary, ProviderApplicationSummary } from '@/api/types'
import ApplicationsExport from '@/components/panel/ApplicationsExport.vue'
import ProviderMessageDialog from '@/components/entry/ProviderMessageDialog.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import { fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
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
import { formatDate, formatRelative } from '@/format'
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
/** Phone: Durum, Sırala and Kurs sit behind the funnel; it is filled while any differs from the default view */
const foldOpen = ref(false)
const foldFilled = computed(() => filters.value.status !== DEFAULT_PROVIDER_STATUS || filters.value.sort !== defaultSort(filters.value.status) || !!filters.value.course)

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
/** The course as a group and a chip (patterns "Filter group", "Active filter"); Durum and Sırala stay plain selects, they are a view and an order, not a narrowing. */
const courseFields = computed<FilterField[]>(() => [
  {
    key: 'course', id: filterId('course'), name: t.panelApps.course, value: filters.value.course, test: 'course-filter',
    options: courses.value.map((c) => ({ value: c.id, label: c.name })), set: (v) => go({ ...filters.value, course: v }),
  },
])
const chips = computed(() => fieldChips(courseFields.value))
/** A new status starts with that status's own sort (Yeni: oldest first, the rest: newest first). */
function onStatus(e: Event): void {
  const status = (PROVIDER_STATUS_FILTERS.find((s) => s === (e.target as HTMLSelectElement).value) ?? DEFAULT_PROVIDER_STATUS) as ProviderStatusFilter
  go({ ...filters.value, status, sort: defaultSort(status) })
}
function onSort(e: Event): void {
  const sort = (APPLICATION_SORTS.find((s) => s === (e.target as HTMLSelectElement).value) ?? defaultSort(filters.value.status)) as ApplicationSort
  go({ ...filters.value, sort })
}
const statusOptionLabel = (s: ProviderStatusFilter): string => (s === 'NEW' ? t.panelApps.statusNew : s === 'ALL' ? t.panelApps.statusAll : statusLabel(s))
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
    <button type="button" class="btn excel" :aria-expanded="exportOpen" aria-controls="apps-export" data-test="export-toggle" @click="exportOpen = !exportOpen">
      <AppIcon name="download" />{{ t.panelApps.export.open }}
    </button>
    <FilterToggle :filled="foldFilled" :expanded="foldOpen" controls="app-fold" @click="foldOpen = !foldOpen" />
  </PageHeader>
  <div v-else class="fold-bar">
    <button type="button" class="btn excel" :aria-expanded="exportOpen" aria-controls="apps-export" data-test="export-toggle" @click="exportOpen = !exportOpen">
      <AppIcon name="download" />{{ t.panelApps.export.open }}
    </button>
    <FilterToggle :filled="foldFilled" :expanded="foldOpen" controls="app-fold" @click="foldOpen = !foldOpen" />
  </div>
  <NoticeBar :notice="notice" />
  <div id="apps-export">
    <ApplicationsExport v-if="exportOpen" :provider-id="providerId" :course-id="courseId" :courses="exportCourses" :chosen="filters.course" @notice="onExportNotice" />
  </div>
  <FilterFold id="app-fold" class="filters field-row" :open="foldOpen">
    <div class="f">
      <label class="visually-hidden" :for="filterId('status')">{{ t.panelApps.status }}</label>
      <select :id="filterId('status')" :value="filters.status" data-test="status-filter" @change="onStatus">
        <option v-for="s in PROVIDER_STATUS_FILTERS" :key="s" :value="s">{{ statusOptionLabel(s) }}</option>
      </select>
    </div>
    <div class="f">
      <label class="visually-hidden" :for="filterId('sort')">{{ t.panelApps.sort }}</label>
      <select :id="filterId('sort')" :value="filters.sort" data-test="sort" @change="onSort">
        <option v-for="s in APPLICATION_SORTS" :key="s" :value="s">{{ t.panelApps.sorts[s] }}</option>
      </select>
    </div>
    <FilterFields v-if="!oneCourse" plain :fields="courseFields" :all-label="t.panelApps.allCourses" />
  </FilterFold>
  <ActiveChips :chips="chips" @remove="() => go({ ...filters, course: '' })" @clear="() => go({ ...filters, course: '' })" />

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && filters.status === 'NEW' && !filters.course" :title="t.panelApps.emptyFilterTitle" data-test="empty-new" />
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
          <tr v-for="a in items" :key="a.id" :class="{ unseen: a.unseen }" data-test="row">
            <td class="name">
              <span v-if="a.unseen" class="visually-hidden">{{ t.panelApps.unseen }}</span><RouterLink :to="`/panel/applications/${encodeURIComponent(a.id)}`" class="link" data-test="row-link">{{ fullName({ firstName: a.applicantFirstName, lastName: a.applicantLastName }) }}</RouterLink>
            </td>
            <td class="age">{{ ageText(a) }}</td>
            <td v-if="!oneCourse" class="course"> {{ a.courseName }}</td>
            <td><div class="status">
              <StatusText :kind="statusKind(a.status)" data-test="row-status" />
            </div></td>
            <td><time :datetime="a.submittedAt" :title="formatDate(a.submittedAt)">{{ formatRelative(a.submittedAt) }}</time></td>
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
.filters { margin-bottom: var(--s4); }
/* Wide screens: Durum, Sırala and Kurs on ONE line, each label to the left of its select (owner, 2026-12-20); phones keep them stacked in the folded grid */
.filters { flex-wrap: nowrap; align-items: center; }
.filters > :deep(.filter-fields) { flex: 1 1 0; min-width: 0; }
.f { display: flex; align-items: center; gap: var(--s2); flex: 0 1 auto; min-width: 0; }
.f label { margin: 0; white-space: nowrap; }
.fold-bar { display: flex; justify-content: flex-end; gap: var(--s2); margin-bottom: var(--s3); }
@media (max-width: 599px) {
  .f select { width: 100%; }
  .f { display: block; }
  .f label { margin-bottom: var(--s1); }
}
.f label { font-weight: var(--fw-label); }
.f select { width: var(--w-field-short); max-width: 100%; }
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
/* Not opened by anyone in the kurum yet (owner 2026-12-24): the Mesajlar unread dot before the name and a light row tint, no "Yeni" chip. */
.rows tr.unseen td { background: var(--primary-soft); }
</style>
