<script setup lang="ts">
/**
 * Aidat (menu page, `/panel/dues`, docs/tabs/panel-dues.md, API doc 33 sections 8 and 9): the totals of the records (a plain table of
 * period, number of records and total, with a course filter; the range lives in the address, default this year), the kurum's paid
 * courses with a link to each course's Aidat tab, and Excel'e aktar for all courses. Only reads here, so no plan gate: the
 * totals and the Excel file stay open on every plan. Kursbul only records; nothing is charged.
 * Also: the totals split per course, and "Ödeme durumu" (API doc 33 section 8a): one row per student and course with the day the
 * latest recorded period runs to and whether this period has no record yet ("Gecikti"), with a filter for the ones without a
 * record (chips Hepsi / Zamanında ödenenler / Gecikenler: ?overdue=1 or ?paid=1) and one for a course (?statusCourse=, paged with ?page=).
 * "Zamanında ödenenler" is "not overdue": the API can only filter the overdue ones, so the page it sends is filtered here.
 */
import { LIST_SIZE } from '@/pageSize'
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { duesApi } from '@/api/dues'
import type { CourseSummary, DuesStatusRow, DuesTotals } from '@/api/types'
import ExportForm from '@/components/panel/ExportForm.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import FormField from '@/components/ui/FormField.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { formatDay, formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { inclusiveDays, turkishNow } from '@/panel/attendanceTime'
import { totalsErrorMessage } from '@/panel/duesErrors'
import { periodWords } from '@/panel/duesPeriod'
import { useProviderId } from '@/panel/useProviderId'

const DAY = /^\d{4}-\d{2}-\d{2}$/

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const page = usePage()
const { notice, show, focusTitle } = useNotice()
const today = turkishNow().date
const yearStart = `${today.slice(0, 4)}-01-01`

const one = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}
const day = (v: unknown): string => (DAY.test(one(v)) ? one(v) : '')
const from = computed(() => day(route.query.from) || yearStart)
const to = computed(() => day(route.query.to) || today)
const courseId = computed(() => one(route.query.courseId))
const overdueOnly = computed(() => one(route.query.overdue) === '1')
const paidOnly = computed(() => !overdueOnly.value && one(route.query.paid) === '1')
const statusCourse = computed(() => one(route.query.statusCourse))

// ---- the paid courses ----

const courses = ref<CourseSummary[]>([])
const coursesState = ref<'loading' | 'ready' | 'error'>('loading')
const coursesError = ref<string | null>(null)

async function loadCourses(): Promise<void> {
  const id = pid.value
  if (!id) return
  coursesState.value = 'loading'
  try {
    courses.value = (await courseApi.list(id, { size: 100, sort: 'NAME_ASC' })).items.filter((c) => !c.free && c.billingPeriod !== null)
    coursesState.value = 'ready'
  } catch (e) {
    coursesError.value = errorMessage(e)
    coursesState.value = 'error'
  }
}

// ---- the totals ----

const totals = ref<DuesTotals | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await duesApi.totals(id, { from: from.value, to: to.value, courseId: courseId.value || undefined })
    if (mine !== token) return
    totals.value = res
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = totalsErrorMessage(e)
    state.value = 'error'
  }
}
// ---- Ödeme durumu: who has paid up to which day, and who has no record for this period ----

const statusRows = ref<DuesStatusRow[]>([])
const statusPages = ref(0)
const statusState = ref<'loading' | 'ready' | 'error'>('loading')
const statusError = ref<string | null>(null)
let statusToken = 0

async function loadStatus(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++statusToken
  statusState.value = 'loading'
  try {
    const res = await duesApi.status(id, { courseId: statusCourse.value || undefined, overdueOnly: overdueOnly.value, page: page.value - 1, size: LIST_SIZE })
    if (mine !== statusToken) return
    statusRows.value = paidOnly.value ? res.items.filter((r) => r.overdue !== true) : res.items
    statusPages.value = res.totalPages
    statusState.value = 'ready'
  } catch (e) {
    if (mine !== statusToken) return
    statusError.value = errorMessage(e)
    statusState.value = 'error'
  }
}

/** The address of this page with the totals' query kept and the status filters changed (the page number starts again). */
function statusLink(next: { filter?: 'all' | 'paid' | 'overdue'; course?: string }) {
  const query: Record<string, string> = {}
  if (one(route.query.from)) query.from = one(route.query.from)
  if (one(route.query.to)) query.to = one(route.query.to)
  if (courseId.value) query.courseId = courseId.value
  const filter = next.filter ?? (overdueOnly.value ? 'overdue' : paidOnly.value ? 'paid' : 'all')
  const course = next.course ?? statusCourse.value
  if (filter === 'overdue') query.overdue = '1'
  if (filter === 'paid') query.paid = '1'
  if (course) query.statusCourse = course
  return { path: '/panel/dues', query }
}
const statusFilter = computed<'all' | 'paid' | 'overdue'>(() => (overdueOnly.value ? 'overdue' : paidOnly.value ? 'paid' : 'all'))
/** The filters as groups + chips (patterns "Filter group", "Active filter"): the totals' course, the status list's state and course. */
const courseOptions = computed(() => courses.value.map((c) => ({ value: c.id, label: c.name })))
const totalsFields = computed<FilterField[]>(() => [
  {
    key: 'courseId', id: 'dues-course', name: t.dues.page.course, value: draft.value.courseId, test: 'course', options: courseOptions.value,
    set: (v) => {
      draft.value.courseId = v
      apply()
    },
  },
])
const totalsChips = computed(() => fieldChips(totalsFields.value))
function clearTotalsCourse(): void {
  totalsFields.value[0].set('')
}
const statusFields = computed<FilterField[]>(() => [
  {
    key: 'filter', id: 'dues-status-filter', allLabel: t.dues.page.status.filterAll, name: t.dues.page.status.filterLabel, value: statusFilter.value === 'all' ? '' : statusFilter.value, test: 'status-filter',
    options: [
      { value: 'paid', label: t.dues.page.status.filterPaid },
      { value: 'overdue', label: t.dues.page.status.filterOverdue },
    ],
    set: (v) => void router.push(statusLink({ filter: (v || 'all') as 'all' | 'paid' | 'overdue' })),
  },
  {
    key: 'statusCourse', id: 'dues-status-course', name: t.dues.page.course, value: statusCourse.value, test: 'status-course', options: courseOptions.value,
    set: (v) => void router.push(statusLink({ course: v })),
  },
])
const statusChips = computed(() => fieldChips(statusFields.value))
/** Phone: the dropdown filters sit behind a funnel; it is filled while one is set */
const totalsFoldOpen = ref(false)
const statusFoldOpen = ref(false)
function removeStatusChip(key: string): void {
  statusFields.value.find((f) => f.key === key)?.set('')
}
function clearStatusFilters(): void {
  void router.push(statusLink({ filter: 'all', course: '' }))
}
const paidUntilText = (r: DuesStatusRow) => (r.paidUntil ? formatDay(r.paidUntil) : t.dues.page.status.none)

onMounted(() => {
  void loadCourses()
  void load()
  void loadStatus()
})
watch(pid, () => {
  void loadCourses()
  void load()
  void loadStatus()
})
// The totals depend on the range and the totals' course only; the status list on its own filters and the page.
watch([from, to, courseId], () => void load())
watch([statusCourse, overdueOnly, paidOnly, page], () => void loadStatus())

// ---- the form: range and course, kept in the address ----

const draft = ref({ range: { from: from.value, to: to.value }, courseId: courseId.value })
const rangeError = ref('')
watch([from, to, courseId], ([f, tt, c]) => {
  draft.value = { range: { from: f, to: tt }, courseId: c }
  rangeError.value = ''
})

function apply(): void {
  const d = { from: draft.value.range.from, to: draft.value.range.to, courseId: draft.value.courseId }
  if (!d.from || !d.to) {
    rangeError.value = t.dues.page.rangeRequired
    return
  }
  const n = inclusiveDays(d.from, d.to)
  if (n === null || n < 1) {
    rangeError.value = t.dues.page.rangeOrder
    return
  }
  rangeError.value = ''
  const query: Record<string, string> = { from: d.from, to: d.to }
  if (d.courseId) query.courseId = d.courseId
  if (overdueOnly.value) query.overdue = '1'
  if (paidOnly.value) query.paid = '1'
  if (statusCourse.value) query.statusCourse = statusCourse.value
  void router.push({ path: '/panel/dues', query })
}

const rows = computed(() => totals.value?.rows ?? [])
const billingText = (c: CourseSummary) => (c.billingPeriod ? t.courses.billings[c.billingPeriod] : '')
const priceText = (c: CourseSummary) => (c.priceAmount !== null ? formatLira(c.priceAmount) : '')

// ---- Excel (all courses) ----

const exportOpen = ref(false)
const texts = computed(() => ({ ...t.dues.export, intro: t.dues.export.introAll }))
const runExport = (f: string, tt: string | undefined) => duesApi.exportAll(pid.value!, { from: f, to: tt })
function onExportNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
  void focusTitle()
}
</script>

<template>
  <div class="dues-page">
    <PageHeader :title="t.dues.page.title">
      <button type="button" class="btn excel" :aria-expanded="exportOpen" aria-controls="dues-all-export" data-test="export-toggle" @click="exportOpen = !exportOpen">
        <AppIcon name="download" />{{ t.dues.export.open }}
      </button>
      <FilterToggle :filled="totalsChips.length > 0" :expanded="totalsFoldOpen" controls="dues-totals-fold" @click="totalsFoldOpen = !totalsFoldOpen" />
    </PageHeader>

    <NoticeBar :notice="notice" />
    <div id="dues-all-export">
      <ExportForm v-if="exportOpen && pid" :texts="texts" :run="runExport" @notice="onExportNotice" />
    </div>

    <form class="dues-range field-row apply-row" role="search" novalidate data-test="totals-form" @submit.prevent="apply">
      <FormField width="range" :label="t.dues.page.range" :error="rangeError" v-slot="f">
        <DateRangeField v-model="draft.range" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" data-test="range" />
      </FormField>
      <FilterFold id="dues-totals-fold" class="fold-line" :open="totalsFoldOpen">
        <FilterFields plain :fields="totalsFields" :all-label="t.dues.page.allCourses" />
      </FilterFold>
      <div class="range-actions"><button type="submit" class="btn" data-test="apply"><AppIcon name="filter" />{{ t.dues.page.filter }}</button></div>
    </form>
    <ActiveChips :chips="totalsChips" @remove="clearTotalsCourse" @clear="clearTotalsCourse" />

    <section aria-labelledby="dues-totals" class="block sec-totals">
      <h2 id="dues-totals">{{ t.dues.page.totalsTitle }}</h2>
      <SkeletonRows v-if="state === 'loading'" :rows="3" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <div v-else class="surface totals">
        <p v-if="rows.length === 0" class="muted" data-test="totals-empty">{{ t.dues.page.totalsEmpty }}</p>
        <template v-else>
          <dl v-if="totals" class="stats" data-test="totals-sum">
            <div class="stat tile tone-info">
              <dt>{{ t.dues.page.columnCount }}</dt>
              <dd>{{ totals.totalCount }}</dd>
            </div>
            <div class="stat tile tone-ok">
              <dt>{{ t.dues.page.totalRow }}</dt>
              <dd>{{ formatLira(totals.totalAmount) }}</dd>
            </div>
          </dl>
          <table v-stack class="rows" data-test="totals">
            <caption class="visually-hidden">{{ t.dues.page.tableLabel }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ t.dues.page.columnPeriod }}</th>
                <th scope="col" class="num">{{ t.dues.page.columnCount }}</th>
                <th scope="col" class="num">{{ t.dues.page.columnTotal }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="`${r.billingPeriod}-${r.periodStart ?? ''}`" data-test="totals-row">
                <th scope="row">{{ periodWords(r.billingPeriod, r.periodStart) }}</th>
                <td class="num">{{ r.count }}</td>
                <td class="num">{{ formatLira(r.total) }}</td>
              </tr>
            </tbody>
          </table>
        </template>
      </div>
    </section>

    <section v-if="totals && totals.courses.length > 1" aria-labelledby="dues-by-course" class="block sec-course">
      <h2 id="dues-by-course">{{ t.dues.page.byCourseTitle }}</h2>
      <div class="surface totals">
        <table v-stack class="rows" data-test="by-course">
          <caption class="visually-hidden">{{ t.dues.page.byCourseLabel }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.dues.page.course }}</th>
              <th scope="col" class="num">{{ t.dues.page.columnCount }}</th>
              <th scope="col" class="num">{{ t.dues.page.columnTotal }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in totals.courses" :key="c.courseId" data-test="by-course-row">
              <th scope="row"><span class="with-dot"><RouterLink :to="`/panel/courses/${encodeURIComponent(c.courseId)}/dues`" class="course-name">{{ c.courseName }}</RouterLink></span></th>
              <td class="num">{{ c.count }}</td>
              <td class="num">{{ formatLira(c.total) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section aria-labelledby="dues-status" class="block sec-status">
      <div class="head-row">
        <h2 id="dues-status">{{ t.dues.page.status.title }}</h2>
        <FilterToggle :filled="statusChips.length > 0" :expanded="statusFoldOpen" controls="dues-status-fold" @click="statusFoldOpen = !statusFoldOpen" />
      </div>
      <FilterFold id="dues-status-fold" class="field-row status-filters" :open="statusFoldOpen">
        <FilterFields plain :fields="statusFields" :all-label="t.dues.page.allCourses" />
      </FilterFold>
      <ActiveChips :chips="statusChips" @remove="removeStatusChip" @clear="clearStatusFilters" />
      <SkeletonRows v-if="statusState === 'loading'" :rows="3" />
      <ErrorState v-else-if="statusState === 'error'" :message="statusError" @retry="loadStatus" />
      <p v-else-if="statusRows.length === 0" class="muted" data-test="status-empty">{{ overdueOnly ? t.dues.page.status.emptyOverdue : t.dues.page.status.empty }}</p>
      <template v-else>
        <div class="surface totals">
          <table v-stack class="rows" data-test="status">
            <caption class="visually-hidden">{{ t.dues.page.status.label }}</caption>
            <thead>
              <tr>
                <th scope="col">{{ t.dues.page.status.student }}</th>
                <th scope="col">{{ t.dues.page.course }}</th>
                <th scope="col">{{ t.dues.page.status.paidUntil }}</th>
                <th scope="col">{{ t.dues.page.status.state }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in statusRows" :key="r.enrolmentId" data-test="status-row">
                <th scope="row"><RouterLink :to="`/panel/students/${encodeURIComponent(r.studentId)}`" class="course-name">{{ r.firstName }} {{ r.lastName }}</RouterLink></th>
                <td><span class="with-dot"><RouterLink :to="`/panel/courses/${encodeURIComponent(r.courseId)}/dues`">{{ r.courseName }}</RouterLink></span></td>
                <td>{{ paidUntilText(r) }}</td>
                <td>
                  <StatusText v-if="r.overdue === true" kind="overdue" />
                  <StatusText v-else-if="r.overdue === false" kind="paid" />
                  <span v-else class="muted">–</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <PagerNav :total-pages="statusPages" />
      </template>
    </section>

    <section aria-labelledby="dues-courses" class="block sec-courses">
      <h2 id="dues-courses">{{ t.dues.page.coursesTitle }}</h2>
      <SkeletonRows v-if="coursesState === 'loading'" :rows="2" />
      <ErrorState v-else-if="coursesState === 'error'" :message="coursesError" @retry="loadCourses" />
      <p v-else-if="courses.length === 0" class="muted" data-test="courses-none">{{ t.dues.page.coursesNone }}</p>
      <ul v-else class="courses" :aria-label="t.dues.page.coursesLabel" data-test="courses">
        <li v-for="c in courses" :key="c.id">
          <span class="with-dot"><RouterLink :to="`/panel/courses/${encodeURIComponent(c.id)}/dues`" :aria-label="t.dues.page.coursesOpen(c.name)" class="course-name">{{ c.name }}</RouterLink></span>
          <span class="muted">{{ t.dues.page.courseLine(billingText(c), priceText(c)) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.dues-page { width: 100%; } /* the whole panel content width, like the other panel pages */
.block { margin-bottom: var(--gap-section); }
.block:last-child { margin-bottom: 0; }
.block > h2, .head-row > h2 { display: flex; align-items: center; gap: var(--s2); font-size: var(--fs-item); }
.block > h2 { margin: 0 0 var(--gap-head); }
.block > h2::before, .head-row > h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); } /* a small dot in the section's type colour */
.sec-totals { --accent: var(--d3-type-education); } /* Kayıtlar: a titled section with a blue dot, like Ödeme durumu under it (owner 2026-12-24) */
.sec-course { --accent: var(--d3-type-education); }
.sec-status { --accent: var(--d3-type-art); }
.sec-courses { --accent: var(--d3-type-sports); }
.dues-range { margin-bottom: var(--gap-block); align-items: flex-end; } /* the Göster button lines up with the bottom of the boxes, not the label row; not .range: DateRangeField's root is also .range */
.range-actions { margin-bottom: 0; }
.fold-line { flex: 0 1 auto; } /* Tüm kurslar right after the dates, Göster after it, one row (owner 2026-12-24) */
/* The dates say what they are: no visible "Tarih aralığı" (screen readers still hear it); the boxes and Göster share one height */
.dues-range :deep(.form-field-label) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.dues-range :deep(.picker), .dues-range :deep(select), .dues-range .btn { min-height: var(--field-h); height: var(--field-h); }
.head-row { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); margin-bottom: var(--gap-head); }
.head-row > h2 { margin: 0; }
.totals { padding: var(--s4); }
.stats { display: flex; flex-wrap: wrap; gap: var(--s4) var(--s6); margin: 0; padding: var(--s2) var(--s3) var(--s4); }
.stat dt { color: var(--muted); font-size: var(--fs-small); }
.stat dd { margin: 0; font-size: var(--fs-section); font-weight: var(--fw-strong); font-variant-numeric: tabular-nums; }
.totals .muted { margin: 0; padding: var(--s2) var(--s3); }
table.rows th[scope='row'] { text-align: start; color: inherit; font-size: inherit; font-weight: var(--fw-regular); padding: var(--s3); }
.num { text-align: end; white-space: nowrap; }
.status-filters { margin-bottom: var(--gap-block); }
table.rows tbody td, table.rows th[scope='row'] { white-space: nowrap; }
.courses { list-style: none; margin: 0; padding: 0; }
.courses { display: grid; gap: var(--s2); }
.courses li { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--s1) var(--s4); padding: var(--s2) var(--s3); border-radius: var(--radius); background: var(--field); }
.courses li:hover { background: var(--field-hover); }
.with-dot { display: inline-flex; align-items: center; gap: var(--s2); min-width: 0; }
.course-name { min-width: 0; font-weight: var(--fw-label); overflow-wrap: anywhere; }
</style>
