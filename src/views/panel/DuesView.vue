<script setup lang="ts">
/**
 * Aidat (menu page, `/panel/dues`, docs/tabs/panel-dues.md, API doc 33 sections 8 and 9): the totals of the records (a plain table of
 * period, number of records and total, with a course filter; the range lives in the address, default this year), the kurum's paid
 * courses with a link to each course's Aidat tab, and Excel'e aktar for all courses. Only reads here, so no plan gate: the
 * totals and the Excel file stay open on every plan. Kursbul only records; nothing is charged.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { duesApi } from '@/api/dues'
import type { CourseSummary, DuesTotals } from '@/api/types'
import ExportForm from '@/components/panel/ExportForm.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { inclusiveDays, turkishNow } from '@/panel/attendanceTime'
import { totalsErrorMessage } from '@/panel/duesErrors'
import { periodWords } from '@/panel/duesPeriod'
import { useProviderId } from '@/panel/useProviderId'

const DAY = /^\d{4}-\d{2}-\d{2}$/

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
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
onMounted(() => {
  void loadCourses()
  void load()
})
watch(pid, () => {
  void loadCourses()
  void load()
})
watch(() => route.fullPath, () => void load())

// ---- the form: range and course, kept in the address ----

const draft = ref({ from: from.value, to: to.value, courseId: courseId.value })
const rangeError = ref('')
watch([from, to, courseId], ([f, tt, c]) => {
  draft.value = { from: f, to: tt, courseId: c }
  rangeError.value = ''
})

function apply(): void {
  const d = draft.value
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
    <header class="head">
      <h1>{{ t.dues.page.title }}</h1>
      <button type="button" class="btn secondary" :aria-expanded="exportOpen" aria-controls="dues-all-export" data-test="export-toggle" @click="exportOpen = !exportOpen">
        {{ t.dues.export.open }}
      </button>
    </header>
    <p class="muted intro">{{ t.dues.intro }}</p>

    <NoticeBar :notice="notice" />

    <div id="dues-all-export">
      <ExportForm v-if="exportOpen && pid" :texts="texts" :run="runExport" @notice="onExportNotice" />
    </div>

    <section aria-labelledby="dues-totals" class="block">
      <h2 id="dues-totals">{{ t.dues.page.totalsTitle }}</h2>
      <p class="muted">{{ t.dues.page.totalsIntro }}</p>

      <form class="range" role="search" novalidate data-test="totals-form" @submit.prevent="apply">
        <FormField :label="t.dues.page.from" v-slot="f">
          <input :id="f.id" v-model="draft.from" type="date" data-test="from" />
        </FormField>
        <FormField :label="t.dues.page.to" :error="rangeError" v-slot="f">
          <input :id="f.id" v-model="draft.to" type="date" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="to" />
        </FormField>
        <FormField :label="t.dues.page.course" v-slot="f">
          <select :id="f.id" v-model="draft.courseId" data-test="course">
            <option value="">{{ t.dues.page.allCourses }}</option>
            <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </FormField>
        <div class="range-actions"><button type="submit" class="btn secondary" data-test="apply">{{ t.dues.page.filter }}</button></div>
      </form>

      <SkeletonRows v-if="state === 'loading'" :rows="3" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <p v-else-if="rows.length === 0" class="muted" data-test="totals-empty">{{ t.dues.page.totalsEmpty }}</p>
      <div v-else class="table-wrap">
        <table data-test="totals">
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
          <tfoot v-if="totals">
            <tr data-test="totals-sum">
              <th scope="row">{{ t.dues.page.totalRow }}</th>
              <td class="num">{{ totals.totalCount }}</td>
              <td class="num">{{ formatLira(totals.totalAmount) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>

    <section aria-labelledby="dues-courses" class="block">
      <h2 id="dues-courses">{{ t.dues.page.coursesTitle }}</h2>
      <p class="muted">{{ t.dues.page.coursesIntro }}</p>
      <SkeletonRows v-if="coursesState === 'loading'" :rows="2" />
      <ErrorState v-else-if="coursesState === 'error'" :message="coursesError" @retry="loadCourses" />
      <p v-else-if="courses.length === 0" class="muted" data-test="courses-none">{{ t.dues.page.coursesNone }}</p>
      <ul v-else class="courses" :aria-label="t.dues.page.coursesLabel" data-test="courses">
        <li v-for="c in courses" :key="c.id">
          <RouterLink :to="`/panel/courses/${encodeURIComponent(c.id)}/dues`" :aria-label="t.dues.page.coursesOpen(c.name)" class="course-name">{{ c.name }}</RouterLink>
          <span class="muted">{{ t.dues.page.courseLine(billingText(c), priceText(c)) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--s2); }
.head h1 { margin: 0; }
.intro { margin: 0 0 var(--s4); max-width: var(--w-text); }
.block { margin-bottom: var(--s6); }
.range { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 var(--s4); align-items: start; max-width: var(--w-site); }
.range-actions { grid-column: 1 / -1; margin-bottom: var(--s4); }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: var(--s2) var(--s3); text-align: start; border-bottom: 1px solid var(--line); }
thead th { background: var(--sunk); font-weight: 600; }
tbody th, tfoot th { font-weight: 400; }
tfoot th, tfoot td { font-weight: 700; border-top: 1px solid var(--control); }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.courses { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.courses li { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s1) var(--s4); padding: var(--s3) 0; border-bottom: 1px solid var(--line); }
.course-name { flex: 1 1 14rem; min-width: 0; font-size: var(--fs-item); font-weight: 600; overflow-wrap: anywhere; }
@media (max-width: 599px) {
  .range { grid-template-columns: minmax(0, 1fr); }
}
</style>
