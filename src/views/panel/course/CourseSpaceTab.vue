<script setup lang="ts">
/**
 * Kurs alanı tab of one course (docs/tabs/panel-courses.md, API doc 20): announcements (write, pin, edit, delete) and events
 * (upcoming / past). Members read them. The view, the event time and who has seen an announcement live in the address (?view=events&past=1, ?seen=1). Everything is
 * read only on an archived course. Announcements are open on every plan; writing events needs COURSE_SPACE_EVENTS.
 */
import { LIST_SIZE } from '@/pageSize'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { spaceStaffApi } from '@/api/courseSpace'
import type { Announcement, CourseEvent } from '@/api/courseSpace'
import AnnouncementForm from '@/components/panel/space/AnnouncementForm.vue'
import EventForm from '@/components/panel/space/EventForm.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import { useCourseEditor } from '@/panel/courseEditor'
import { currentProvider } from '@/panel/currentProvider'
import { eventRange, fromInstant, turkishDayOf } from '@/panel/eventTime'
import { canEditProvider } from '@/panel/permissions'
import { spaceErrorMessage } from '@/panel/spaceErrors'
import { announcementRequest, emptyAnnouncement, emptyEvent, eventRequest } from '@/panel/spaceForm'
import type { AnnouncementValues, EventValues } from '@/panel/spaceForm'
import { useFeaturePlan } from '@/panel/studentPlan'
import { planAccess } from '@/panel/planAccess'
import { useProviderId } from '@/panel/useProviderId'
import { externalUrl } from '@/search/safeLink'

const PAGE_SIZE = LIST_SIZE

const { course } = useCourseEditor()
const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const plan = useFeaturePlan('COURSE_SPACE_EVENTS')
const { notice, show, clear, focusTitle } = useNotice()

const courseId = computed(() => course.value?.id ?? null)
const base = computed(() => `/panel/courses/${encodeURIComponent(courseId.value ?? '')}/space`)
const archived = computed(() => course.value?.status === 'ARCHIVED')
/** Etkinlikler is a Pro part: on Başlangıç the tab is Duyurular only, with no switch (planAccess, owner 2026-12-23). */
const eventsHidden = computed(() => planAccess.hides('COURSE_SPACE_EVENTS'))
const view = computed<'announcements' | 'events'>(() => (route.query.view === 'events' && !eventsHidden.value ? 'events' : 'announcements'))
/** Tümü (default: the upcoming ones, soonest first, then the past ones, newest first), Yaklaşan or Geçmiş (owner 2026-12-24). */
const when = computed<'all' | 'upcoming' | 'past'>(() =>
  view.value !== 'events' ? 'all' : route.query.past === '1' ? 'past' : route.query.upcoming === '1' ? 'upcoming' : 'all',
)
const past = computed(() => when.value === 'past')
/** Tümü (default), Görüldü (everyone saw it, ?seen=1) or Görülmedi (?seen=0) (owner 2026-12-28). */
const seen = computed<'all' | 'everyone' | 'missing'>(() =>
  view.value === 'events' ? 'all' : route.query.seen === '1' ? 'everyone' : route.query.seen === '0' ? 'missing' : 'all',
)
const isStaff = computed(() => canEditProvider(currentProvider.role.value))
const canWriteAnnouncements = computed(() => isStaff.value && !archived.value)
const planBlocked = computed(() => plan.planBlocked.value)
const canWriteEvents = computed(() => canWriteAnnouncements.value && !planBlocked.value)

function go(query: Record<string, string>): void {
  void router.push({ path: base.value, query })
}
const showAnnouncements = () => go({})
const showEvents = () => go({ view: 'events' })
function onWhen(e: Event): void {
  const v = (e.target as HTMLSelectElement).value
  go(v === 'past' ? { view: 'events', past: '1' } : v === 'upcoming' ? { view: 'events', upcoming: '1' } : { view: 'events' })
}
function onSeen(e: Event): void {
  const v = (e.target as HTMLSelectElement).value
  go(v === 'everyone' ? { seen: '1' } : v === 'missing' ? { seen: '0' } : {})
}
/** The largest page: Tümü of the events reads every upcoming one at once (a course has few) and pages through the past ones; the seen filter reads all announcements. */
const READ_ALL = 100

// ---- lists ----

const announcements = ref<Announcement[]>([])
const events = ref<CourseEvent[]>([])
/** Without an event there is nothing to filter (owner 2026-12-27). */
const showWhen = computed(() => events.value.length > 0 || when.value !== 'all')
/** The course has an announcement, filtered away or not. */
const hasAnnouncements = ref(false)
const showSeen = computed(() => hasAnnouncements.value || (seen.value !== 'all' && state.value !== 'ready'))
/** Every announcement the seen filter lets through; the pages are cut from it here. */
let matches: Announcement[] = []
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const page = ref(0)
const totalPages = ref(1)
const loadingMore = ref(false)
let token = 0

const hasMore = computed(() => page.value + 1 < totalPages.value)

/** The API cannot filter by who has seen it: read every page and filter here. One without a member yet belongs to neither answer. */
async function fetchSeen(id: string, cid: string, n: number) {
  if (n === 0) {
    const mine = token
    const want = seen.value
    const all: Announcement[] = []
    for (let p = 0, pages = 1; p < pages; p++) {
      const res = await spaceStaffApi.announcements(id, cid, { page: p, size: READ_ALL })
      if (mine !== token) return null
      all.push(...res.items)
      pages = res.totalPages
    }
    hasAnnouncements.value = all.length > 0
    matches = all.filter((a) => !!a.audienceCount && a.readCount !== undefined && (a.readCount >= a.audienceCount) === (want === 'everyone'))
  }
  return { items: matches.slice(n * PAGE_SIZE, (n + 1) * PAGE_SIZE), page: n, totalPages: Math.ceil(matches.length / PAGE_SIZE) }
}

async function fetchPage(n: number) {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid) return null
  if (seen.value !== 'all') return fetchSeen(id, cid, n)
  if (view.value !== 'events') return spaceStaffApi.announcements(id, cid, { page: n, size: PAGE_SIZE })
  if (when.value !== 'all') return spaceStaffApi.events(id, cid, past.value, { page: n, size: PAGE_SIZE })
  const older = await spaceStaffApi.events(id, cid, true, { page: n, size: PAGE_SIZE })
  if (n > 0) return older
  const soon = await spaceStaffApi.events(id, cid, false, { page: 0, size: READ_ALL })
  return { ...older, items: [...soon.items, ...older.items] }
}

function put(res: { items: unknown[]; page: number; totalPages: number }, append: boolean): void {
  if (view.value === 'events') {
    const items = res.items as CourseEvent[]
    events.value = append ? [...events.value, ...items] : items
  } else {
    const items = res.items as Announcement[]
    announcements.value = append ? [...announcements.value, ...items] : items
    if (seen.value === 'all') hasAnnouncements.value = announcements.value.length > 0
  }
  page.value = res.page
  totalPages.value = res.totalPages
}

async function load(quiet = false): Promise<void> {
  if (!pid.value || !courseId.value) return
  if (route.path.replace(/\/+$/, '') !== base.value) return // already on the way to another page
  const mine = ++token
  if (!quiet) state.value = 'loading'
  try {
    const res = await fetchPage(0)
    if (mine !== token || !res) return
    put(res, false)
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}

async function more(): Promise<void> {
  if (loadingMore.value || !hasMore.value) return
  const mine = token
  loadingMore.value = true
  try {
    const res = await fetchPage(page.value + 1)
    if (mine !== token || !res) return
    put(res, true)
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    loadingMore.value = false
  }
}

onMounted(() => void load())
watch([() => route.fullPath, pid, courseId, eventsHidden], () => void load())
watch([view, when, seen], () => {
  closeForm()
  clear()
})

// ---- the form (new or one item in place) ----

const formOpen = ref<{ kind: 'announcement' | 'event'; id: string | null } | null>(null)
const formBusy = ref(false)
const formError = ref('')
const aInitial = ref<AnnouncementValues>(emptyAnnouncement())
const eInitial = ref<EventValues>(emptyEvent())

function closeForm(): void {
  formOpen.value = null
  formError.value = ''
}
function newAnnouncement(): void {
  clear()
  formError.value = ''
  aInitial.value = emptyAnnouncement()
  formOpen.value = { kind: 'announcement', id: null }
}
function editAnnouncement(a: Announcement): void {
  clear()
  formError.value = ''
  aInitial.value = { title: a.title, body: a.body, pinned: a.pinned }
  formOpen.value = { kind: 'announcement', id: a.id }
}
function newEvent(): void {
  clear()
  formError.value = ''
  eInitial.value = emptyEvent()
  formOpen.value = { kind: 'event', id: null }
}
function editEvent(ev: CourseEvent): void {
  clear()
  formError.value = ''
  const s = fromInstant(ev.startsAt)
  const e = ev.endsAt ? fromInstant(ev.endsAt) : null
  eInitial.value = {
    title: ev.title,
    startDate: s?.date ?? '',
    startTime: s?.time ?? '',
    endDate: e?.date ?? '',
    endTime: e?.time ?? '',
    place: ev.place ?? '',
    description: ev.description ?? '',
    link: ev.linkUrl ?? '',
  }
  formOpen.value = { kind: 'event', id: ev.id }
}

async function saveAnnouncement(f: AnnouncementValues): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || !formOpen.value) return
  const editingId = formOpen.value.id
  formBusy.value = true
  formError.value = ''
  try {
    const body = announcementRequest(f)
    if (editingId) await spaceStaffApi.updateAnnouncement(id, cid, editingId, body)
    else await spaceStaffApi.createAnnouncement(id, cid, body)
    closeForm()
    show('success', editingId ? t.panelSpace.announcement.updated : t.panelSpace.announcement.created)
    await load(true)
    void focusTitle()
  } catch (e) {
    formError.value = spaceErrorMessage(e)
  } finally {
    formBusy.value = false
  }
}

async function saveEvent(f: EventValues): Promise<void> {
  const id = pid.value
  const cid = courseId.value
  if (!id || !cid || !formOpen.value) return
  const editingId = formOpen.value.id
  formBusy.value = true
  formError.value = ''
  try {
    const body = eventRequest(f)
    if (editingId) await spaceStaffApi.updateEvent(id, cid, editingId, body)
    else await spaceStaffApi.createEvent(id, cid, body)
    closeForm()
    show('success', editingId ? t.panelSpace.event.updated : t.panelSpace.event.created)
    await load(true)
    void focusTitle()
  } catch (e) {
    formError.value = spaceErrorMessage(e)
  } finally {
    formBusy.value = false
  }
}

// ---- delete (asks first) ----

const toDelete = ref<{ kind: 'announcement' | 'event'; id: string; title: string } | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const d = toDelete.value
  const id = pid.value
  const cid = courseId.value
  if (!d || !id || !cid) return
  deleting.value = true
  try {
    if (d.kind === 'announcement') await spaceStaffApi.deleteAnnouncement(id, cid, d.id)
    else await spaceStaffApi.deleteEvent(id, cid, d.id)
    toDelete.value = null
    show('success', d.kind === 'announcement' ? t.panelSpace.announcement.deleted : t.panelSpace.event.deleted)
    await load(true)
    void focusTitle()
  } catch (e) {
    toDelete.value = null
    show('error', spaceErrorMessage(e))
  } finally {
    deleting.value = false
  }
}

// ---- words ----

const readText = (r: number | undefined, a: number | undefined): string => {
  if (r === undefined || a === undefined) return ''
  return a === 0 ? t.panelSpace.noMembers : t.panelSpace.readCount(r, a)
}
</script>

<template>
  <div v-if="course && pid" class="space">
    <!-- a plain title, no dot (owner 2026-12-23): the dots mark the sections under it -->
    <h2 class="head">{{ t.panelSpace.title }}</h2>
    <!-- the Duyurular / Etkinlikler switch has its own row under the title, above the section heading -->
    <div v-if="!eventsHidden" class="views">
      <div class="seg" role="group" :aria-label="t.panelSpace.viewLabel">
        <button type="button" :aria-pressed="view === 'announcements'" data-test="view-announcements" @click="showAnnouncements">{{ t.panelSpace.announcements }}</button>
        <button type="button" :aria-pressed="view === 'events'" data-test="view-events" @click="showEvents">{{ t.panelSpace.events }}</button>
      </div>
    </div>

    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
    <PageMessage v-if="archived" kind="info" sticky :message="t.panelSpace.archivedNote" data-test="archived-note" />
    <PageMessage v-else-if="view === 'events' && planBlocked && isStaff" kind="info" sticky :message="t.panelSpace.planNote" data-test="plan-note" />

    <!-- announcements -->
    <section v-if="view === 'announcements'" aria-labelledby="space-title">
      <h3 id="space-title" class="title hdot tone-wait">{{ t.panelSpace.announcements }}</h3>
      <div class="tools">
        <label v-if="showSeen" class="visually-hidden" for="space-seen">{{ t.panelSpace.announcement.seenLabel }}</label>
        <select v-if="showSeen" id="space-seen" :value="seen" data-test="seen-filter" @change="onSeen">
          <option value="all">{{ t.panelSpace.announcement.seenAll }}</option>
          <option value="everyone">{{ t.panelSpace.announcement.seenEveryone }}</option>
          <option value="missing">{{ t.panelSpace.announcement.seenMissing }}</option>
        </select>
        <button v-if="canWriteAnnouncements && !(formOpen?.id === null && formOpen.kind === 'announcement')" type="button" class="btn" data-test="new-announcement" @click="newAnnouncement"><AppIcon name="plus" />{{ t.panelSpace.announcement.write }}</button>
      </div>
      <div class="surface space-card" data-test="space-card">
      <div v-if="canWriteAnnouncements && formOpen?.id === null && formOpen.kind === 'announcement'" class="block">
        <AnnouncementForm :initial="aInitial" :editing="false" :busy="formBusy" :error="formError" @save="saveAnnouncement" @cancel="closeForm" />
      </div>

      <SkeletonRows v-if="state === 'loading'" :rows="3" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load()" />
      <template v-else>
        <p v-if="announcements.length === 0 && hasAnnouncements" class="muted none" data-test="empty-filter">{{ t.panelSpace.announcement.emptyFilter }}</p>
        <EmptyState v-else-if="announcements.length === 0" :level="3" :title="t.panelSpace.announcement.emptyTitle" :text="t.panelSpace.announcement.emptyText" data-test="empty" />
        <ul v-else class="items" :aria-label="t.panelSpace.announcements">
          <li v-for="a in announcements" :key="a.id" class="item tbar tone-wait" :data-test="`announcement-${a.id}`">
            <AnnouncementForm
              v-if="formOpen?.kind === 'announcement' && formOpen.id === a.id"
              :initial="aInitial"
              editing
              :busy="formBusy"
              :error="formError"
              @save="saveAnnouncement"
              @cancel="closeForm"
            />
            <template v-else>
              <div class="line">
                <h3>{{ a.title }}</h3>
                <span v-if="a.pinned" class="pill info" data-test="pinned">{{ t.panelSpace.pinned }}</span>
              </div>
              <p class="muted meta">
                <span>{{ turkishDayOf(a.createdAt) }}</span>
                <span v-if="readText(a.readCount, a.audienceCount)" data-test="read-count">{{ readText(a.readCount, a.audienceCount) }}</span>
              </p>
              <p class="text">{{ a.body }}</p>
              <div v-if="canWriteAnnouncements" class="btn-row">
                <button type="button" class="btn secondary" :aria-label="t.panelSpace.editFor(a.title)" data-test="edit" @click="editAnnouncement(a)"><AppIcon name="pencil" />{{ t.panelSpace.edit }}</button>
                <button type="button" class="btn danger" :aria-label="t.panelSpace.removeFor(a.title)" data-test="delete" @click="toDelete = { kind: 'announcement', id: a.id, title: a.title }"><AppIcon name="x-circle" />{{ t.panelSpace.remove }}</button>
              </div>
            </template>
          </li>
        </ul>
      </template>
      </div>
    </section>

    <!-- events -->
    <section v-else aria-labelledby="space-title">
      <h3 id="space-title" class="title hdot tone-ok">{{ t.panelSpace.events }}</h3>
      <div class="tools">
        <label v-if="showWhen" class="visually-hidden" for="space-when">{{ t.panelSpace.event.timeLabel }}</label>
        <select v-if="showWhen" id="space-when" :value="when" data-test="when-filter" @change="onWhen">
          <option value="all">{{ t.panelSpace.event.all }}</option>
          <option value="upcoming">{{ t.panelSpace.event.upcoming }}</option>
          <option value="past">{{ t.panelSpace.event.past }}</option>
        </select>
        <button v-if="canWriteEvents && !(formOpen?.id === null && formOpen.kind === 'event')" type="button" class="btn" data-test="new-event" @click="newEvent"><AppIcon name="plus" />{{ t.panelSpace.event.add }}</button>
      </div>
      <div class="surface space-card" data-test="space-card">

      <div v-if="canWriteEvents && formOpen?.id === null && formOpen.kind === 'event'" class="block">
        <EventForm :initial="eInitial" :editing="false" :busy="formBusy" :error="formError" @save="saveEvent" @cancel="closeForm" />
      </div>

      <SkeletonRows v-if="state === 'loading'" :rows="3" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load()" />
      <template v-else>
        <EmptyState
          v-if="events.length === 0"
          :level="3"
          :title="past ? t.panelSpace.event.emptyPastTitle : when === 'upcoming' ? t.panelSpace.event.emptyTitle : t.panelSpace.event.emptyAllTitle"
          :text="past ? t.panelSpace.event.emptyPastText : t.panelSpace.event.emptyText"
          data-test="empty"
        />
        <ul v-else class="items" :aria-label="t.panelSpace.events">
          <li v-for="ev in events" :key="ev.id" class="item tbar tone-ok" :data-test="`event-${ev.id}`">
            <EventForm
              v-if="formOpen?.kind === 'event' && formOpen.id === ev.id"
              :initial="eInitial"
              editing
              :busy="formBusy"
              :error="formError"
              @save="saveEvent"
              @cancel="closeForm"
            />
            <template v-else>
              <div class="line"><h3>{{ ev.title }}</h3></div>
              <p class="when" data-test="when">{{ eventRange(ev.startsAt, ev.endsAt) }}</p>
              <p v-if="ev.place" class="muted meta" data-test="place">{{ ev.place }}</p>
              <p v-if="ev.description" class="text">{{ ev.description }}</p>
              <p v-if="ev.linkUrl && externalUrl(ev.linkUrl)" class="meta">
                <a :href="externalUrl(ev.linkUrl)!" target="_blank" rel="noopener noreferrer" data-test="link">{{ t.panelSpace.event.linkOpen }}</a>
              </p>
              <p v-if="readText(ev.readCount, ev.audienceCount)" class="muted meta" data-test="read-count">{{ readText(ev.readCount, ev.audienceCount) }}</p>
              <div v-if="canWriteEvents" class="btn-row">
                <button type="button" class="btn secondary" :aria-label="t.panelSpace.editEventFor(ev.title)" data-test="edit" @click="editEvent(ev)"><AppIcon name="pencil" />{{ t.panelSpace.edit }}</button>
                <button type="button" class="btn danger" :aria-label="t.panelSpace.removeEventFor(ev.title)" data-test="delete" @click="toDelete = { kind: 'event', id: ev.id, title: ev.title }"><AppIcon name="x-circle" />{{ t.panelSpace.remove }}</button>
              </div>
            </template>
          </li>
        </ul>
      </template>
      </div>
    </section>

    <p v-if="state === 'ready' && hasMore" class="actions">
      <button type="button" class="btn secondary" :disabled="loadingMore" data-test="more" @click="more">{{ t.panelSpace.more }}</button>
    </p>

    <ConfirmDialog
      :open="!!toDelete"
      :title="toDelete ? (toDelete.kind === 'announcement' ? t.panelSpace.announcement.deleteTitle(toDelete.title) : t.panelSpace.event.deleteTitle(toDelete.title)) : ''"
      :text="toDelete?.kind === 'event' ? t.panelSpace.event.deleteText : t.panelSpace.announcement.deleteText"
      :busy="deleting"
      @confirm="confirmDelete"
      @cancel="toDelete = null"
    />
  </div>
</template>

<style scoped>
.head { margin: 0 0 var(--s3); font-size: var(--fs-section); font-weight: var(--fw-title); }
.views { margin-bottom: var(--gap-block); }
/* The title alone, then one row above the card: the filter at the left, the add button at the right, as wide as its words (owner 2026-12-28) */
.title { margin: 0 0 var(--s2); font-size: var(--fs-item); }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); margin-bottom: var(--s3); }
.tools:not(:has(select, button)) { display: none; }
.tools .btn { flex: none; margin-left: auto; }
.tools select { display: inline-flex; align-items: center; box-sizing: border-box; width: auto; max-width: 100%; height: var(--btn-h); min-height: var(--btn-h); margin: 0; padding-block: 0; line-height: 1.5; border: 0; } /* the same height as the button beside it */
.none { margin: 0; }
.space-card { margin-bottom: var(--gap-block); }
/* The filter chips (Yaklaşan / Geçmiş) sit under the section heading, above the card */
.bar { margin-bottom: var(--s3); }
.actions { margin: 0 0 var(--s4); }
.items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s3); }
/* Items and the new form are quiet blocks inside the card */
.item, .block { background: var(--inset-bg); border-radius: var(--radius); padding: var(--s4); }
/* The fields of the forms in a .block sit on the page surface: on the inset colour they were invisible until hovered (owner 2026-12-23) */
.block :deep(input:not([type='checkbox']):not([type='radio'])), .block :deep(select), .block :deep(textarea) { background-color: var(--surface); }
.block :deep(input:not([type='checkbox']):not([type='radio']):hover:not(:focus)), .block :deep(select:hover:not(:focus)), .block :deep(textarea:hover:not(:focus)) { background-color: var(--field-hover); }
.block { margin-bottom: var(--s3); }
.space-card :deep(.empty) { padding: var(--s2) 0; }
.item h3 { margin: 0; font-size: var(--fs-item); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
.meta { margin: var(--s1) 0 0; display: flex; flex-wrap: wrap; gap: var(--s1) var(--s3); }
.when { margin: var(--s1) 0 0; font-weight: var(--fw-label); }
.text { margin: var(--s3) 0; white-space: pre-line; overflow-wrap: anywhere; }
</style>
