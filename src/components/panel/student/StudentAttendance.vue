<script setup lang="ts">
/**
 * The Yoklama section of the student page (API doc 32 section 1a): the student's marks across the courses of the kurum, newest
 * first, with a summary over every match (not only the page), an optional course and an optional date range, and paging.
 * Each row opens that yoklama in its course. A read: open on every plan, also for a passive student.
 * The page is kept here (not in the address) because the aidat history on the same page already uses `?page=`.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { studentApi } from '@/api/students'
import type { StudentAttendancePage } from '@/api/types'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import FormField from '@/components/ui/FormField.vue'
import { fieldChips, rangeChipLabel } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { shortTime } from '@/panel/attendanceTime'

const SIZE = 10

const props = defineProps<{ providerId: string; studentId: string; courses: { id: string; name: string }[] }>()

const courseId = ref('')
const draft = ref({ from: '', to: '' })
const applied = ref({ from: '', to: '' })
const rangeError = ref('')
const page = ref(0)
const data = ref<StudentAttendancePage | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  if (!props.providerId || !props.studentId) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await studentApi.attendance(props.providerId, props.studentId, {
      courseId: courseId.value || undefined,
      from: applied.value.from || undefined,
      to: applied.value.to || undefined,
      page: page.value,
      size: SIZE,
    })
    if (mine !== token) return
    data.value = res
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(load)
watch([() => props.providerId, () => props.studentId], () => {
  page.value = 0
  void load()
})

function setCourse(v: string): void {
  courseId.value = v
  page.value = 0
  void load()
}
function apply(): void {
  if (draft.value.from && draft.value.to && draft.value.from > draft.value.to) {
    rangeError.value = t.attendance.list.rangeOrder
    return
  }
  rangeError.value = ''
  applied.value = { ...draft.value }
  page.value = 0
  void load()
}
function clear(): void {
  draft.value = { from: '', to: '' }
  courseId.value = ''
  rangeError.value = ''
  apply()
}
/** The course as a group (applies at once) and the set filters as chips (patterns "Filter group", "Active filter"). */
const courseFields = computed<FilterField[]>(() => [
  {
    key: 'course', id: 'sa-course', name: t.students.attendance.course, value: courseId.value, test: 'att-course',
    options: props.courses.map((c) => ({ value: c.id, label: c.name })), set: setCourse,
  },
])
const chips = computed(() => {
  const out = fieldChips(courseFields.value)
  const r = rangeChipLabel(applied.value.from, applied.value.to, formatDay)
  return r ? [{ key: 'range', label: r }, ...out] : out
})
function removeChip(key: string): void {
  if (key === 'course') return setCourse('')
  draft.value = { from: '', to: '' }
  apply()
}
function go(n: number): void {
  page.value = n
  void load()
}

/** Phone: the Kurs filter sits behind a funnel on the heading row; it is filled while a course is chosen */
const foldOpen = ref(false)
const filtered = computed(() => courseId.value !== '' || applied.value.from !== '' || applied.value.to !== '')
const empty = computed(() => state.value === 'ready' && (data.value?.items.length ?? 0) === 0)
const summary = computed(() => data.value?.summary ?? null)
const when = (day: string, time: string) => `${formatDay(day)} ${shortTime(time)}`
const to = (c: string, s: string) => `/panel/courses/${encodeURIComponent(c)}/attendance/${encodeURIComponent(s)}`
</script>

<template>
  <section aria-labelledby="stu-attendance" class="block" data-test="attendance-history">
    <div class="head-row">
      <h2 id="stu-attendance">{{ t.students.attendance.title }}</h2>
      <FilterToggle v-if="courses.length" :filled="courseId !== ''" :expanded="foldOpen" controls="stu-att-fold" @click="foldOpen = !foldOpen" />
    </div>
    <div class="surface">

      <form v-if="courses.length" class="filters field-row apply-row" role="search" novalidate @submit.prevent="apply">
        <FormField width="range" :label="t.attendance.list.range" :error="rangeError" v-slot="f">
          <DateRangeField v-model="draft" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
        </FormField>
        <div class="btn-row actions">
          <button type="submit" class="btn" data-test="att-filter"><AppIcon name="filter" />{{ t.attendance.list.filter }}</button>
        </div>
        <FilterFold id="stu-att-fold" class="fold-line" :open="foldOpen">
          <FilterFields plain :fields="courseFields" :all-label="t.students.attendance.allCourses" />
        </FilterFold>
      </form>
      <ActiveChips :chips="chips" @remove="removeChip" @clear="clear" />

      <SkeletonRows v-if="state === 'loading' && !data" :rows="2" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <template v-else-if="data">
        <dl v-if="summary" class="summary" data-test="att-summary" :aria-label="t.students.attendance.summaryLabel">
          <div class="chip tone-info"><dt>{{ t.students.attendance.sessions }}</dt><dd>{{ summary.sessionCount }}</dd></div>
          <div class="chip tone-ok"><dt>{{ t.students.attendance.present }}</dt><dd>{{ summary.presentCount }}</dd></div>
          <div class="chip tone-bad"><dt>{{ t.students.attendance.absent }}</dt><dd>{{ summary.absentCount }}</dd></div>
        </dl>
        <p v-if="empty" class="muted" data-test="att-empty">{{ filtered ? t.students.attendance.emptyFilter : t.students.attendance.empty }}</p>
        <ul v-else class="rows" :aria-label="t.students.attendance.listLabel">
          <li v-for="i in data.items" :key="`${i.sessionId}`" :data-test="`att-${i.sessionId}`">
            <div class="line">
              <RouterLink :to="to(i.courseId, i.sessionId)" class="what" :aria-label="t.students.attendance.open(i.courseName, when(i.heldDate, i.heldTime))">{{ when(i.heldDate, i.heldTime) }}</RouterLink>
              <span class="course">{{ i.courseName }}</span>
              <span :class="['pill', i.present ? 'ok' : 'bad']"><span class="dot" aria-hidden="true" />{{ i.present ? t.students.attendance.came : t.students.attendance.missed }}</span>
            </div>
            <p v-if="i.note" class="note muted">{{ t.attendance.form.note }}: {{ i.note }}</p>
          </li>
        </ul>
        <nav v-if="data.totalPages > 1" class="pages" :aria-label="t.pager.label">
          <button type="button" class="btn quiet" :disabled="page <= 0" data-test="att-prev" @click="go(page - 1)">{{ t.pager.prev }}</button>
          <span class="muted">{{ page + 1 }} / {{ data.totalPages }}</span>
          <button type="button" class="btn quiet" :disabled="page + 1 >= data.totalPages" data-test="att-next" @click="go(page + 1)">{{ t.pager.next }}</button>
        </nav>
      </template>
    </div>
  </section>
</template>

<style scoped>
.block { margin-bottom: var(--s4); }
.block { --accent: var(--d3-type-sports); }
.filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s3) var(--s4); margin-bottom: var(--s4); }
.filters :deep(.form-field) { margin-bottom: 0; }
.actions { min-height: var(--target); }
.fold-line { flex: 1 1 100%; }
.head-row { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); margin-bottom: var(--gap-head); }
.head-row > h2 { display: flex; align-items: center; gap: var(--s2); margin: 0; font-size: var(--fs-item); }
.head-row > h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); } /* a small dot in the section's type colour */
.summary { display: flex; flex-wrap: wrap; gap: var(--s2) var(--s5); margin: 0 0 var(--s3); }
.summary .chip { display: flex; align-items: baseline; gap: var(--s2); padding: var(--s1) var(--s3); border-radius: var(--radius-pill); background: color-mix(in srgb, var(--tc, var(--primary)) 32%, var(--surface)); } /* plain chips: blue Yoklama, green Geldi, red Gelmedi (owner 2026-12-24) */
.summary dt { color: var(--ink); }
.summary dd { margin: 0; font-weight: var(--fw-label); font-variant-numeric: tabular-nums; }
.rows { margin: 0 0 var(--s3); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); }
.what { font-weight: var(--fw-label); }
.course { overflow-wrap: anywhere; }
.note { margin: var(--s1) 0 0; overflow-wrap: anywhere; }
.pages { display: flex; align-items: center; gap: var(--s3); }
</style>
