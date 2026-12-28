<script setup lang="ts">
/**
 * Kurslar (docs/tabs/panel-courses.md section 1): the list with status, applications and last update. The status select (words only) is at the
 * left, "Sırala" at the right, the name search under them; all live in the address (?status=&q=&sort=&page=), newest update first by default.
 * The list items carry the admin hold and the counts of new applications and pending joins; the tab numbers come from
 * one counts request (API doc 16).
 */
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import type { CourseSort, CourseStatus, CourseSummary } from '@/api/types'
import ListSearch from '@/components/panel/ListSearch.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import { planAccess } from '@/panel/planAccess'
import AppIcon from '@/components/ui/AppIcon.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SortSelect from '@/components/ui/SortSelect.vue'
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
/** "3/10 kurs": published courses against the plan limit (Başlangıç), left out when the plan has none. */
const courseLimit = computed(() => planAccess.limit('MAX_COURSES'))

const one = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : '')
const status = computed(() => STATUSES.find((s) => s === one(route.query.status)) ?? null)
const sort = computed<CourseSort>(() => SORTS.find((s) => s === one(route.query.sort)) ?? 'NEWEST')
const q = computed(() => one(route.query.q).trim().slice(0, 100))
/** Phone: Durum and Sırala sit behind the funnel; it is filled while one differs from the default view */
const foldOpen = ref(false)
const foldFilled = computed(() => status.value !== null || sort.value !== 'NEWEST')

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
    const res = await courseApi.list(id, { status: status.value ?? undefined, q: q.value || undefined, sort: sort.value, page: page.value - 1 })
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

/** The address with one part changed and the rest kept; the page starts again, defaults are left out. */
function go(next: { status?: CourseStatus | null; q?: string; sort?: CourseSort }): void {
  const v = { status: status.value, q: q.value, sort: sort.value, ...next }
  const query: Record<string, string> = {}
  if (v.status) query.status = v.status
  if (v.q) query.q = v.q
  if (v.sort !== 'NEWEST') query.sort = v.sort
  void router.push({ path: '/panel/courses', query })
}
const statusOptions = computed(() => [
  { value: '', label: t.filterUi.all(t.students.list.statusLabel) },
  ...STATUSES.map((s) => ({ value: s, label: t.courses.filters[s]! })),
])
const sortOptions = computed(() => SORTS.map((s) => ({ value: s, label: t.courses.sorts[s]! })))

function kindLine(c: CourseSummary): string {
  const branch = c.branch ? (lang.value === 'en' ? c.branch.nameEn : c.branch.nameTr) : (c.customBranchName ?? '')
  const left = [t.courses.types[c.type], branch].filter(Boolean).join(' › ')
  return [left, t.courses.formats[c.lessonFormat]].filter(Boolean).join(' · ')
}
const kind = (c: CourseSummary) => (c.status === 'PUBLISHED' ? 'published' : c.status === 'ARCHIVED' ? 'archived' : 'draft')
const apps = (c: CourseSummary) => (c.status !== 'PUBLISHED' ? '–' : c.acceptingApplications ? t.courses.appsOpen : t.courses.appsClosed)
const noCourses = computed(() => state.value === 'ready' && total.value === 0 && status.value === null && !q.value)
</script>

<template>
  <PageHeader :title="t.pages.panelCourses">
    <span v-if="courseLimit !== null && counts" class="plan-count" data-test="plan-count">{{ t.planCount.courses(counts.PUBLISHED, courseLimit) }}</span>
    <RouterLink v-if="canAdd" to="/panel/courses/new" class="btn"><AppIcon name="plus" />{{ t.courses.add }}</RouterLink>
  </PageHeader>

  <NoticeBar :notice="notice" />

  <div v-if="!noCourses" class="list-tools">
    <FilterFold id="course-fold" class="list-filters" :open="foldOpen">
      <div class="field">
        <label class="visually-hidden" for="course-status">{{ t.courses.filterLabel }}</label>
        <select id="course-status" :value="status ?? ''" data-test="status-filter" @change="go({ status: STATUSES.find((s) => s === ($event.target as HTMLSelectElement).value) ?? null })">
          <option v-for="o in statusOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>
      <ActiveChips clear-only :chips="status || q ? [{ key: 'any', label: '' }] : []" @clear="go({ status: null, q: '' })" />
      <SortSelect id="course-sort" :label="t.courses.sortLabel" :value="sort" :options="sortOptions" data-test="sort" @change="(v) => go({ sort: v as CourseSort })" />
    </FilterFold>
    <ListSearch id="course-q" :value="q" :label="t.courses.searchLabel" :placeholder="t.courses.searchPlaceholder" :button="t.courses.search" @search="(v) => go({ q: v })">
      <FilterToggle :filled="foldFilled" :expanded="foldOpen" controls="course-fold" @click="foldOpen = !foldOpen" />
    </ListSearch>
  </div>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="items.length === 0 && noCourses" :title="t.courses.emptyTitle" :text="t.courses.emptyText">
    <RouterLink v-if="canAdd" to="/panel/courses/new" class="btn"><AppIcon name="plus" />{{ t.courses.add }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="items.length === 0" :title="q ? t.courses.emptySearchTitle : t.courses.emptyFilterTitle" :text="q ? t.courses.emptySearchText : t.courses.emptyFilterText">
    <button type="button" class="btn secondary" data-test="show-all" @click="go({ status: null, q: '' })">{{ t.courses.showAll }}</button>
  </EmptyState>
  <template v-else>
    <div class="table-frame">
      <table v-stack class="rows">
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
              <div :class="['name-cell', `type-${c.type}`]">
                <span class="name-text">
                  <RouterLink :to="`/panel/courses/${encodeURIComponent(c.id)}`" class="link">{{ c.name }}</RouterLink>
                  <span class="muted line">{{ kindLine(c) }}</span>
                </span>
              </div>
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
.plan-count { display: inline-flex; align-items: center; min-height: var(--s5); padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--surface); color: var(--muted); font-size: var(--fs-small); font-weight: var(--fw-strong); font-variant-numeric: tabular-nums; }
/* Quiet Design 3.0: compact rows on a white card, a small dot in the course type's colour before the name (the type is also written in the line under it) */
.table-frame { background: var(--surface); border-radius: var(--d3-radius-card); padding: var(--s2) var(--s3); }
.rows td { white-space: nowrap; vertical-align: middle; }
.name { white-space: normal; }
.name-cell { display: flex; align-items: flex-start; gap: var(--s3); }
.name-text { min-width: 0; }
.type-SPORTS { --accent: var(--d3-type-sports); }
.type-ART { --accent: var(--d3-type-art); }
.type-MUSIC { --accent: var(--d3-type-music); }
.type-CRAFTS_HOBBIES { --accent: var(--d3-type-crafts); }
.type-EDUCATION { --accent: var(--d3-type-education); }
.link { font-size: var(--fs-item); font-weight: var(--fw-label); }
.line { display: block; }
.discount { margin-inline-start: var(--s2); font-weight: var(--fw-label); color: var(--d3-link); font-size: var(--fs-small); }
.hold { margin-inline-start: var(--s2); }
.hold-note { white-space: normal; max-width: var(--w-field); }
.count { display: block; font-size: var(--fs-small); font-weight: var(--fw-label); }
.end { text-align: right; }
</style>
