<script setup lang="ts">
/**
 * Kurs alanı (docs/tabs/my-courses.md section 2, API doc 20), Design 3.0 (route meta design3): a navy band with the course, tabs under it
 * (Program, Yoklama, Aidat, Duyurular, Etkinlikler; the view is in the address: ?view=attendance|dues|announcements|events, no view = Program),
 * and a sticky side card with "Mesaj gönder" and "Kurstan ayrıl".
 *  - Program: the course's weekly lessons (public course: schedule, startDate, endDate) and its events in a Monday to Sunday table; the week is in the
 *    address (?week=yyyy-MM-dd, the Monday), no week = this week (Istanbul time). Past lessons carry a small present / absent dot when attendance has that day.
 *  - Yoklama / Aidat: the account's own students' attendance and dues (read only; the kurum records payments, Kursbul takes none).
 *  - Duyurular / Etkinlikler: the lists, page by page. Lists never mark anything, so after a page of items is shown each item is marked read once
 *    (fire and forget, never twice for the same id in this page view).
 * The title links to the public course page, the kurum name to the public kurum page.
 * Later tabs are added to VIEWS and the tab list below.
 */
import { periodWords } from '@/panel/duesPeriod'
import CourtLines from '@/components/ui/CourtLines.vue'
import BackLink from '@/components/ui/BackLink.vue'
import { LIST_SIZE } from '@/pageSize'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { applicationApi } from '@/api/applications'
import { searchApi } from '@/api/search'
import { spaceMemberApi } from '@/api/courseSpace'
import type { Announcement, CourseAttendance, CourseDues, CourseEvent, DuesBilling, MyCourse } from '@/api/courseSpace'
import type { PublicCourse } from '@/api/types'
import MessageEntry from '@/components/entry/MessageEntry.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FilterBar from '@/components/panel/FilterBar.vue'
import NavLink from '@/components/ui/NavLink.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { setFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { applicationErrorMessage } from '@/applications/display'
import { formatDay, formatLira, formatMonth } from '@/format'
import { agesText } from '@/search/courseText'
import { externalUrl } from '@/search/safeLink'
import { formatEventRange, formatIstanbulDate, isForOther, personName } from '@/space/display'
import { addWeeks, daysOfWeek, isBetween, isIsoDate, istanbulDay, istanbulTime, istanbulToday, mondayOf, weekdayOf } from '@/space/week'
import { errorMessage, lang, t } from '@/i18n'

const PAGE_SIZE = LIST_SIZE
const VIEWS = ['program', 'attendance', 'dues', 'announcements', 'events'] as const
type View = (typeof VIEWS)[number]

const route = useRoute()
const router = useRouter()
const { notice, show, clear, focusTitle } = useNotice()

const courseId = computed(() => String(route.params.courseId ?? ''))
const view = computed<View>(() => VIEWS.find((v) => v === route.query.view) ?? 'program')
/** Phone: the tabs are one scrollable line; the current one is scrolled into view (also once the page has loaded and drawn them) */
const seg = ref<HTMLElement | null>(null)
watch([seg, view], () => {
  seg.value?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
}, { flush: 'post' })
const isList = computed(() => view.value === 'announcements' || view.value === 'events')
const past = computed(() => view.value === 'events' && route.query.past === '1')
const locale = computed(() => (lang.value === 'en' ? 'en-GB' : 'tr-TR'))

/** The accepted rows of this course (one per person; two when a parent has two children in it). */
const rows = ref<MyCourse[]>([])
const head = ref<'loading' | 'ready' | 'notfound' | 'error'>('loading')
const headError = ref<string | null>(null)
let headToken = 0

usePageTitle(() => rows.value[0]?.courseName ?? t.pages.myCourses)

async function loadHead(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId) return
  const mine = ++headToken
  head.value = 'loading'
  try {
    const res = await spaceMemberApi.myCourses(accountId, { page: 0, size: 100 })
    if (mine !== headToken) return
    rows.value = res.items.filter((r) => r.courseId === courseId.value)
    head.value = rows.value.length ? 'ready' : 'notfound'
  } catch (e) {
    if (mine !== headToken) return
    headError.value = errorMessage(e)
    head.value = 'error'
  }
}

// ---- the lists (announcements or events), page by page ----
const announcements = ref<Announcement[]>([])
const events = ref<CourseEvent[]>([])
const page = ref(0)
const totalPages = ref(0)
const list = ref<'loading' | 'ready' | 'error'>('loading')
const listError = ref<string | null>(null)
const more = ref(false)
let listToken = 0

/** Ids already marked in this page view, so an item is never sent twice (tabs and "more" do not repeat it). */
const marked = new Set<string>()

function markRead(kind: 'a' | 'e', ids: string[]): void {
  const accountId = session.state.accountId
  if (!accountId) return
  for (const id of ids) {
    const key = `${kind}:${id}`
    if (marked.has(key)) continue
    marked.add(key)
    void (async () => {
      try {
        if (kind === 'a') await spaceMemberApi.markAnnouncementRead(accountId, courseId.value, id)
        else await spaceMemberApi.markEventRead(accountId, courseId.value, id)
      } catch {
        // a missed mark is harmless; nothing to tell the person
      }
    })()
  }
}

async function loadList(next: boolean): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId || head.value !== 'ready' || !isList.value) return
  const mine = ++listToken
  const wanted = next ? page.value + 1 : 0
  if (next) more.value = true
  else {
    list.value = 'loading'
    announcements.value = []
    events.value = []
  }
  try {
    const p = { page: wanted, size: PAGE_SIZE }
    if (view.value === 'announcements') {
      const res = await spaceMemberApi.announcements(accountId, courseId.value, p)
      if (mine !== listToken) return
      announcements.value = next ? [...announcements.value, ...res.items] : res.items
      totalPages.value = res.totalPages
      markRead('a', res.items.map((x) => x.id))
    } else {
      const res = await spaceMemberApi.events(accountId, courseId.value, past.value, p)
      if (mine !== listToken) return
      events.value = next ? [...events.value, ...res.items] : res.items
      totalPages.value = res.totalPages
      markRead('e', res.items.map((x) => x.id))
    }
    page.value = wanted
    list.value = 'ready'
  } catch (e) {
    if (mine !== listToken) return
    if (next) show('error', errorMessage(e))
    else {
      listError.value = errorMessage(e)
      list.value = 'error'
    }
  } finally {
    if (mine === listToken) more.value = false
  }
}

watch(courseId, () => {
  marked.clear()
  void loadHead()
}, { immediate: true })
watch([() => head.value, view, past], () => void loadList(false), { immediate: true })

const hasMore = computed(() => page.value + 1 < totalPages.value)
const emptyText = computed(() => {
  if (view.value === 'announcements') return t.myCourses.noAnnouncements
  return past.value ? t.myCourses.noPast : t.myCourses.noUpcoming
})
const isEmpty = computed(() => (view.value === 'announcements' ? announcements.value.length === 0 : events.value.length === 0))

/** The address of a tab; Program (the default) has no view in it. */
const to = (v: View, isPast = false) => {
  const query: Record<string, string> = {}
  if (v !== 'program') query.view = v
  if (v === 'events' && isPast) query.past = '1'
  return { path: route.path, query }
}

// ---- the public course: kurum link, who it is for, the weekly lessons ----
const pub = ref<PublicCourse | null>(null)
const pubState = ref<'loading' | 'ready' | 'error'>('loading')
async function loadPublic(): Promise<void> {
  const id = courseId.value
  pubState.value = 'loading'
  pub.value = null
  try {
    const c = await searchApi.course(id)
    if (courseId.value !== id) return
    pub.value = c
    pubState.value = 'ready'
  } catch {
    if (courseId.value === id) pubState.value = 'error'
  }
}

// ---- the events placed on the week (upcoming and past, one read each; a bonus: without them the table still shows the lessons) ----
const weekEvents = ref<CourseEvent[]>([])
async function loadWeekEvents(): Promise<void> {
  const accountId = session.state.accountId
  const id = courseId.value
  if (!accountId) return
  try {
    const p = { page: 0, size: 100 }
    const [up, old] = await Promise.all([spaceMemberApi.events(accountId, id, false, p), spaceMemberApi.events(accountId, id, true, p)])
    if (courseId.value !== id) return
    const seen = new Set<string>()
    weekEvents.value = [...up.items, ...old.items].filter((e) => !seen.has(e.id) && seen.add(e.id))
  } catch {
    if (courseId.value === id) weekEvents.value = []
  }
}

// ---- attendance (the Program table marks past lessons with it, Yoklama lists it): read once per course ----
const att = ref<CourseAttendance | null>(null)
const attState = ref<'loading' | 'ready' | 'error'>('loading')
const attError = ref<string | null>(null)
async function loadAttendance(): Promise<void> {
  const accountId = session.state.accountId
  const id = courseId.value
  if (!accountId) return
  attState.value = 'loading'
  try {
    const res = await spaceMemberApi.attendance(accountId, id)
    if (courseId.value !== id) return
    att.value = res
    attState.value = 'ready'
  } catch (e) {
    if (courseId.value !== id) return
    attError.value = errorMessage(e)
    attState.value = 'error'
  }
}

// ---- dues: read when the tab is opened ----
const dues = ref<CourseDues | null>(null)
const duesState = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const duesError = ref<string | null>(null)
async function loadDues(): Promise<void> {
  const accountId = session.state.accountId
  const id = courseId.value
  if (!accountId) return
  duesState.value = 'loading'
  try {
    const res = await spaceMemberApi.dues(accountId, id)
    if (courseId.value !== id) return
    dues.value = res
    duesState.value = 'ready'
  } catch (e) {
    if (courseId.value !== id) return
    duesError.value = errorMessage(e)
    duesState.value = 'error'
  }
}

watch(() => [head.value, courseId.value] as const, ([h]) => {
  pub.value = null
  att.value = null
  dues.value = null
  duesState.value = 'idle'
  weekEvents.value = []
  if (h !== 'ready') return
  void loadPublic()
  void loadWeekEvents()
  void loadAttendance()
}, { immediate: true })
watch([() => head.value, view, duesState], () => {
  if (head.value === 'ready' && view.value === 'dues' && duesState.value === 'idle') void loadDues()
}, { immediate: true })

const providerId = computed(() => rows.value[0]?.providerId || pub.value?.provider?.id || null)

// ---- leave ----
const confirm = ref(false)
const busy = ref(false)
const who = ref('')

/** Only application rows can be left from here; enrolment rows (kurum or join code) have no API for it. A row without source is an application. */
const leavable = computed(() => rows.value.filter((r) => r.source !== 'ENROLMENT' && r.applicationId !== null))
const hasEnrolment = computed(() => rows.value.some((r) => r.source === 'ENROLMENT'))

function openLeave(): void {
  clear()
  who.value = leavable.value[0]?.applicationId ?? ''
  confirm.value = true
}

async function leave(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId || !who.value || busy.value) return
  busy.value = true
  try {
    await applicationApi.leave(accountId, who.value)
    setFlash('courseLeft')
    confirm.value = false
    await router.push('/my-courses')
  } catch (e) {
    confirm.value = false
    show('error', applicationErrorMessage(e))
    await focusTitle()
  } finally {
    busy.value = false
  }
}

const courseName = computed(() => rows.value[0]?.courseName ?? '')
const whenItems = computed(() => [
  { to: to('events'), label: t.myCourses.upcoming, count: null, current: !past.value },
  { to: to('events', true), label: t.myCourses.past, count: null, current: past.value },
])
const rowLabel = (r: MyCourse): string => personName(r.applicantFirstName, r.applicantLastName)

// ---- the band ----
const TYPE_ICONS: Record<string, IconName> = { SPORTS: 'type-sports', ART: 'type-art', MUSIC: 'type-music', CRAFTS_HOBBIES: 'type-crafts', EDUCATION: 'type-education' }
const courseType = computed(() => rows.value[0]?.courseType ?? 'EDUCATION')
const typeIcon = computed<IconName>(() => TYPE_ICONS[courseType.value] ?? 'tag')
/** Who it is for: the ages, the format and the level in one line (the ages and the level come from the public course). */
/** "X için" when the course is taken by someone other than the account holder (as on Kurslarım and the Android app). */
const forWhom = computed(() => {
  const names = rows.value
    .filter((r) => isForOther(r, session.state.firstName, session.state.lastName))
    .map((r) => personName(r.applicantFirstName, r.applicantLastName))
  return names.length ? t.myCourses.forOther([...new Set(names)].join(', ')) : ''
})

const audience = computed(() => {
  const p = pub.value
  const parts: string[] = []
  if (p && p.type) parts.push(agesText(p))
  const format = rows.value[0]?.lessonFormat
  if (format) parts.push(t.courses.formats[format])
  if (p?.level) parts.push(t.courses.levels[p.level])
  return parts.filter(Boolean).join(', ')
})

// ---- Program: the week ----
const today = ref(istanbulToday())
const thisMonday = computed(() => mondayOf(today.value))
const monday = computed(() => {
  const w = typeof route.query.week === 'string' ? route.query.week : ''
  return isIsoDate(w) ? mondayOf(w) : thisMonday.value
})
const onThisWeek = computed(() => monday.value === thisMonday.value)

function goWeek(next: string): void {
  const query: Record<string, string> = {}
  if (next !== thisMonday.value) query.week = next
  void router.push({ path: route.path, query })
}

const utc = (iso: string): Date => new Date(`${iso.slice(0, 10)}T00:00:00Z`)
const dayHead = (iso: string): string => {
  const d = utc(iso)
  const wd = new Intl.DateTimeFormat(locale.value, { weekday: 'short', timeZone: 'UTC' }).format(d)
  const mo = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' }).format(d)
  return `${wd} ${d.getUTCDate()} ${mo}`
}
const weekRange = computed(() => {
  const days = daysOfWeek(monday.value)
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatRange(utc(days[0]!), utc(days[6]!))
})

/** The time sheet shows 08:00 to 20:00 every week; a block that starts earlier or ends later widens it to whole hours. */
const DAY_FROM = 8
const DAY_TO = 20
const toMin = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

interface Block { key: string; kind: 'lesson' | 'event'; time: string; title: string; mark: 'present' | 'absent' | null; start: number; end: number; lane: number; lanes: number }
interface DayCol { iso: string; head: string; today: boolean; blocks: Block[] }

/** Past days where attendance was taken: present when every student was present, absent when any was not. */
const attendanceByDay = computed(() => {
  const map = new Map<string, 'present' | 'absent'>()
  for (const s of att.value?.students ?? []) {
    for (const x of s.sessions) {
      const prev = map.get(x.heldDate)
      if (!x.present) map.set(x.heldDate, 'absent')
      else if (!prev) map.set(x.heldDate, 'present')
    }
  }
  return map
})

const slots = computed(() => (pub.value?.schedule ?? []).filter((s) => s.dayOfWeek >= 1 && s.dayOfWeek <= 7))

/** Blocks that overlap in time on one day sit side by side: each gets a lane, and every block of an overlapping group shares the group's lane count. */
function placeLanes(blocks: Block[]): Block[] {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || a.end - b.end)
  let group: Block[] = []
  let laneEnds: number[] = []
  let groupEnd = -1
  const close = (): void => {
    for (const b of group) b.lanes = laneEnds.length
    group = []
    laneEnds = []
  }
  for (const b of sorted) {
    if (group.length && b.start >= groupEnd) close()
    let lane = laneEnds.findIndex((e) => e <= b.start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = b.end
    b.lane = lane
    groupEnd = group.length ? Math.max(groupEnd, b.end) : b.end
    group.push(b)
  }
  close()
  return sorted
}

const week = computed<DayCol[]>(() => daysOfWeek(monday.value).map((iso) => {
  const lessons = slots.value
    .filter((s) => s.dayOfWeek === weekdayOf(iso) && isBetween(iso, pub.value?.startDate ?? null, pub.value?.endDate ?? null))
    .map<Block>((s) => ({
      key: `l-${s.startTime}`,
      kind: 'lesson',
      time: `${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}`,
      title: '',
      mark: iso <= today.value ? (attendanceByDay.value.get(iso) ?? null) : null,
      start: toMin(s.startTime),
      end: Math.max(toMin(s.endTime), toMin(s.startTime) + 15),
      lane: 0,
      lanes: 1,
    }))
  const evs = weekEvents.value
    .filter((e) => istanbulDay(e.startsAt) === iso)
    .map<Block>((e) => {
      const start = toMin(istanbulTime(e.startsAt))
      // an event with no end, or one that ends on another day, is drawn for an hour, or to midnight
      const sameDay = e.endsAt !== null && istanbulDay(e.endsAt) === iso
      const end = sameDay ? toMin(istanbulTime(e.endsAt as string)) : e.endsAt === null ? start + 60 : 24 * 60
      return { key: `e-${e.id}`, kind: 'event', time: istanbulTime(e.startsAt), title: e.title, mark: null, start, end: Math.min(Math.max(end, start + 15), 24 * 60), lane: 0, lanes: 1 }
    })
  return { iso, head: dayHead(iso), today: iso === today.value, blocks: placeLanes([...lessons, ...evs]) }
}))

const allBlocks = computed(() => week.value.flatMap((d) => d.blocks))
const fromHour = computed(() => Math.min(DAY_FROM, ...allBlocks.value.map((b) => Math.floor(b.start / 60))))
const toHour = computed(() => Math.max(DAY_TO, ...allBlocks.value.map((b) => Math.ceil(b.end / 60))))
const hours = computed(() => Array.from({ length: toHour.value - fromHour.value + 1 }, (_, i) => fromHour.value + i))
const hhmmLabel = (h: number): string => `${String(h).padStart(2, '0')}:00`
/** A block's place on the sheet, in hours from the top (the CSS multiplies by the hour height token). */
const blockStyle = (b: Block): Record<string, string> => ({
  '--from': String((b.start - fromHour.value * 60) / 60),
  '--span': String((b.end - b.start) / 60),
  '--lane': String(b.lane),
  '--lanes': String(b.lanes),
})
/** The thin line for the current time, in today's column, when it falls inside the shown hours. */
const nowMin = computed(() => toMin(istanbulTime(new Date().toISOString())))
const nowStyle = computed<Record<string, string> | null>(() => {
  const m = nowMin.value
  if (m < fromHour.value * 60 || m > toHour.value * 60) return null
  return { '--from': String((m - fromHour.value * 60) / 60) }
})
const sheetStyle = computed<Record<string, string>>(() => ({ '--hours': String(toHour.value - fromHour.value) }))

const blockLabel = (b: Block): string => (b.kind === 'lesson' ? t.myCourses.lessonBlock(b.time) : t.myCourses.eventBlock(b.title, b.time))
const markLabel = (m: 'present' | 'absent'): string => (m === 'present' ? t.myCourses.dayPresent : t.myCourses.dayAbsent)

// ---- Yoklama ----
const students = computed(() => att.value?.students ?? [])
const percent = (present: number, count: number): number => (count > 0 ? Math.round((present / count) * 100) : 0)
const sessionTime = (heldTime: string): string => heldTime.slice(0, 5)

// ---- Aidat ----
/** A day without the year: "10 Aralık". */
function shortDay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return ''
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long' }).format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
}
function periodText(b: DuesBilling | null, start: string | null, end: string | null, label: string | null = null): string {
  if (!start) return label ?? ''
  if (b === 'PER_TERM') return periodWords(b, start, label, end)
  if (label) return label
  if (b === 'MONTHLY') return formatMonth(start)
  if (b === 'YEARLY') return start.slice(0, 4)
  return end && end !== start ? `${formatDay(start.slice(0, 10))} – ${formatDay(end.slice(0, 10))}` : formatDay(start.slice(0, 10))
}
const billingWord = computed(() => (dues.value?.billingPeriod ? (t.courses.billings[dues.value.billingPeriod] ?? '') : ''))
const periodLine = computed(() => {
  const d = dues.value
  if (!d || d.courseFree) return ''
  return [billingWord.value, d.priceAmount !== null ? formatLira(d.priceAmount) : ''].filter(Boolean).join(', ')
})
const reminderLine = computed(() => {
  const r = dues.value?.reminder
  if (!r || !r.enabled || dues.value?.billingPeriod !== 'MONTHLY' || r.startDay === null || r.endDay === null) return ''
  return t.myCourses.duesReminder(r.startDay, r.endDay)
})
const showDueList = computed(() => dues.value?.billingPeriod !== 'PER_TERM' && dues.value?.billingPeriod !== 'PER_SESSION')

// ---- the events list: a navy date block ----
function dateBlock(iso: string): { day: string; month: string } {
  const key = istanbulDay(iso)
  if (!key) return { day: '', month: '' }
  return { day: String(Number(key.slice(8))), month: new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' }).format(utc(key)) }
}
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap">
        <BackLink to="/my-courses" :label="t.myCourses.back" class="back" />
        <header v-if="head === 'ready'" class="top">
          <!-- Which page this is (owner 2026-12-23): "Kurs alanı" is the main title, then the course name, then the kurum -->
          <h1 class="space-label" data-test="space-label">{{ t.myCourses.spaceLabel }}</h1>
          <h2 class="course-name"><RouterLink :to="`/courses/${encodeURIComponent(courseId)}`" class="name-link" data-test="course-link">{{ courseName }}</RouterLink></h2>
          <p class="by">
            <RouterLink v-if="providerId" :to="`/providers/${encodeURIComponent(providerId)}`" class="name-link provider" data-test="provider-link">{{ rows[0]?.providerName }}</RouterLink>
            <span v-else class="provider">{{ rows[0]?.providerName }}</span>
          </p>
          <p v-if="forWhom" class="for-whom" data-test="for-whom">{{ forWhom }}</p>
          <p class="chips type-row">
            <span :class="['type-pill', `type-${courseType.toLowerCase()}`]" data-test="type-pill"><AppIcon :name="typeIcon" />{{ t.courses.types[courseType] }}</span>
          </p>
          <p v-if="audience" class="audience" data-test="audience">{{ audience }}</p>
        </header>
      </div>
    </div>

    <div class="wrap content">
      <div v-if="head !== 'ready'" class="pane">
        <SkeletonRows v-if="head === 'loading'" :rows="4" />
        <ErrorState v-else-if="head === 'error'" :message="headError" @retry="loadHead" />
        <EmptyState v-else :title="t.myCourses.notFoundTitle" :text="t.myCourses.notFoundText" :level="1" data-test="notfound">
          <RouterLink to="/my-courses" class="btn">{{ t.myCourses.back }}</RouterLink>
        </EmptyState>
      </div>

      <article v-else class="layout">
        <div class="main">
          <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

          <nav class="switches" :aria-label="t.myCourses.viewLabel">
            <div ref="seg" class="seg">
              <NavLink :to="to('program')" :current="view === 'program'" data-test="tab-program">{{ t.myCourses.tabProgram }}</NavLink>
              <NavLink :to="to('attendance')" :current="view === 'attendance'" data-test="tab-attendance">{{ t.myCourses.tabAttendance }}</NavLink>
              <NavLink :to="to('dues')" :current="view === 'dues'" data-test="tab-dues">{{ t.myCourses.tabDues }}</NavLink>
              <NavLink :to="to('announcements')" :current="view === 'announcements'" data-test="tab-announcements">{{ t.myCourses.announcements }}</NavLink>
              <NavLink :to="to('events')" :current="view === 'events'" data-test="tab-events">{{ t.myCourses.events }}</NavLink>
            </div>
          </nav>
          <!-- Yaklaşan / Geçmiş: filter chips (as on Başvurularım) under the tabs, inside the events section; never a second segmented control -->
          <FilterBar v-if="view === 'events'" class="when-bar" :items="whenItems" :label="t.myCourses.whenLabel" data-test="when" />

          <!-- Program: the week -->
          <section v-if="view === 'program'" class="pane" :aria-label="t.myCourses.weekLabel" data-test="program">
            <SkeletonRows v-if="pubState === 'loading'" :rows="4" />
            <ErrorState v-else-if="pubState === 'error'" :message="null" @retry="loadPublic" />
            <template v-else>
              <div class="week-nav">
                <button type="button" class="step" :aria-label="t.myCourses.weekPrev" data-test="week-prev" @click="goWeek(addWeeks(monday, -1))"><AppIcon name="chevron-left" /></button>
                <p class="week-range" aria-live="polite" data-test="week-range">{{ weekRange }}</p>
                <button type="button" class="step" :aria-label="t.myCourses.weekNext" data-test="week-next" @click="goWeek(addWeeks(monday, 1))"><AppIcon name="chevron-right" /></button>
                <button v-if="!onThisWeek" type="button" class="now" data-test="week-today" @click="goWeek(thisMonday)">{{ t.myCourses.thisWeek }}</button>
              </div>
              <!-- what the colours and marks mean (owner: "blue is etkinlik, yellow is ders, so they can understand") -->
              <ul class="legend" :aria-label="t.myCourses.legendLabel" data-test="legend">
                <li><span :class="['swatch', 'lesson', `type-${courseType.toLowerCase()}`]" aria-hidden="true" />{{ t.myCourses.legendLesson }}</li>
                <li><span class="swatch event" aria-hidden="true" />{{ t.myCourses.legendEvent }}</li>
                <li><span class="mark-key present" aria-hidden="true"><AppIcon name="check" /></span>{{ t.myCourses.dayPresent }}</li>
                <li><span class="mark-key absent" aria-hidden="true"><AppIcon name="close" /></span>{{ t.myCourses.dayAbsent }}</li>
              </ul>
              <p v-if="slots.length === 0" class="muted note" data-test="no-schedule">{{ t.myCourses.noSchedule }}</p>

              <!-- wide: a time sheet, hour lines and the seven days; a block sits at its start time and is as tall as the lesson is long -->
              <div class="sheet" :style="sheetStyle" data-test="week-grid">
                <div class="time-col" aria-hidden="true">
                  <span class="day-head ghost">&nbsp;</span>
                  <div class="track"><span v-for="(h, i) in hours" :key="h" class="hour" :style="{ '--from': String(i) }" data-test="hour-label">{{ hhmmLabel(h) }}</span></div>
                </div>
                <div v-for="d in week" :key="d.iso" :class="['day-col', { today: d.today }]" :data-day="d.iso" data-test="day-col">
                  <h3 class="day-head">{{ d.head }}</h3>
                  <div class="track">
                    <div v-for="b in d.blocks" :key="b.key" :class="['block', b.kind, `type-${courseType.toLowerCase()}`]" :style="blockStyle(b)" :aria-label="blockLabel(b)" data-test="block">
                      <b class="time">{{ b.time }}</b>
                      <span v-if="b.title" class="ev">{{ b.title }}</span>
                      <span v-if="b.mark" :class="['mark', b.mark]" role="img" :aria-label="markLabel(b.mark)" :title="markLabel(b.mark)" data-test="mark"><AppIcon :name="b.mark === 'absent' ? 'close' : 'check'" /></span>
                    </div>
                    <span v-if="d.today && nowStyle" class="now-line" :style="nowStyle" aria-hidden="true" data-test="now-line" />
                  </div>
                </div>
              </div>
              <!-- phones: the seven days one under the other -->
              <ol class="week-list" data-test="week-list">
                <li v-for="d in week" :key="d.iso" :class="['day-row', { today: d.today }]" data-test="day-row">
                  <h3 class="day-head">{{ d.head }}</h3>
                  <ul v-if="d.blocks.length" class="blocks">
                    <li v-for="b in d.blocks" :key="b.key" :class="['block', 'in-list', b.kind, `type-${courseType.toLowerCase()}`]" :aria-label="blockLabel(b)">
                      <b class="time">{{ b.time }}</b>
                      <span v-if="b.title" class="ev">{{ b.title }}</span>
                      <span v-if="b.mark" :class="['mark-pill', b.mark]"><AppIcon :name="b.mark === 'absent' ? 'close' : 'check'" />{{ markLabel(b.mark) }}</span>
                    </li>
                  </ul>
                  <p v-else class="muted none">{{ t.myCourses.noLessonsDay }}</p>
                </li>
              </ol>
            </template>
          </section>

          <!-- Yoklama -->
          <template v-else-if="view === 'attendance'">
            <div v-if="attState === 'loading'" class="pane"><SkeletonRows :rows="3" /></div>
            <div v-else-if="attState === 'error'" class="pane"><ErrorState :message="attError" @retry="loadAttendance" /></div>
            <div v-else-if="students.length === 0" class="pane"><p class="muted" data-test="no-student">{{ t.myCourses.noStudent }}</p></div>
            <template v-else>
            <section v-for="s in students" :key="s.studentId" class="pane" data-test="attendance">
              <h2 v-if="students.length > 1" class="h" data-test="student-name">{{ personName(s.firstName, s.lastName) }}</h2>
              <h2 v-else class="h">{{ t.myCourses.attSessions }}</h2>
              <p v-if="s.sessions.length === 0" class="muted" data-test="attendance-empty">{{ t.myCourses.attendanceNone }}</p>
              <template v-else>
                <p class="summary" data-test="att-summary">
                  <span class="pill ok">{{ t.myCourses.attPresentCount(s.summary.presentCount) }}</span>
                  <span class="pill bad">{{ t.myCourses.attAbsentCount(s.summary.absentCount) }}</span>
                  <b class="rate">{{ t.myCourses.attRate(percent(s.summary.presentCount, s.summary.sessionCount)) }}</b>
                </p>
                <div class="meter" role="img" :aria-label="t.myCourses.attRate(percent(s.summary.presentCount, s.summary.sessionCount))"><span class="fill" :style="{ width: `${percent(s.summary.presentCount, s.summary.sessionCount)}%` }" /></div>
                <ul class="rows">
                  <li v-for="x in s.sessions" :key="x.sessionId" class="row" data-test="att-session">
                    <span class="row-main">{{ formatDay(x.heldDate) }} <span class="muted">{{ sessionTime(x.heldTime) }}</span></span>
                    <span :class="['pill', x.present ? 'ok' : 'bad']">{{ x.present ? t.myCourses.present : t.myCourses.absent }}</span>
                  </li>
                </ul>
              </template>
            </section>
            </template>
          </template>

          <!-- Aidat -->
          <template v-else-if="view === 'dues'">
            <div v-if="duesState === 'idle' || duesState === 'loading'" class="pane"><SkeletonRows :rows="3" /></div>
            <div v-else-if="duesState === 'error'" class="pane"><ErrorState :message="duesError" @retry="loadDues" /></div>
            <template v-else-if="dues">
              <section class="pane" aria-labelledby="period-title" data-test="dues-period">
                <h2 id="period-title" class="h">{{ t.myCourses.duesPeriodTitle }}</h2>
                <p v-if="dues.courseFree" class="strong" data-test="dues-free">{{ t.myCourses.duesFree }}</p>
                <p v-else-if="periodLine" class="strong" data-test="dues-line">{{ periodLine }}</p>
                <p v-else class="muted">{{ t.myCourses.duesNoPrice }}</p>
                <p v-if="reminderLine" class="muted" data-test="dues-reminder">{{ reminderLine }}</p>
              </section>

              <p v-if="dues.students.length === 0" class="pane muted" data-test="no-student">{{ t.myCourses.noStudent }}</p>
              <template v-else>
                <section v-for="s in dues.students" :key="s.studentId" class="pane" data-test="dues-student">
                  <h2 v-if="dues.students.length > 1" class="h name" data-test="student-name">{{ personName(s.firstName, s.lastName) }}</h2>
                  <p v-if="s.paidUntil" class="paid-until" data-test="paid-until">{{ t.myCourses.duesPaidUntil(formatDay(s.paidUntil.slice(0, 10))) }}</p>

                  <template v-if="showDueList">
                    <h3 class="sub">{{ t.myCourses.duesDueTitle }}</h3>
                    <p v-if="s.due.length === 0" class="ok-note" data-test="due-none"><span class="pill ok">{{ t.myCourses.duesDueNone }}</span></p>
                    <ul v-else class="rows">
                      <li v-for="(x, i) in s.due" :key="i" :class="['row', 'due', { late: x.overdue }]" data-test="due">
                        <span class="row-main">
                          {{ periodText(dues.billingPeriod, x.periodStart, x.periodEnd) }}
                          <span v-if="x.dueDate" class="muted">{{ t.myCourses.duesDueBy(shortDay(x.dueDate)) }}</span>
                        </span>
                        <span class="amount">{{ formatLira(x.amount) }}</span>
                        <span v-if="x.overdue" class="pill bad" data-test="overdue">{{ t.myCourses.duesOverdue }}</span>
                      </li>
                    </ul>
                  </template>

                  <h3 class="sub">{{ t.myCourses.duesHistoryTitle }}</h3>
                  <p v-if="s.payments.length === 0" class="muted" data-test="payments-none">{{ t.myCourses.duesHistoryNone }}</p>
                  <ul v-else class="rows">
                    <li v-for="x in s.payments" :key="x.id" class="row" data-test="payment">
                      <span class="row-main">
                        {{ periodText(x.billingPeriod, x.periodStart, x.periodEnd, x.periodLabel) }}
                        <span class="muted">{{ t.myCourses.duesPaidOn(shortDay(x.paidOn)) }}</span>
                      </span>
                      <span class="amount">{{ formatLira(x.amount) }}</span>
                    </li>
                  </ul>
                </section>
                <p class="muted note-line" data-test="dues-note">{{ t.myCourses.duesNote }}</p>
              </template>
            </template>
          </template>

          <!-- Duyurular / Etkinlikler -->
          <template v-else>
            <div v-if="list === 'loading'" class="pane"><SkeletonRows :rows="3" /></div>
            <div v-else-if="list === 'error'" class="pane"><ErrorState :message="listError" @retry="loadList(false)" /></div>
            <div v-else-if="isEmpty" class="pane"><EmptyState :title="emptyText" data-test="empty" /></div>
            <template v-else>
              <ul v-if="view === 'announcements'" class="items" data-test="announcements">
                <li v-for="a in announcements" :key="a.id" class="item pane" data-test="announcement">
                  <p v-if="a.pinned" class="pin"><span class="pill warn" data-test="pinned"><span class="dot" aria-hidden="true" />{{ t.myCourses.pinned }}</span></p>
                  <h2>{{ a.title }}</h2>
                  <p class="body">{{ a.body }}</p>
                  <p class="muted">{{ formatIstanbulDate(a.createdAt) }}</p>
                </li>
              </ul>
              <ul v-else class="items" data-test="events">
                <li v-for="e in events" :key="e.id" class="item pane event" data-test="event">
                  <span class="date" aria-hidden="true"><b>{{ dateBlock(e.startsAt).day }}</b>{{ dateBlock(e.startsAt).month }}</span>
                  <div class="ev-text">
                    <h2>{{ e.title }}</h2>
                    <p class="when">{{ formatEventRange(e.startsAt, e.endsAt) }}</p>
                    <p v-if="e.place" class="muted">{{ t.myCourses.place(e.place) }}</p>
                    <p v-if="e.description" class="body">{{ e.description }}</p>
                    <p v-if="externalUrl(e.linkUrl)" class="link">
                      <a :href="externalUrl(e.linkUrl) ?? undefined" target="_blank" rel="noopener noreferrer" data-test="event-link">{{ t.myCourses.openLink }}</a>
                    </p>
                  </div>
                </li>
              </ul>
              <p v-if="hasMore" class="more">
                <button type="button" class="btn secondary" :disabled="more" data-test="more" @click="loadList(true)">{{ t.myCourses.more }}</button>
              </p>
            </template>
          </template>
        </div>

        <aside class="side">
          <section class="pane side-card" aria-labelledby="space-act-title" data-test="side">
            <h2 id="space-act-title" class="side-h">{{ t.appView.actions }}</h2>
            <div class="acts"><MessageEntry :course-id="courseId" icon /></div>
            <div v-if="leavable.length" class="act-list">
              <button type="button" class="btn quiet" :disabled="busy" data-test="leave" @click="openLeave"><AppIcon name="leave" />{{ t.myApps.leave }}</button>
            </div>
            <p v-if="hasEnrolment" class="muted leave-note" data-test="leave-contact">{{ t.myCourses.leaveContact }}</p>
          </section>
        </aside>

        <ConfirmDialog
          :open="confirm"
          :title="t.myApps.leaveTitle"
          :text="t.myApps.leaveText(courseName)"
          :confirm-label="t.myApps.leaveConfirm"
          :busy="busy"
          @confirm="leave"
          @cancel="confirm = false"
        >
          <fieldset v-if="leavable.length > 1" class="who" data-test="who">
            <legend>{{ t.myCourses.leaveWho }}</legend>
            <label v-for="r in leavable" :key="r.applicationId ?? ''" class="check">
              <input v-model="who" type="radio" name="leave-who" :value="r.applicationId ?? ''" />
              <span>{{ rowLabel(r) }}</span>
            </label>
          </fieldset>
        </ConfirmDialog>
      </article>
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding-bottom: var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.back { margin-top: var(--s4); }
.band :deep(.back), .band :deep(.back a) { color: var(--d3-on-band); font-weight: 700; }
.top { margin-top: var(--s3); }
.space-label { margin: 0 0 var(--s4); }
.chips { margin: 0 0 var(--s3); }
.type-row { margin: var(--s3) 0 0; }
.for-whom { margin: var(--s2) 0 0; font-weight: 700; color: var(--d3-on-band); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
.type-pill { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--s6); padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--c, var(--d3-action)); color: var(--d3-on-type); font-weight: 800; }
h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); overflow-wrap: anywhere; }
/* the course name: second, under "Kurs alanı" */
.course-name { margin: 0; font-size: var(--d3-fs-space-course); font-weight: 900; line-height: 1.1; color: var(--d3-on-band); overflow-wrap: anywhere; }
.name-link { color: inherit; text-decoration: none; }
.name-link:hover { color: inherit; text-decoration: underline; text-decoration-thickness: var(--s1); }
.by { margin: var(--s4) 0 0; font-weight: 800; }
.provider { color: var(--d3-on-band); overflow-wrap: anywhere; }
.audience { margin: var(--s2) 0 0; color: var(--d3-on-band-soft); }

.content { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); align-items: start; }
.main { display: grid; gap: var(--s4); min-width: 0; align-content: start; }
.main :deep(.page-message:empty) { display: none; }
.side { min-width: 0; }
.pane { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.pane p { margin: 0; }
.h { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: -0.025em; }
.h::before { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--d3-action); }
.sub { margin: var(--s4) 0 var(--s3); font-size: var(--d3-fs-lead); font-weight: 900; }
.strong { font-weight: 800; font-size: var(--d3-fs-lead); }

/* tabs: pills, the chosen one blue */
.switches { display: block; }
/* Yaklaşan / Geçmiş: a small two-part switch on the right above the list, so it reads as part of Etkinlikler and not as a second row of tabs (owner, 2026-12-19) */
.when-bar.when-bar { display: flex; justify-content: flex-end; margin: var(--s5) 0 var(--s3); }
.when-bar :deep(ul) { display: inline-flex; gap: 0; margin: 0; padding: var(--s1); list-style: none; border: 0; border-radius: var(--radius-pill); background: var(--surface); }
.when-bar :deep(a) { display: inline-flex; align-items: center; min-height: var(--s6); padding: 0 var(--s4); border: 0; border-radius: var(--radius-pill); background: transparent; color: var(--muted); font-size: var(--fs-small); font-weight: 700; text-decoration: none; }
.when-bar :deep(a:hover) { background: var(--d3-field-hover); color: var(--ink); }
.when-bar :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); }
.seg { display: flex; flex-wrap: wrap; gap: var(--s2); }
.seg :deep(a) { display: inline-flex; align-items: center; min-height: var(--d3-h-seg); padding: 0 var(--s4); border-radius: var(--radius-pill); background: var(--surface); color: var(--ink); font-weight: 700; text-decoration: none; }
.seg :deep(a:hover) { background: var(--d3-field-hover); color: var(--ink); }
.seg :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); }

/* Program: week switch */
.week-nav { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); margin-bottom: var(--s4); }
.week-range { flex: 1 1 auto; text-align: center; font-weight: 900; font-size: var(--d3-fs-lead); }
.step { display: inline-grid; place-items: center; width: var(--target); height: var(--target); padding: 0; border: 0; border-radius: 50%; background: var(--field); color: var(--ink); cursor: pointer; }
.step:hover { background: var(--d3-field-hover); }
.now { min-height: var(--d3-h-seg); padding: 0 var(--s4); border: 0; border-radius: var(--radius-pill); background: var(--d3-action-soft); color: var(--d3-link); font: inherit; font-weight: 800; cursor: pointer; }
.now:hover { background: var(--d3-action-soft-hover); }
.note { margin-bottom: var(--s3); }

/* defaults; the page sets the real values inline (hours from the top, hours long, lane of lanes) */
.sheet { --hours: 12; }
.hour, .track .block, .now-line { --from: 0; --span: 1; --lane: 0; --lanes: 1; }
.sheet { display: grid; grid-template-columns: var(--d3-w-hours) repeat(7, minmax(0, 1fr)); gap: 0 var(--s1); } /* the hour labels sit in their own fixed column, never over Monday */
.week-list { display: none; margin: 0; padding: 0; list-style: none; }
.time-col, .day-col { min-width: 0; }
.day-col.today, .day-row.today { background: var(--d3-action-soft); border-radius: var(--d3-radius-control); }
.day-row { min-width: 0; padding: var(--s2); border-radius: var(--d3-radius-control); background: var(--field); }
.day-row.today { background: var(--d3-action-soft); }
.day-head { margin: 0; padding: var(--s2) var(--s1); border-radius: var(--radius-pill); font-size: var(--fs-small); font-weight: 800; text-align: center; white-space: nowrap; }
.sheet .day-head { position: sticky; top: 0; z-index: 2; background: var(--surface); }
.sheet .today .day-head { background: var(--d3-action); color: var(--d3-on-action); }
.ghost { display: block; visibility: hidden; } /* as tall as the day headers, so the hour lines line up */
.track { position: relative; margin-block: var(--d3-h-hour-pad); height: calc(var(--d3-h-hour) * var(--hours)); background-image: repeating-linear-gradient(to bottom, var(--d3-field-hover) 0 1px, transparent 1px var(--d3-h-hour)); }
.time-col .track { background: none; }
.hour { position: absolute; inset-inline: 0; top: calc(var(--d3-h-hour) * var(--from)); padding-inline-end: var(--s2); transform: translateY(-50%); color: var(--muted); font-size: var(--fs-small); text-align: end; }
.blocks { display: grid; gap: var(--s2); margin: 0; padding: 0; list-style: none; }
.block { display: grid; align-content: start; gap: var(--s1); min-width: 0; padding: var(--s1) var(--s2); border-radius: var(--d3-radius-control); font-size: var(--fs-small); overflow: hidden; overflow-wrap: anywhere; }
.track .block { position: absolute; top: calc(var(--d3-h-hour) * var(--from)); height: calc(var(--d3-h-hour) * var(--span)); inset-inline-start: calc(100% * var(--lane) / var(--lanes)); width: calc(100% / var(--lanes)); box-sizing: border-box; border: var(--s1) solid var(--surface); }
.block.in-list { position: relative; padding: var(--s2) var(--s3); }
.block.lesson { background: var(--c, var(--d3-action)); color: var(--d3-on-type); }
.block.event { background: var(--d3-action); color: var(--d3-on-action); }
.legend { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--s2) var(--s4); margin: 0 0 var(--s3); padding: 0; list-style: none; font-size: var(--fs-small); color: var(--muted); }
.legend li { display: inline-flex; align-items: center; gap: var(--s2); }
.swatch { width: var(--d3-size-mark); height: var(--d3-size-mark); border-radius: var(--s1); background: var(--c, var(--d3-action)); }
.swatch.event { background: var(--d3-action); }
.mark-key { display: grid; place-items: center; width: var(--d3-size-mark); height: var(--d3-size-mark); border-radius: 50%; background: var(--d3-type-sports); color: var(--d3-on-type); }
.mark-key :deep(svg) { width: 70%; height: 70%; stroke-width: 3; }
.mark-key.absent { background: var(--d3-saved); color: var(--d3-on-action); }
.block .time { font-weight: 900; }
.block .ev { font-weight: 700; overflow-wrap: break-word; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
/* an event block: time on the first line, its title under it (the events list's two-column .event layout must not reach the timetable) */
.block.event { grid-template-columns: minmax(0, 1fr); align-items: start; gap: 0; }
.now-line { position: absolute; inset-inline: 0; top: calc(var(--d3-h-hour) * var(--from)); height: 0; border-top: 1px solid var(--d3-action); z-index: 1; pointer-events: none; }
/* yoklama on a past lesson: a green tick (Katıldı) or a red cross (Katılmadı), not a bare dot (owner: "what is this") */
.mark { position: absolute; top: var(--s1); right: var(--s1); display: grid; place-items: center; width: var(--d3-size-mark); height: var(--d3-size-mark); border-radius: 50%; background: var(--d3-type-sports); color: var(--d3-on-type); box-shadow: 0 0 0 calc(var(--s1) / 2) var(--surface); }
.mark :deep(svg) { width: 70%; height: 70%; stroke-width: 3; }
.mark.absent { background: var(--d3-saved); color: var(--d3-on-action); }
.mark-pill { display: inline-flex; align-items: center; gap: var(--s1); padding: 0 var(--s2); border-radius: var(--radius-pill); background: var(--d3-type-sports); color: var(--d3-on-type); font-size: var(--fs-small); font-weight: 800; }
.mark-pill :deep(svg) { width: 1em; height: 1em; }
.mark-pill.absent { background: var(--d3-saved); color: var(--d3-on-action); }
.week-list .day-row + .day-row { margin-top: var(--s2); }
.week-list .day-head { text-align: start; background: none; padding-inline: var(--s2); }
.week-list .today .day-head { background: var(--d3-action); }
.none { padding: 0 var(--s2) var(--s2); font-size: var(--fs-small); }

/* Yoklama and Aidat */
.summary { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); margin-bottom: var(--s3) !important; }
.rate { font-weight: 900; }
.meter { height: var(--d3-h-meter); border-radius: var(--radius-pill); background: var(--field); overflow: hidden; margin-bottom: var(--s4); }
.fill { display: block; height: 100%; border-radius: var(--radius-pill); background: var(--d3-type-sports); }
.rows { display: grid; gap: var(--s2); margin: 0; padding: 0; list-style: none; }
.row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s3); padding: var(--s3) var(--s4); border-radius: var(--d3-radius-control); background: var(--field); }
.row-main { display: grid; min-width: 0; font-weight: 800; overflow-wrap: anywhere; }
.row-main .muted { font-weight: 400; }
/* what is still to pay stands out: a yellow-tinted row with a yellow bar and a bigger amount; red when late (owner: "highlight what is to be paid") */
.row.due { box-shadow: inset var(--s1) 0 0 var(--d3-type-music); background: color-mix(in srgb, var(--d3-type-music) 14%, var(--field)); }
.row.due .amount { font-size: var(--fs-item); }
.row.due.late { box-shadow: inset var(--s1) 0 0 var(--d3-type-art); background: color-mix(in srgb, var(--d3-type-art) 16%, var(--field)); }
.row.due.late .amount { color: var(--d3-saved); }
.amount { margin-inline-start: auto; font-weight: 900; }
.paid-until { margin-bottom: var(--s3) !important; font-weight: 800; }
.name { font-size: var(--d3-fs-lead); }
.ok-note { margin-bottom: var(--s2) !important; }
.note-line { padding-inline: var(--s2); }

/* Duyurular / Etkinlikler */
.items { list-style: none; margin: 0 0 var(--s4); padding: 0; display: grid; gap: var(--s3); }
.item h2 { font-size: var(--d3-fs-row); font-weight: 900; margin: 0 0 var(--s2); overflow-wrap: anywhere; }
.item p { margin: 0 0 var(--s2); }
.pin { margin-bottom: var(--s2); }
/* Written by the kurum as plain text: line breaks kept, never markup */
.item .body { white-space: pre-line; overflow-wrap: anywhere; }
.when { font-weight: var(--fw-label); }
.event { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--s4); align-items: start; }
.date { display: grid; place-items: center; align-content: center; width: var(--d3-h-field); height: var(--d3-h-field); border-radius: var(--d3-radius-control); background: var(--d3-band); color: var(--d3-on-band); font-size: var(--fs-small); line-height: 1.1; }
.date b { font-size: var(--d3-fs-lead); font-weight: 900; }
.ev-text { min-width: 0; }
.more { margin: 0 0 var(--s4); }

/* the side card */
.side-h { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); font-size: var(--fs-item); font-weight: 900; }
.side-h::before { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--d3-type-sports); }
.acts { display: grid; }
.acts :deep(.btn) { width: 100%; min-height: var(--d3-h-field); border-radius: var(--radius-pill); }
.acts :deep(.btn.contact) { background: var(--d3-type-sports); color: var(--d3-on-type); font-weight: var(--fw-label); }
.acts :deep(.btn.contact:hover) { background: color-mix(in srgb, var(--d3-type-sports) 85%, var(--d3-on-type)); color: var(--d3-on-type); }
.act-list { display: grid; gap: var(--s2); margin-top: var(--s2); }
.act-list .btn { width: 100%; min-height: var(--d3-h-seg); border-radius: var(--radius-pill); background: color-mix(in srgb, var(--d3-type-art) 16%, transparent); color: var(--d3-saved); font-weight: var(--fw-label); }
.act-list .btn:hover:not(:disabled) { background: var(--d3-type-art); color: var(--d3-on-type); }
.leave-note { margin-top: var(--s3) !important; } /* not ".contact": a scoped .contact also hit the Mesaj gönder button (its root has that class) */
.who { border: 0; margin: 0 0 var(--s3); padding: 0; min-width: 0; }
.who legend { padding: 0; margin-bottom: var(--s2); font-weight: var(--fw-label); }

@media (min-width: 960px) {
  .content { margin-top: calc(-1 * var(--d3-overlap)); }
  .layout { grid-template-columns: minmax(0, 1fr) var(--d3-w-aside); }
  .side { position: sticky; top: var(--s4); }
}
@media (max-width: 599px) {
  h1 { font-size: var(--d3-fs-h1-phone); }
  .course-name { font-size: var(--d3-fs-space-course-phone); }
  .pane { padding: var(--s4); }
  /* tabs: one line, scrolls sideways, edge to edge like the type pills of Kurs ara */
  .seg { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; scroll-snap-type: x proximity; margin-inline: calc(-1 * var(--s4)); padding-inline: var(--s4); }
  .seg::-webkit-scrollbar { display: none; }
  .seg :deep(a) { flex: none; white-space: nowrap; scroll-snap-align: center; }
  /* legend: one line */
  .legend { flex-wrap: nowrap; justify-content: flex-start; gap: var(--s2) var(--s3); overflow-x: auto; scrollbar-width: none; }
  .legend::-webkit-scrollbar { display: none; }
  .legend li { flex: none; gap: var(--s1); white-space: nowrap; }
  .sheet { display: none; }
  .week-list { display: block; }
  .week-range { order: -1; flex-basis: 100%; }
  .event { grid-template-columns: minmax(0, 1fr); }
}
</style>
