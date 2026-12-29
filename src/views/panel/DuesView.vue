<script setup lang="ts">
/**
 * Aidat (menu page, `/panel/dues`, docs/tabs/panel-dues.md, API doc 33 sections 8, 8a and 8b), two lists over one table, chosen with the select next to the courses (owner, 2026-12-27):
 *   - Ödenmeyenler (default): the students whose period of today has no payment yet. A period shows up here on its first day; future periods are never listed.
 *   - Ödemeler (?tab=payments): every payment, one row each: who paid which period of which course, how much, when, and whether it was late.
 * Filters apply at once (no "Göster"), "Sırala" is at the right, the name search under them; all in the address (?tab=&course=&from=&to=&q=&sort=&page=).
 * The numbers under the table are sums over every match, from the API. Reads and the Excel file are open on every plan; "Aidat gir" needs DUES.
 * This page only shows: payments are entered in the course (Aidat tab). "Aidat gir" of a row opens that course with the student first (?student=), the one
 * at the top asks for the course, or goes straight there when there is one paid course.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { duesApi } from '@/api/dues'
import type { CourseSummary, DuesRecord, DuesRecordSort, DuesStatusRow, DuesStatusSort } from '@/api/types'
import DuesPlanNotice from '@/components/panel/dues/DuesPlanNotice.vue'
import ExportForm from '@/components/panel/ExportForm.vue'
import ListSearch from '@/components/panel/ListSearch.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { parseIso } from '@/components/ui/calendar'
import type { DateRange } from '@/components/ui/DateRangeField.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SortSelect from '@/components/ui/SortSelect.vue'
import { vStack } from '@/components/ui/stack'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { formatDay, formatDayShort, formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { LIST_SIZE } from '@/pageSize'
import { currentProvider } from '@/panel/currentProvider'
import { periodWords } from '@/panel/duesPeriod'
import { canManageStudents } from '@/panel/permissions'
import { useDuesPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'
import { useNothingToExport } from '@/panel/nothingToExport'

type Tab = 'unpaid' | 'payments'
const UNPAID_SORTS: DuesStatusSort[] = ['PAID_UNTIL_ASC', 'PAID_UNTIL_DESC', 'NAME_ASC', 'NAME_DESC', 'COURSE_ASC', 'COURSE_DESC', 'AMOUNT_ASC', 'AMOUNT_DESC']
const PAYMENT_SORTS: DuesRecordSort[] = ['PAID_ON_DESC', 'PAID_ON_ASC', 'AMOUNT_ASC', 'AMOUNT_DESC', 'NAME_ASC', 'NAME_DESC']

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const page = usePage()
const plan = useDuesPlan()
const { notice, show, focusTitle } = useNotice()
const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))

const one = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}
const tab = computed<Tab>(() => (one(route.query.tab) === 'payments' ? 'payments' : 'unpaid'))
const courseId = computed(() => one(route.query.course))
const q = computed(() => one(route.query.q).trim().slice(0, 100))
/** The payment dates, only on Ödemeler; a day that is no date, or a range the wrong way round, is left out. */
const range = computed<DateRange>(() => {
  if (tab.value !== 'payments') return { from: '', to: '' }
  const from = parseIso(one(route.query.from)) ? one(route.query.from) : ''
  const to = parseIso(one(route.query.to)) ? one(route.query.to) : ''
  return from && to && from > to ? { from: '', to: '' } : { from, to }
})
const sorts = computed<string[]>(() => (tab.value === 'payments' ? PAYMENT_SORTS : UNPAID_SORTS))
const sort = computed(() => sorts.value.find((s) => s === one(route.query.sort)) ?? sorts.value[0]!)

/** The address with one part changed; the page starts again and defaults are left out. */
function address(next: { tab?: Tab; course?: string; from?: string; to?: string; q?: string; sort?: string }) {
  const v = { tab: tab.value, course: courseId.value, ...range.value, q: q.value, sort: sort.value === sorts.value[0] ? '' : sort.value, ...next }
  const query: Record<string, string> = {}
  if (v.tab === 'payments') query.tab = v.tab
  if (v.course) query.course = v.course
  if (v.from) query.from = v.from
  if (v.to) query.to = v.to
  if (v.q) query.q = v.q
  if (v.sort) query.sort = v.sort
  return { path: '/panel/dues', query }
}
const go = (next: Parameters<typeof address>[0]): void => void router.push(address(next))
const setSort = (v: string): void => go({ sort: v === sorts.value[0] ? '' : v })
const filtered = computed(() => !!(courseId.value || range.value.from || range.value.to || q.value))
/** The student and the course stay when the list changes: "what did this student pay?" is one choice away. The rest belongs to one list. */
const lists = computed(() => (['unpaid', 'payments'] as Tab[]).map((k) => ({ value: k, label: t.dues.page.tabs[k]! })))
const setList = (v: string): void => go({ tab: v === 'payments' ? 'payments' : 'unpaid', from: '', to: '', sort: '' })
const sortOptions = computed(() => sorts.value.map((s) => ({ value: s, label: (tab.value === 'payments' ? t.dues.page.paymentSorts : t.dues.page.unpaidSorts)[s]! })))
const foldOpen = ref(false)
const foldFilled = computed(() => tab.value !== 'unpaid' || !!(courseId.value || range.value.from || range.value.to) || sort.value !== sorts.value[0])

// ---- the chosen list ----

const unpaid = ref<DuesStatusRow[]>([])
const payments = ref<DuesRecord[]>([])
const sums = ref<{ count: number; amount: number }>({ count: 0, amount: 0 })
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  if (!id || route.path.replace(/\/+$/, '') !== '/panel/dues') return // already on the way to another page
  const mine = ++token
  state.value = 'loading'
  const common = { courseId: courseId.value || undefined, q: q.value || undefined, page: page.value - 1, size: LIST_SIZE }
  try {
    if (tab.value === 'payments') {
      const { from, to } = range.value
      const res = await duesApi.records(id, { ...common, from: from || undefined, to: to || undefined, sort: sort.value as DuesRecordSort })
      if (mine !== token) return
      payments.value = res.items
      sums.value = { count: res.totalElements, amount: res.totalAmount }
      totalPages.value = res.totalPages
    } else {
      const res = await duesApi.status(id, { ...common, overdueOnly: true, sort: sort.value as DuesStatusSort })
      if (mine !== token) return
      unpaid.value = res.items
      sums.value = { count: res.overdueStudentCount, amount: res.overdueAmount }
      totalPages.value = res.totalPages
    }
    // A page past the end (an old link): show the last one
    if (totalPages.value > 0 && page.value > totalPages.value) {
      void router.replace({ path: route.path, query: { ...route.query, page: totalPages.value > 1 ? String(totalPages.value) : undefined } })
      return
    }
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
const empty = computed(() => (tab.value === 'payments' ? payments.value : unpaid.value).length === 0)
/** Nothing in the list, nothing to filter: only the choice of the list stays (owner 2026-12-27). */
const bare = computed(() => state.value === 'ready' && empty.value && !filtered.value)
const emptyText = computed(() => {
  if (coursesReady.value && courses.value.length === 0 && !filtered.value && tab.value === 'unpaid') return t.dues.page.coursesNone
  if (filtered.value) return t.dues.page.emptyFilter
  return tab.value === 'payments' ? t.dues.page.emptyPayments : t.dues.page.emptyUnpaid
})

// ---- extras: a failure leaves them out, the list still works ----

const courses = ref<CourseSummary[]>([])
const coursesReady = ref(false)

async function loadCourses(): Promise<void> {
  const id = pid.value
  if (!id) return
  try {
    courses.value = (await courseApi.list(id, { size: 100, sort: 'NAME_ASC' })).items.filter((c) => !c.free && c.billingPeriod !== null)
    coursesReady.value = true
  } catch {
    courses.value = []
  }
}
function loadAll(): void {
  void load()
  void loadCourses()
}
onMounted(loadAll)
watch(pid, loadAll)
watch(
  () => route.fullPath,
  () => void load(),
)

// ---- "Aidat gir": payments are entered in the course ----

const fullName = (r: { firstName: string; lastName: string }) => `${r.firstName} ${r.lastName}`
const enterPath = (course: string, student?: string) => ({ path: coursePath(course), query: student ? { student } : {} })
/** The button at the top: with one paid course straight there, else it opens the list of courses. */
const chooserOpen = ref(false)
function enter(): void {
  if (courses.value.length === 1) void router.push(enterPath(courses.value[0]!.id))
  else chooserOpen.value = !chooserOpen.value
}

const coursePath = (id: string) => `/panel/courses/${encodeURIComponent(id)}/dues`
const studentPath = (id: string) => `/panel/students/${encodeURIComponent(id)}`
const lastPaid = (r: DuesStatusRow) => (r.lastPaidPeriodStart ? periodWords(r.billingPeriod, r.lastPaidPeriodStart, null, r.paidUntil) : t.dues.page.neverPaid)

// ---- Excel (all courses) ----

const exportOpen = ref(false)
const { nothing } = useNothingToExport(() => [pid.value], () => duesApi.anyRecord(pid.value!))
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
      <button v-if="canWrite && courses.length" type="button" class="btn" :aria-expanded="courses.length > 1 ? chooserOpen : undefined" :aria-controls="courses.length > 1 ? 'dues-choose' : undefined" data-test="enter" @click="enter">
        <AppIcon name="plus" />{{ t.dues.page.enter }}
      </button>
      <button type="button" class="btn excel" :disabled="nothing" :aria-expanded="exportOpen" aria-controls="dues-all-export" data-test="export-toggle" @click="exportOpen = !exportOpen">
        <AppIcon name="download" />{{ t.dues.export.open }}
      </button>
    </PageHeader>

    <NoticeBar :notice="notice" />
    <DuesPlanNotice v-if="showPlanNotice" />
    <p v-if="canWrite" class="alert info info-box" role="note" data-test="info">{{ t.dues.page.info }}</p>
    <div id="dues-all-export">
      <ExportForm v-if="exportOpen && pid && !nothing" :texts="texts" :run="runExport" @notice="onExportNotice" />
    </div>

    <section v-if="chooserOpen && courses.length > 1" id="dues-choose" class="surface choose" aria-labelledby="dues-choose-title" data-test="choose">
      <h2 id="dues-choose-title">{{ t.dues.page.chooseCourse }}</h2>
      <ul class="chips">
        <li v-for="c in courses" :key="c.id"><RouterLink :to="enterPath(c.id)" class="chip" data-test="choose-course">{{ c.name }}</RouterLink></li>
      </ul>
    </section>

    <div class="list-tools">
      <FilterFold id="dues-fold" class="list-filters" :open="foldOpen || bare">
        <div v-if="!bare" class="field">
          <label class="visually-hidden" for="dues-course">{{ t.dues.page.course }}</label>
          <select id="dues-course" :value="courseId" data-test="course" @change="go({ course: ($event.target as HTMLSelectElement).value })">
            <option value="">{{ t.dues.page.allCourses }}</option>
            <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <div class="field">
          <label class="visually-hidden" for="dues-list">{{ t.dues.page.tabsLabel }}</label>
          <select id="dues-list" :value="tab" data-test="list" @change="setList(($event.target as HTMLSelectElement).value)">
            <option v-for="l in lists" :key="l.value" :value="l.value">{{ l.label }}</option>
          </select>
        </div>
        <div v-if="tab === 'payments' && !bare" class="field">
          <label class="visually-hidden" for="dues-range">{{ t.dues.page.paidRange }}</label>
          <DateRangeField id="dues-range" :model-value="range" :placeholder="t.dues.page.paidRange" data-test="range" @update:model-value="go($event)" />
        </div>
        <ActiveChips clear-only :chips="filtered ? [{ key: 'any', label: '' }] : []" @clear="go({ course: '', from: '', to: '', q: '' })" />
        <SortSelect v-if="!bare" id="dues-sort" :label="t.dues.page.sortLabel" :value="sort" :options="sortOptions" data-test="sort" @change="setSort" />
      </FilterFold>
      <ListSearch v-if="!bare" id="dues-q" :value="q" :label="t.dues.page.searchLabel" :placeholder="t.dues.page.searchPlaceholder" :button="t.dues.page.search" @search="(v) => go({ q: v })">
        <FilterToggle :filled="foldFilled" :expanded="foldOpen" controls="dues-fold" @click="foldOpen = !foldOpen" />
      </ListSearch>
    </div>

    <SkeletonRows v-if="state === 'loading'" :rows="5" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load()" />
    <p v-else-if="empty" class="surface muted" data-test="empty">{{ emptyText }}</p>
    <template v-else>
      <div class="table-frame">
        <table v-if="tab === 'unpaid'" v-stack class="rows" data-test="unpaid">
          <caption class="visually-hidden">{{ t.dues.page.tabs.unpaid }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.dues.page.student }}</th>
              <th scope="col">{{ t.dues.page.course }}</th>
              <th scope="col">{{ t.dues.page.unpaidPeriod }}</th>
              <th scope="col">{{ t.dues.page.lastPaidPeriod }}</th>
              <th scope="col" class="num">{{ t.dues.page.price }}</th>
              <th v-if="canWrite" scope="col"><span class="visually-hidden">{{ t.dues.page.action }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in unpaid" :key="r.enrolmentId" data-test="unpaid-row">
              <td class="name"><RouterLink :to="studentPath(r.studentId)" class="link">{{ fullName(r) }}</RouterLink></td>
              <td class="course"><RouterLink :to="coursePath(r.courseId)">{{ r.courseName }}</RouterLink></td>
              <td>
                <span class="pill bad">{{ r.unpaidSince ? t.dues.page.lessonOf(formatDayShort(r.unpaidSince)) : periodWords(r.billingPeriod, r.currentPeriodStart) }}</span>
                <span v-if="r.unpaidSince && (r.unpaidLessons ?? 0) > 1" class="sub" data-test="more-lessons">{{ t.dues.page.moreLessons(r.unpaidLessons! - 1) }}</span>
              </td>
              <td class="muted">{{ lastPaid(r) }}</td>
              <td class="num">
                {{ formatLira(r.openAmount ?? r.amount) }}
                <span v-if="(r.unpaidLessons ?? 0) > 1" class="sub">{{ r.unpaidLessons }} × {{ formatLira(r.amount) }}</span>
              </td>
              <td v-if="canWrite" class="act">
                <RouterLink :to="enterPath(r.courseId, r.studentId)" class="btn secondary" :aria-label="t.dues.page.enterFor(fullName(r), r.courseName)" data-test="enter-row">{{ t.dues.page.enter }}</RouterLink>
              </td>
            </tr>
          </tbody>
        </table>

        <table v-else v-stack class="rows" data-test="payments">
          <caption class="visually-hidden">{{ t.dues.page.tabs.payments }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.dues.page.student }}</th>
              <th scope="col">{{ t.dues.page.course }}</th>
              <th scope="col">{{ t.dues.page.columnPeriod }}</th>
              <th scope="col">{{ t.dues.page.paidOn }}</th>
              <th scope="col">{{ t.dues.page.timing }}</th>
              <th scope="col" class="num">{{ t.dues.page.amount }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in payments" :key="r.id" data-test="payment-row">
              <td class="name"><RouterLink :to="studentPath(r.studentId)" class="link">{{ fullName(r) }}</RouterLink></td>
              <td class="course"><RouterLink :to="coursePath(r.courseId)">{{ r.courseName }}</RouterLink></td>
              <td><RouterLink :to="`${coursePath(r.courseId)}/${encodeURIComponent(r.id)}`" :title="t.dues.page.openPayment">{{ periodWords(r.billingPeriod, r.periodStart, r.periodLabel, r.periodEnd) }}</RouterLink></td>
              <td class="muted">{{ formatDay(r.paidOn) }}</td>
              <td data-test="timing">
                <span v-if="r.paidLate === null" class="muted" :title="t.dues.page.timingUnknown">–</span>
                <span v-else :class="{ late: r.paidLate }">{{ r.paidLate ? t.dues.page.paidLate : t.dues.page.onTime }}</span>
              </td>
              <td class="num">{{ formatLira(r.amount) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="foot">
        <dl class="sums" data-test="sums">
          <div class="sum"><dt>{{ tab === 'payments' ? t.dues.page.paymentCount : t.dues.page.studentCount }}</dt><dd>{{ sums.count }}</dd></div>
          <div class="sum"><dt>{{ tab === 'payments' ? t.dues.page.paymentTotal : t.dues.page.unpaidTotal }}</dt><dd>{{ formatLira(sums.amount) }}</dd></div>
        </dl>
        <PagerNav :total-pages="totalPages" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.sub { display: block; color: var(--muted); font-size: var(--fs-small); }
.dues-page { width: 100%; } /* the whole panel content width, like the other panel pages */
/* Under the table, outside its card: the sums as plain text at the left, the pages in the middle of the same line (owner, 2026-12-27) */
.foot { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: var(--s2) var(--s4); margin-top: var(--s3); }
.foot :deep(.pager) { padding: 0; }
.sums { display: flex; flex-wrap: wrap; gap: 0 var(--s4); margin: 0; font-size: var(--fs-small); }
.sum { display: inline-flex; gap: var(--s1); white-space: nowrap; }
.sum dt { color: var(--muted); }
.sum dd { margin: 0; font-weight: var(--fw-strong); font-variant-numeric: tabular-nums; }
.info-box { max-width: none; }
@media (max-width: 599px) {
  .foot { grid-template-columns: minmax(0, 1fr); }
}
.table-frame { background: var(--surface); border-radius: var(--d3-radius-card); padding: var(--s2) var(--s3); }
.rows td { white-space: nowrap; }
.rows td.name, .rows td.course { white-space: normal; }
.link { font-weight: var(--fw-label); }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.act { text-align: end; }
.late { color: var(--error); font-weight: var(--fw-label); }
.choose { display: grid; gap: var(--s3); margin-bottom: var(--gap-block); }
.choose h2 { margin: 0; font-size: var(--fs-item); }
.choose ul { list-style: none; margin: 0; padding: 0; }
.choose .chip { text-decoration: none; }
</style>
