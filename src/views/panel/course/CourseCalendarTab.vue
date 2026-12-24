<script setup lang="ts">
/**
 * Course › Takvim (owner 2026-12-24): one month, Monday first, with everything about the course on its day: the lessons (the weekly
 * program inside the course dates), the dues period (the payment reminder's days, a paid monthly course only), when an announcement
 * was posted and when an event is. Each kind has its colour as a small tinted line in the day, never a dot. Choosing a day lists
 * its items under the month. Read only: the other tabs change these. Rules in panel/courseCalendar.ts.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { spaceStaffApi } from '@/api/courseSpace'
import type { Announcement, CourseEvent } from '@/api/courseSpace'
import { duesApi } from '@/api/dues'
import type { DuesReminder } from '@/api/types'
import AppIcon from '@/components/ui/AppIcon.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { turkishNow } from '@/panel/attendanceTime'
import { announcementItems, byDay, duesItems, eventItems, lessonItems, monthGrid, shiftMonth } from '@/panel/courseCalendar'
import type { CalendarItem, CalendarKind } from '@/panel/courseCalendar'
import { useCourseEditor } from '@/panel/courseEditor'
import { planAccess } from '@/panel/planAccess'
import { useProviderId } from '@/panel/useProviderId'

const { course } = useCourseEditor()
const pid = useProviderId()
const courseId = computed(() => course.value?.id ?? null)

const today = turkishNow().date
const [ty, tm] = today.split('-').map(Number)
const year = ref(ty)
const month = ref(tm)
const selected = ref<string>(today)

/** A course reads few of these; the newest 100 of each is plenty for the months around now. */
const MAX = 100
const announcements = ref<Announcement[]>([])
const events = ref<CourseEvent[]>([])
const reminder = ref<DuesReminder | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)

const duesShown = computed(() => {
  const c = course.value
  return !!c && !planAccess.hides('DUES') && !c.free && c.billingPeriod === 'MONTHLY'
})
const spaceShown = computed(() => !planAccess.hides('COURSE_SPACE_EVENTS'))

async function load(): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) return
  state.value = 'loading'
  try {
    const [a, soon, past, r] = await Promise.all([
      spaceStaffApi.announcements(id, cid, { page: 0, size: MAX }),
      spaceShown.value ? spaceStaffApi.events(id, cid, false, { page: 0, size: MAX }) : Promise.resolve(null),
      spaceShown.value ? spaceStaffApi.events(id, cid, true, { page: 0, size: MAX }) : Promise.resolve(null),
      duesShown.value ? duesApi.reminder(id, cid).catch(() => null) : Promise.resolve(null),
    ])
    announcements.value = a.items
    events.value = [...(soon?.items ?? []), ...(past?.items ?? [])]
    reminder.value = r
    state.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(() => void load())
watch([pid, courseId], () => void load())

const items = computed<Map<string, CalendarItem[]>>(() => {
  const c = course.value
  if (!c) return new Map()
  // the month shown and its neighbours, so the grey days at the edges are filled too
  const months = [-1, 0, 1].map((by) => shiftMonth(year.value, month.value, by))
  const all: CalendarItem[] = []
  for (const m of months) {
    all.push(...lessonItems(c.scheduleSlots ?? [], m.year, m.month, c.startDate, c.endDate))
    all.push(...duesItems(reminder.value, m.year, m.month))
  }
  all.push(...announcementItems(announcements.value), ...eventItems(events.value))
  return byDay(all)
})

const cells = computed(() => monthGrid(year.value, month.value))
const prefix = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}`)
const title = computed(() => `${t.date.months[month.value - 1]} ${year.value}`)

function move(by: number): void {
  const m = shiftMonth(year.value, month.value, by)
  year.value = m.year
  month.value = m.month
  // the list under the month follows it: today in this month, else its first day
  selected.value = m.year === ty && m.month === tm ? today : `${m.year}-${String(m.month).padStart(2, '0')}-01`
}
function goToday(): void {
  year.value = ty
  month.value = tm
  selected.value = today
}
function pick(date: string): void {
  selected.value = date
  const [y, m] = date.split('-').map(Number)
  if (y !== year.value || m !== month.value) {
    year.value = y
    month.value = m
  }
}

/** One short line in the day cell. */
function chip(it: CalendarItem): string {
  if (it.kind === 'lesson') return `${it.time} ${t.courses.calendar.lesson}`
  if (it.kind === 'dues') return it.dues === 'first' ? t.courses.calendar.duesFirst : it.dues === 'last' ? t.courses.calendar.duesLast : ''
  return it.time ? `${it.time} ${it.title}` : it.title
}
/** The dues days inside the period have no line of their own: the cell is tinted. */
const lines = (date: string): CalendarItem[] => (items.value.get(date) ?? []).filter((i) => !(i.kind === 'dues' && i.dues === 'inside'))
const inDues = (date: string): boolean => (items.value.get(date) ?? []).some((i) => i.kind === 'dues')
const MAX_LINES = 3

const KIND_LABEL: Record<CalendarKind, () => string> = {
  lesson: () => t.courses.calendar.lesson,
  dues: () => t.courses.calendar.dues,
  announcement: () => t.courses.calendar.announcement,
  event: () => t.courses.calendar.event,
}
const legend = computed<CalendarKind[]>(() => [
  'lesson',
  ...(duesShown.value && reminder.value?.enabled ? (['dues'] as const) : []),
  'announcement',
  ...(spaceShown.value ? (['event'] as const) : []),
])

const dayItems = computed(() => items.value.get(selected.value) ?? [])
function detail(it: CalendarItem): string {
  if (it.kind === 'lesson') return `${it.time} – ${it.endTime}`
  if (it.kind === 'dues') return it.dues === 'first' ? t.courses.calendar.duesFirstLong : it.dues === 'last' ? t.courses.calendar.duesLastLong : t.courses.calendar.duesInsideLong
  if (it.kind === 'event') return [it.endTime ? `${it.time} – ${it.endTime}` : it.time, it.place].filter(Boolean).join(' · ')
  return it.time ? t.courses.calendar.postedAt(it.time) : ''
}
const dayLabel = (date: string): string => `${formatDay(date)}${(items.value.get(date) ?? []).length ? `, ${t.courses.calendar.itemCount((items.value.get(date) ?? []).length)}` : ''}`
</script>

<template>
  <section class="cal" aria-labelledby="cal-title">
    <div class="head">
      <h2 id="cal-title">{{ title }}</h2>
      <div class="nav">
        <button type="button" class="btn secondary" data-test="today" @click="goToday">{{ t.courses.calendar.today }}</button>
        <button type="button" class="btn quiet icon" :aria-label="t.courses.calendar.prev" data-test="prev" @click="move(-1)"><AppIcon name="chevron-left" /></button>
        <button type="button" class="btn quiet icon" :aria-label="t.courses.calendar.next" data-test="next" @click="move(1)"><AppIcon name="chevron-right" /></button>
      </div>
    </div>

    <ul class="legend" :aria-label="t.courses.calendar.legend">
      <li v-for="k in legend" :key="k" :class="`k-${k}`">{{ KIND_LABEL[k]() }}</li>
    </ul>

    <div class="surface cal-card">
      <SkeletonRows v-if="state === 'loading'" :rows="5" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load()" />
      <template v-else>
        <div class="grid" role="grid" :aria-label="title">
          <div v-for="w in t.picker.weekdays" :key="w" class="wd" role="columnheader">{{ w }}</div>
          <button
            v-for="d in cells"
            :key="d"
            type="button"
            role="gridcell"
            :class="['day', { out: !d.startsWith(prefix), today: d === today, sel: d === selected, dues: inDues(d) }]"
            :aria-label="dayLabel(d)"
            :aria-selected="d === selected"
            :data-test="`day-${d}`"
            @click="pick(d)"
          >
            <span class="num">{{ Number(d.slice(8)) }}</span>
            <span v-for="(it, i) in lines(d).slice(0, MAX_LINES)" :key="i" :class="['line', `k-${it.kind}`]">{{ chip(it) }}</span>
            <span v-if="lines(d).length > MAX_LINES" class="more">{{ t.courses.calendar.more(lines(d).length - MAX_LINES) }}</span>
          </button>
        </div>

        <div class="list" aria-live="polite">
          <h3>{{ formatDay(selected) }}</h3>
          <p v-if="dayItems.length === 0" class="none" data-test="day-empty">{{ t.courses.calendar.nothing }}</p>
          <ul v-else class="items" data-test="day-items">
            <li v-for="(it, i) in dayItems" :key="i" :class="['item', `k-${it.kind}`]">
              <span class="kind">{{ KIND_LABEL[it.kind]() }}</span>
              <span class="what">{{ it.kind === 'lesson' || it.kind === 'dues' ? detail(it) : it.title }}</span>
              <span v-if="it.kind === 'announcement' || it.kind === 'event'" class="when">{{ detail(it) }}</span>
            </li>
          </ul>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
/* every kind in its type colour, as a soft tint with ink text: never a dot */
.k-lesson { --kc: var(--d3-type-education); }
.k-dues { --kc: var(--d3-type-crafts); }
.k-announcement { --kc: var(--d3-type-music); }
.k-event { --kc: var(--d3-type-sports); }

.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); margin-bottom: var(--s3); }
.head h2 { margin: 0; font-size: var(--fs-item); }
.nav { display: flex; align-items: center; gap: var(--s2); margin-left: auto; }

.legend { display: flex; flex-wrap: wrap; gap: var(--s2); list-style: none; margin: 0 0 var(--s3); padding: 0; }
.legend li { padding: var(--s1) var(--s3); border-radius: var(--radius); background: color-mix(in srgb, var(--kc) 22%, transparent); color: var(--ink); font-size: var(--fs-small); font-weight: var(--fw-label); }

.cal-card { padding: var(--s4); border-radius: var(--radius-card); }
.grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--s1); }
.wd { padding: var(--s1) var(--s2); color: var(--muted); font-size: var(--fs-small); font-weight: var(--fw-label); }
.day {
  display: flex; flex-direction: column; align-items: stretch; gap: 1px; min-width: 0; min-height: var(--h-cal-day);
  padding: var(--s2); border: 1px solid transparent; border-radius: var(--radius);
  background: var(--inset-bg); color: var(--ink); font: inherit; text-align: start; cursor: pointer;
}
.day:hover { background: var(--d3-field-hover); }
.day.dues { background: color-mix(in srgb, var(--d3-type-crafts) 12%, var(--inset-bg)); }
.day.out { opacity: 0.45; }
.day.sel { border-color: var(--d3-action); }
.day:focus-visible { outline: var(--ring) solid var(--d3-focus); outline-offset: var(--ring-offset); }
.num { font-size: var(--fs-small); font-weight: var(--fw-label); color: var(--muted); }
.day.today .num { color: var(--d3-action); font-weight: var(--fw-strong); }
.line {
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  padding: 1px var(--s1); border-radius: var(--radius);
  background: color-mix(in srgb, var(--kc) 22%, transparent); font-size: var(--fs-small); line-height: 1.35;
}
.more { font-size: var(--fs-small); color: var(--muted); }

.list { margin-top: var(--s4); }
.list h3 { margin: 0 0 var(--s2); font-size: var(--fs-item); }
.none { margin: 0; color: var(--muted); }
.items { display: flex; flex-direction: column; gap: var(--s1); list-style: none; margin: 0; padding: 0; }
.item { display: grid; grid-template-columns: var(--w-cal-kind) minmax(0, 1fr) auto; align-items: center; gap: var(--s3); padding: var(--s2) var(--s3); border-radius: var(--radius); background: color-mix(in srgb, var(--kc) 14%, var(--inset-bg)); }
.item .kind { font-weight: var(--fw-label); }
.item .when { color: var(--muted); font-size: var(--fs-small); }

@media (max-width: 599px) {
  .day { min-height: var(--h-cal-day-s); padding: var(--s1); }
  /* on a phone the day shows only its colours; the list under the month has the words */
  .line { height: var(--s1); padding: 0; font-size: 0; }
  .more { display: none; }
  .item { grid-template-columns: minmax(0, 1fr); gap: 1px; }
}
</style>
