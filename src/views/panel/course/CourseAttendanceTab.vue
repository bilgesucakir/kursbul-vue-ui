<script setup lang="ts">
/**
 * Yoklama tab of one course (docs/tabs/panel-attendance.md, API doc 32): the yoklamas, newest first, paged, with an optional date
 * range (?from=&to=&page= in the address), "Yoklama al" and Excel'e aktar. Reads and the export work on every plan; "Yoklama al"
 * needs the plan feature ATTENDANCE.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { attendanceApi } from '@/api/attendance'
import type { AttendanceSummary } from '@/api/types'
import AttendanceExport from '@/components/panel/attendance/AttendanceExport.vue'
import AttendancePlanNotice from '@/components/panel/attendance/AttendancePlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { shortTime } from '@/panel/attendanceTime'
import { useCourseEditor } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import { canManageAttendance } from '@/panel/permissions'
import { useAttendancePlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const PAGE_SIZE = 20
const DAY = /^\d{4}-\d{2}-\d{2}$/

const { course } = useCourseEditor()
const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const page = usePage()
const plan = useAttendancePlan()
const { notice, show, focusTitle } = useNotice()
const flash = takeFlash()
if (flash) show('success', flashText(flash))

const courseId = computed(() => course.value?.id ?? null)
const base = computed(() => `/panel/courses/${encodeURIComponent(courseId.value ?? '')}/attendance`)
const canTake = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageAttendance(currentProvider.role.value))

const one = (v: unknown): string => {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && DAY.test(s) ? s : ''
}
const from = computed(() => one(route.query.from))
const to = computed(() => one(route.query.to))
const filtered = computed(() => from.value !== '' || to.value !== '')

const items = ref<AttendanceSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) return
  if (route.path.replace(/\/+$/, '') !== base.value) return // already on the way to another page
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await attendanceApi.list(id, cid, { from: from.value, to: to.value, page: page.value - 1, size: PAGE_SIZE })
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
onMounted(load)
watch([() => route.fullPath, pid, courseId], load)

// ---- the date range: applied with the Süz button or Enter, kept in the address ----

const draft = ref({ from: '', to: '' })
const rangeError = ref('')
watch(
  [from, to],
  ([f, tt]) => {
    draft.value = { from: f, to: tt }
    rangeError.value = ''
  },
  { immediate: true },
)

function go(f: string, tt: string): void {
  const query: Record<string, string> = {}
  if (f) query.from = f
  if (tt) query.to = tt
  void router.push({ path: base.value, query })
}
function apply(): void {
  if (draft.value.from && draft.value.to && draft.value.from > draft.value.to) {
    rangeError.value = t.attendance.list.rangeOrder
    return
  }
  rangeError.value = ''
  go(draft.value.from, draft.value.to)
}

// ---- the Excel part ----

const exportOpen = ref(false)
function onExportNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
  void focusTitle()
}

const when = (s: AttendanceSummary) => `${formatDay(s.heldDate)} ${shortTime(s.heldTime)}`
/** An edit is shown only when it came after the creation (the two stamps of a new yoklama are the same moment). */
const edited = (s: AttendanceSummary) => Boolean(s.updatedByName) && new Date(s.updatedAt).getTime() - new Date(s.createdAt).getTime() > 1000
const who = (name: string | null) => name ?? t.attendance.list.deletedAccount
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <div v-if="course && pid" class="attendance">
    <div class="head">
      <h2>{{ t.attendance.tab }}</h2>
      <div class="btn-row">
        <RouterLink v-if="canTake" :to="`${base}/new`" class="btn" data-test="take">{{ t.attendance.take }}</RouterLink>
        <button type="button" class="btn secondary" :aria-expanded="exportOpen" aria-controls="att-export-box" data-test="export-toggle" @click="exportOpen = !exportOpen">
          {{ t.attendance.export.open }}
        </button>
      </div>
    </div>

    <NoticeBar :notice="notice" />
    <AttendancePlanNotice v-if="showPlanNotice" />

    <div id="att-export-box">
      <AttendanceExport v-if="exportOpen" :provider-id="pid" :course-id="course.id" :from="from" :to="to" @notice="onExportNotice" />
    </div>

    <form class="range" role="search" novalidate @submit.prevent="apply">
      <FormField :label="t.attendance.list.from" v-slot="f">
        <input :id="f.id" v-model="draft.from" type="date" />
      </FormField>
      <FormField :label="t.attendance.list.to" :error="rangeError" v-slot="f">
        <input :id="f.id" v-model="draft.to" type="date" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <div class="btn-row range-actions">
        <button type="submit" class="btn secondary">{{ t.attendance.list.filter }}</button>
        <button v-if="filtered" type="button" class="btn quiet" @click="go('', '')">{{ t.attendance.list.clear }}</button>
      </div>
    </form>

    <SkeletonRows v-if="state === 'loading'" :rows="4" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
    <EmptyState v-else-if="empty && !filtered" :title="t.attendance.list.emptyTitle" :text="canTake ? t.attendance.list.emptyText : t.attendance.list.emptyReadOnly">
      <RouterLink v-if="canTake" :to="`${base}/new`" class="btn">{{ t.attendance.take }}</RouterLink>
    </EmptyState>
    <EmptyState v-else-if="empty" :title="t.attendance.list.emptyFilterTitle" :text="t.attendance.list.emptyFilterText">
      <button type="button" class="btn secondary" @click="go('', '')">{{ t.attendance.list.clear }}</button>
    </EmptyState>
    <template v-else>
      <ul class="sessions" :aria-label="t.attendance.list.label">
        <li v-for="s in items" :key="s.id" :data-test="`session-${s.id}`">
          <RouterLink :to="`${base}/${encodeURIComponent(s.id)}`" class="when">{{ when(s) }}</RouterLink>
          <p class="counts">
            <span>{{ t.attendance.list.present(s.presentCount) }}</span>
            <span>{{ t.attendance.list.absent(s.absentCount) }}</span>
          </p>
          <p class="who">
            <span>{{ t.attendance.list.createdBy(who(s.createdByName)) }}</span>
            <span v-if="edited(s)">{{ t.attendance.list.updatedBy(who(s.updatedByName)) }}</span>
          </p>
        </li>
      </ul>
      <PagerNav :total-pages="totalPages" />
    </template>
  </div>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--s4); }
.head h2 { margin: 0; }
.range { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); align-items: start; max-width: var(--w-form); margin-bottom: var(--s4); }
.range-actions { grid-column: 1 / -1; margin-bottom: var(--s3); }
.sessions { list-style: none; margin: 0 0 var(--s4); padding: 0; border-top: 1px solid var(--line); }
.sessions li { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s1) var(--s5); padding: var(--s3) 0; border-bottom: 1px solid var(--line); }
.when { flex: 1 1 14rem; font-size: var(--fs-item); font-weight: 600; min-width: 0; }
.counts { display: flex; flex-wrap: wrap; gap: 0 var(--s4); margin: 0; font-weight: 600; }
.who { flex: 1 1 100%; display: flex; flex-wrap: wrap; gap: 0 var(--s4); margin: 0; color: var(--muted); font-size: var(--fs-small); }
@media (max-width: 599px) {
  .range { grid-template-columns: minmax(0, 1fr); }
}
</style>
