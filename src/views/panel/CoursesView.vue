<script setup lang="ts">
/**
 * Kurslar (docs/tabs/panel-courses.md section 1): counts per status, the list with status, applications and last update,
 * sort. Filter, sort and page live in the address (?status=&sort=&page=).
 * The list items carry the admin hold and the counts of new applications and pending joins; the tab numbers come from
 * one counts request (API doc 16).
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
    const res = await courseApi.counts(id)
    counts.value = { PUBLISHED: res.byStatus.PUBLISHED, DRAFT: res.byStatus.DRAFT, ARCHIVED: res.byStatus.ARCHIVED }
    total.value = res.total
  } catch {
    counts.value = null // the list itself still works; the numbers are left out
    total.value = null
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

const total = ref<number | null>(null)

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

  <FilterBar v-if="!noCourses" :items="filters" :label="t.courses.filterLabel">
    <div class="sort">
      <label for="course-sort">{{ t.courses.sortLabel }}</label>
      <select id="course-sort" :value="sort" @change="onSort">
        <option v-for="s in SORTS" :key="s" :value="s">{{ t.courses.sorts[s] }}</option>
      </select>
    </div>
  </FilterBar>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="items.length === 0 && noCourses" :title="t.courses.emptyTitle" :text="t.courses.emptyText">
    <RouterLink v-if="canAdd" to="/panel/courses/new" class="btn">{{ t.courses.add }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="items.length === 0" :title="t.courses.emptyFilterTitle" :text="t.courses.emptyFilterText">
    <RouterLink :to="linkTo(null)" class="btn secondary">{{ t.courses.showAll }}</RouterLink>
  </EmptyState>
  <template v-else>
    <div class="table-frame">
      <table class="rows">
        <caption class="visually-hidden">{{ t.courses.listLabel }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.courses.cols.course }}</th>
            <th scope="col">{{ t.courses.cols.status }}</th>
            <th scope="col">{{ t.courses.cols.applications }}</th>
            <th scope="col" class="end">{{ t.courses.cols.updated }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in items" :key="c.id">
            <td class="name">
              <RouterLink :to="`/panel/courses/${encodeURIComponent(c.id)}`" class="link">{{ c.name }}</RouterLink>
              <span class="muted line">{{ kindLine(c) }}</span>
            </td>
            <td>
              <StatusText :kind="kind(c)" />
              <StatusText v-if="c.onAdminHold" kind="hold" class="hold" />
              <span v-if="c.hasActiveDiscount" class="discount">{{ t.courses.discounted }}</span>
              <span v-if="c.onAdminHold && c.adminHoldNote" class="muted line hold-note">{{ t.courses.holdNote }} {{ c.adminHoldNote }}</span>
            </td>
            <td>
              {{ apps(c) }}
              <RouterLink v-if="c.newApplicationCount > 0" :to="`/panel/courses/${encodeURIComponent(c.id)}/applications`" class="count">{{ t.courses.newApps(c.newApplicationCount) }}</RouterLink>
              <RouterLink v-if="c.pendingJoinCount > 0" :to="`/panel/courses/${encodeURIComponent(c.id)}/members`" class="count">{{ t.courses.pendingJoins(c.pendingJoinCount) }}</RouterLink>
            </td>
            <td class="end">{{ formatRelative(c.updatedAt) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.sort { display: flex; align-items: center; gap: var(--s2); margin-inline-start: auto; }
.sort label { color: var(--muted); font-size: var(--fs-small); font-weight: var(--fw-label); }
.sort select { width: auto; min-height: var(--chip-h); padding-block: var(--s1); }
.rows td { white-space: nowrap; vertical-align: middle; }
.name { white-space: normal; }
.link { font-size: var(--fs-item); font-weight: var(--fw-label); }
.line { display: block; }
.discount { margin-inline-start: var(--s2); font-weight: var(--fw-label); color: var(--success); font-size: var(--fs-small); }
.hold { margin-inline-start: var(--s2); }
.hold-note { white-space: normal; max-width: var(--w-field); }
.count { display: block; font-size: var(--fs-small); font-weight: var(--fw-label); }
.end { text-align: right; }
</style>
