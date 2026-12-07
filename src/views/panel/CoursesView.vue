<script setup lang="ts">
/**
 * Kurslar (docs/tabs/panel-courses.md section 1): counts per status, the list with status, applications and last update,
 * sort. Filter, sort and page live in the address (?status=&sort=&page=).
 * TODO (API): the list items (CourseSummaryResponse, doc 16) have no admin hold fields and no new-applications count,
 * so "Kursbul tarafından durduruldu" and "3 yeni" are only shown on the course page (hold) or not at all (new count).
 * TODO (API): there is no counts endpoint; the counts are the totalElements of one request per status.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import type { CourseStatus, CourseSort, CourseSummary } from '@/api/types'
import FilterBar from '@/components/panel/FilterBar.vue'
import type { FilterItem } from '@/components/panel/FilterBar.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { formatRelative } from '@/format'
import { errorMessage, lang, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { canManageCourses } from '@/panel/permissions'
import { useProviderId } from '@/panel/useProviderId'

const STATUSES: CourseStatus[] = ['PUBLISHED', 'DRAFT', 'ARCHIVED']
const SORTS: CourseSort[] = ['NEWEST', 'OLDEST', 'NAME_ASC', 'NAME_DESC']

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const page = usePage()
const { notice, show } = useNotice()
const flash = takeFlash()
if (flash) show('success', flashText(flash))

const canAdd = computed(() => canManageCourses(currentProvider.role.value))

const one = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : '')
const status = computed(() => STATUSES.find((s) => s === one(route.query.status)) ?? null)
const sort = computed<CourseSort>(() => SORTS.find((s) => s === one(route.query.sort)) ?? 'NEWEST')

const items = ref<CourseSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const counts = ref<Record<CourseStatus, number> | null>(null)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await courseApi.list(id, { status: status.value ?? undefined, sort: sort.value, page: page.value - 1 })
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

async function loadCounts(): Promise<void> {
  const id = pid.value
  if (!id) return
  try {
    const [p, d, a] = await Promise.all(STATUSES.map((s) => courseApi.list(id, { status: s, size: 1 })))
    counts.value = { PUBLISHED: p!.totalElements, DRAFT: d!.totalElements, ARCHIVED: a!.totalElements }
  } catch {
    counts.value = null // the list itself still works; the numbers are left out
  }
}

onMounted(() => {
  void load()
  void loadCounts()
})
watch(() => route.fullPath, load)
watch(pid, () => {
  void load()
  void loadCounts()
})

const total = computed(() => (counts.value ? counts.value.PUBLISHED + counts.value.DRAFT + counts.value.ARCHIVED : null))

function linkTo(s: CourseStatus | null) {
  const query: Record<string, string> = {}
  if (s) query.status = s
  if (sort.value !== 'NEWEST') query.sort = sort.value
  return { path: '/panel/courses', query }
}
const filters = computed<FilterItem[]>(() => [
  { to: linkTo(null), label: t.courses.filters.ALL!, count: total.value, current: status.value === null },
  ...STATUSES.map((s) => ({ to: linkTo(s), label: t.courses.filters[s]!, count: counts.value ? counts.value[s] : null, current: status.value === s })),
])

function onSort(e: Event): void {
  const value = (e.target as HTMLSelectElement).value
  const query = { ...route.query }
  delete query.page
  if (value === 'NEWEST') delete query.sort
  else query.sort = value
  void router.push({ path: route.path, query })
}

function kindLine(c: CourseSummary): string {
  const branch = c.branch ? (lang.value === 'en' ? c.branch.nameEn : c.branch.nameTr) : (c.customBranchName ?? '')
  const left = [t.courses.types[c.type], branch].filter(Boolean).join(' › ')
  return [left, t.courses.formats[c.lessonFormat]].filter(Boolean).join(' · ')
}
const kind = (c: CourseSummary) => (c.status === 'PUBLISHED' ? 'published' : c.status === 'ARCHIVED' ? 'archived' : 'draft')
const apps = (c: CourseSummary) => (c.status !== 'PUBLISHED' ? '–' : c.acceptingApplications ? t.courses.appsOpen : t.courses.appsClosed)
const noCourses = computed(() => total.value === 0 && status.value === null)
</script>

<template>
  <PageHeader :title="t.pages.panelCourses">
    <RouterLink v-if="canAdd" to="/panel/courses/new" class="btn">{{ t.courses.add }}</RouterLink>
  </PageHeader>

  <NoticeBar :notice="notice" />

  <div v-if="!noCourses" class="bar">
    <FilterBar :items="filters" :label="t.courses.filterLabel" />
    <div class="sort">
      <label for="course-sort">{{ t.courses.sortLabel }}</label>
      <select id="course-sort" :value="sort" @change="onSort">
        <option v-for="s in SORTS" :key="s" :value="s">{{ t.courses.sorts[s] }}</option>
      </select>
    </div>
  </div>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="items.length === 0 && noCourses" :title="t.courses.emptyTitle" :text="t.courses.emptyText">
    <RouterLink v-if="canAdd" to="/panel/courses/new" class="btn">{{ t.courses.add }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="items.length === 0" :title="t.courses.emptyFilterTitle" :text="t.courses.emptyFilterText">
    <RouterLink :to="linkTo(null)" class="btn secondary">{{ t.courses.showAll }}</RouterLink>
  </EmptyState>
  <template v-else>
    <table class="rows">
      <caption class="visually-hidden">{{ t.courses.listLabel }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ t.courses.cols.course }}</th>
          <th scope="col">{{ t.courses.cols.status }}</th>
          <th scope="col">{{ t.courses.cols.applications }}</th>
          <th scope="col">{{ t.courses.cols.updated }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in items" :key="c.id">
          <td class="name">
            <RouterLink :to="`/panel/courses/${encodeURIComponent(c.id)}`" class="link">{{ c.name }}</RouterLink>
            <span class="muted line">{{ kindLine(c) }}</span>
          </td>
          <td :data-label="t.courses.cols.status">
            <StatusText :kind="kind(c)" />
            <span v-if="c.hasActiveDiscount" class="discount">{{ t.courses.discounted }}</span>
          </td>
          <td :data-label="t.courses.cols.applications">{{ apps(c) }}</td>
          <td :data-label="t.courses.cols.updated">{{ formatRelative(c.updatedAt) }}</td>
        </tr>
      </tbody>
    </table>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); margin-bottom: var(--s3); }
.sort { display: flex; align-items: center; gap: var(--s2); }
.sort select { width: auto; }
.rows { width: 100%; border-collapse: collapse; }
.rows th { text-align: start; font-size: var(--fs-small); font-weight: 400; color: var(--muted); background: var(--sunk); padding: var(--s2) var(--s3); }
.rows td { padding: var(--s3); border-bottom: 1px solid var(--line); vertical-align: top; }
.name { min-width: 0; overflow-wrap: anywhere; }
.link { font-size: var(--fs-item); font-weight: 600; }
.line { display: block; }
.discount { margin-inline-start: var(--s2); font-weight: 600; }
@media (max-width: 699px) {
  .rows thead { display: none; }
  .rows, .rows tbody, .rows tr, .rows td { display: block; }
  .rows tr { border-bottom: 1px solid var(--line); padding: var(--s3) 0; }
  .rows td { border: 0; padding: var(--s1) 0; }
  .rows td[data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: var(--fs-small); }
}
</style>
