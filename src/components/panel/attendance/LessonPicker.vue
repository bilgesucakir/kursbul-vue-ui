<script setup lang="ts">
/**
 * "Hangi dersin yoklaması?" (owner, 2026-12-27): the person picks a lesson, never types a date and time. One week of the course's schedule at a time, with
 * arrows and a list of weeks to go back; a lesson that has not started cannot be picked, one that already has a yoklama opens it instead.
 * A lesson outside the schedule (or a course without one) only asks for the day; its time is the moment of taking.
 */
import { computed, onMounted, ref, useId, watch } from 'vue'
import { attendanceApi } from '@/api/attendance'
import type { ScheduleSlot } from '@/api/types'
import AppIcon from '@/components/ui/AppIcon.vue'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import { lang, t } from '@/i18n'
import { addDays, latestLesson, lessonsOfWeek, mondayOf, turkishNow } from '@/panel/attendanceTime'
import type { Lesson } from '@/panel/attendanceTime'

const props = defineProps<{
  providerId: string
  courseId: string
  slots: ScheduleSlot[]
  startDate: string | null
  endDate: string | null
  /** The chosen lesson; empty while none is chosen. */
  date: string
  time: string
  /** `/panel/courses/{id}/attendance` */
  base: string
  /** The open yoklama while its lesson is being changed: its own lesson stays pickable. */
  sessionId?: string | null
  error?: string
}>()
const emit = defineEmits<{ pick: [date: string, time: string] }>()

const MAX_WEEKS = 52
const uid = useId()
const bounds = computed(() => ({ start: props.startDate, end: props.endDate }))
const today = turkishNow().date
const thisWeek = mondayOf(today)

const weeks = computed(() => {
  const last = props.endDate && props.endDate < today ? mondayOf(props.endDate) : thisWeek
  const oldest = props.startDate ? mondayOf(props.startDate) : ''
  const list: string[] = []
  for (let w = last; list.length < MAX_WEEKS && (list.length === 0 || w >= oldest); w = addDays(w, -7)) list.push(w)
  const chosen = props.date ? mondayOf(props.date) : ''
  if (chosen && !list.includes(chosen)) list.push(chosen)
  return list.sort().reverse()
})
const newest = latestLesson(props.slots, bounds.value)
const week = ref(mondayOf(props.date || newest?.date || weeks.value[0]!))
const at = computed(() => weeks.value.indexOf(week.value))
const lessons = computed(() => lessonsOfWeek(props.slots, week.value, bounds.value))

// ---- which lessons already have a yoklama ----

const taken = ref<Record<string, string>>({})
const key = (l: { date: string; time: string }) => `${l.date} ${l.time.slice(0, 5)}`
let token = 0
async function loadTaken(): Promise<void> {
  const mine = ++token
  taken.value = {}
  if (!props.slots.length) return
  try {
    const res = await attendanceApi.list(props.providerId, props.courseId, { from: week.value, to: addDays(week.value, 6), size: 100 })
    if (mine !== token) return
    taken.value = Object.fromEntries(res.items.filter((s) => s.id !== props.sessionId).map((s) => [key({ date: s.heldDate, time: s.heldTime }), s.id]))
  } catch {
    // only a hint: saving a lesson twice is refused by the API, which names the yoklama
  }
}
watch(week, () => void loadTaken())

onMounted(async () => {
  await loadTaken()
  if (props.date) return
  if (!props.slots.length) return pickDay(today)
  const free = lessons.value.filter((l) => l.started && !taken.value[key(l)]).at(-1)
  if (free) emit('pick', free.date, free.time)
})

const chosen = (l: Lesson) => l.date === props.date && l.time === props.time

// ---- a lesson outside the schedule ----

const extraOpen = ref(props.slots.length === 0)
function pickDay(day: string): void {
  if (day) emit('pick', day, turkishNow().time)
}
function toggleExtra(): void {
  extraOpen.value = !extraOpen.value
  if (extraOpen.value) pickDay(today)
}
function pick(l: Lesson): void {
  extraOpen.value = false
  emit('pick', l.date, l.time)
}

// ---- words ----

const locale = computed(() => (lang.value === 'en' ? 'en-GB' : 'tr-TR'))
const utc = (d: string) => new Date(`${d}T00:00:00Z`)
const dayLabel = (d: string) => new Intl.DateTimeFormat(locale.value, { weekday: 'long', timeZone: 'UTC' }).format(utc(d))
const dateLabel = (d: string) => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(utc(d))
function weekLabel(w: string): string {
  const range = (year?: 'numeric') =>
    new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', year, timeZone: 'UTC' }).formatRange(utc(w), utc(addDays(w, 6)))
  if (w === thisWeek) return t.attendance.lesson.thisWeek(range())
  return w === addDays(thisWeek, -7) ? t.attendance.lesson.lastWeek(range()) : range('numeric')
}
</script>

<template>
  <section class="surface picker" :aria-labelledby="`${uid}-title`">
    <h3 :id="`${uid}-title`">{{ t.attendance.lesson.title }}</h3>

    <template v-if="slots.length">
      <div class="week">
        <button type="button" class="btn quiet" :aria-label="t.attendance.lesson.earlier" :disabled="at >= weeks.length - 1" data-test="week-earlier" @click="week = weeks[at + 1]!"><AppIcon name="chevron-left" /></button>
        <label class="visually-hidden" :for="`${uid}-week`">{{ t.attendance.lesson.week }}</label>
        <select :id="`${uid}-week`" v-model="week" data-test="week">
          <option v-for="w in weeks" :key="w" :value="w">{{ weekLabel(w) }}</option>
        </select>
        <button type="button" class="btn quiet" :aria-label="t.attendance.lesson.later" :disabled="at <= 0" data-test="week-later" @click="week = weeks[at - 1]!"><AppIcon name="chevron-right" /></button>
      </div>

      <p v-if="lessons.length === 0" class="muted none">{{ t.attendance.lesson.none }}</p>
      <div v-else class="lessons" role="radiogroup" tabindex="-1" :aria-labelledby="`${uid}-title`" :aria-invalid="error ? 'true' : undefined" :aria-describedby="error ? `${uid}-error` : undefined">
        <template v-for="l in lessons" :key="key(l)">
          <component :is="taken[key(l)] ? 'div' : 'label'" :class="['lesson', { on: chosen(l), off: !l.started }]" data-test="lesson">
            <input v-if="!taken[key(l)]" type="radio" :name="uid" :checked="chosen(l)" :disabled="!l.started" @change="pick(l)" />
            <span class="words">
              <span class="day">{{ dayLabel(l.date) }}</span>
              <span class="muted">{{ dateLabel(l.date) }}</span>
              <span class="muted">{{ l.time }}–{{ l.endTime }}</span>
              <RouterLink v-if="taken[key(l)] && !sessionId" :to="`${base}/${encodeURIComponent(taken[key(l)]!)}`" data-test="taken">{{ t.attendance.lesson.takenOpen }}</RouterLink>
              <span v-else-if="taken[key(l)]" class="muted">{{ t.attendance.lesson.taken }}</span>
              <span v-else-if="!l.started" class="muted">{{ t.attendance.lesson.notYet }}</span>
            </span>
          </component>
        </template>
      </div>
      <button type="button" class="btn quiet extra" :aria-expanded="extraOpen" data-test="extra" @click="toggleExtra">{{ t.attendance.lesson.extra }}</button>
    </template>

    <FormField v-if="extraOpen" :label="t.attendance.lesson.extraDay" :hint="slots.length ? undefined : t.attendance.lesson.noSchedule" width="date" v-slot="f">
      <DateField :id="f.id" :model-value="date" :max="today" :describedby="f.describedby" data-test="extra-day" @update:model-value="pickDay" />
    </FormField>

    <p v-if="error" :id="`${uid}-error`" class="problem" role="alert">{{ error }}</p>
    <slot />
  </section>
</template>

<style scoped>
.picker { display: grid; gap: var(--s3); margin-bottom: var(--gap-block); }
.picker h3 { margin: 0; font-size: var(--fs-item); }
.week { display: flex; align-items: center; gap: var(--s1); }
.week .btn { padding-inline: var(--s2); }
.week select { width: auto; min-width: 0; }
.none { margin: 0; }
.lessons { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--w-col-s), 1fr)); gap: var(--s2); }
.lesson { display: flex; align-items: flex-start; gap: var(--s2); padding: var(--s3); border-radius: var(--radius); background: var(--field); }
label.lesson:not(.off) { cursor: pointer; }
label.lesson:not(.off, .on):hover { background: var(--field-hover); }
.lesson.on { background: var(--primary-soft); }
.lesson input { flex: none; width: var(--size-check); height: var(--size-check); margin: var(--s0) 0 0; }
.words { display: grid; min-width: 0; font-size: var(--fs-small); }
.day { font-size: var(--fs-text); font-weight: var(--fw-label); }
.off .day { color: var(--muted); font-weight: var(--fw-regular); }
.extra { justify-self: start; padding-inline: 0; }
.picker :deep(.form-field) { margin-bottom: 0; }
.problem { margin: 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
@media (max-width: 599px) {
  .week select { flex: 1; }
  .lessons { grid-template-columns: minmax(0, 1fr); }
}
</style>
