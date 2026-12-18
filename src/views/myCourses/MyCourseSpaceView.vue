<script setup lang="ts">
/**
 * Kurs alanı (docs/tabs/my-courses.md section 2, API doc 20), read only: the course's announcements (pinned first) and events
 * (upcoming or past), with the view in the address (?view=events&past=1). Lists never mark anything, so after a page of items is
 * shown each item is marked read once (fire and forget, never twice for the same id in this page view). At the bottom the
 * member can leave the course (asks which person when two children are in it); that button and "Mesaj gönder" sit at the right of the title row.
 * The title links to the public course page, the kurum name to the public kurum page (its id is read once from the public course; no link when that fails).
 */
import { LIST_SIZE } from '@/pageSize'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { applicationApi } from '@/api/applications'
import { searchApi } from '@/api/search'
import { spaceMemberApi } from '@/api/courseSpace'
import type { Announcement, CourseEvent, MyCourse } from '@/api/courseSpace'
import MessageEntry from '@/components/entry/MessageEntry.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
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
import { externalUrl } from '@/search/safeLink'
import { formatEventRange, formatIstanbulDate, personName } from '@/space/display'
import { errorMessage, t } from '@/i18n'

const PAGE_SIZE = LIST_SIZE

const route = useRoute()
const router = useRouter()
const { notice, show, clear, focusTitle } = useNotice()

const courseId = computed(() => String(route.params.courseId ?? ''))
const view = computed<'announcements' | 'events'>(() => (route.query.view === 'events' ? 'events' : 'announcements'))
const past = computed(() => view.value === 'events' && route.query.past === '1')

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

// ---- the list (announcements or events), page by page ----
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
  if (!accountId || head.value !== 'ready') return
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

const to = (v: 'announcements' | 'events', isPast = false) => {
  const query: Record<string, string> = {}
  if (v === 'events') query.view = 'events'
  if (v === 'events' && isPast) query.past = '1'
  return { path: route.path, query }
}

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

/** The kurum's id for the link on its name: only the public course page knows it. Best effort. */
const providerId = ref<string | null>(null)
watch(
  () => [head.value, courseId.value] as const,
  async ([h, id]) => {
    providerId.value = null
    if (h !== 'ready') return
    try {
      const c = await searchApi.course(id)
      if (courseId.value === id) providerId.value = c.provider.id
    } catch {
      // the name stays plain text
    }
  },
  { immediate: true },
)

const courseName = computed(() => rows.value[0]?.courseName ?? '')
const whenItems = computed(() => [
  { to: to('events'), label: t.myCourses.upcoming, count: null, current: !past.value },
  { to: to('events', true), label: t.myCourses.past, count: null, current: past.value },
])
const rowLabel = (r: MyCourse): string => personName(r.applicantFirstName, r.applicantLastName)
</script>

<template>
  <SkeletonRows v-if="head === 'loading'" :rows="4" />
  <ErrorState v-else-if="head === 'error'" :message="headError" @retry="loadHead" />
  <EmptyState v-else-if="head === 'notfound'" :title="t.myCourses.notFoundTitle" :text="t.myCourses.notFoundText" :level="1" data-test="notfound">
    <RouterLink to="/my-courses" class="btn">{{ t.myCourses.back }}</RouterLink>
  </EmptyState>

  <article v-else class="space">
    <header class="head">
      <div class="who">
        <h1><RouterLink :to="`/courses/${encodeURIComponent(courseId)}`" class="title-link" data-test="course-link">{{ courseName }}</RouterLink></h1>
        <p class="line meta">
          <RouterLink v-if="providerId" :to="`/providers/${encodeURIComponent(providerId)}`" class="tap" data-test="provider-link">{{ rows[0]?.providerName }}</RouterLink>
          <span v-else>{{ rows[0]?.providerName }}</span>
        </p>
      </div>
      <div class="head-actions">
        <MessageEntry :course-id="courseId" icon />
        <button v-if="leavable.length" type="button" class="btn danger" :disabled="busy" data-test="leave" @click="openLeave"><AppIcon name="leave" />{{ t.myApps.leave }}</button>
      </div>
    </header>

    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <nav class="switches" :aria-label="t.myCourses.viewLabel">
      <div class="seg">
        <NavLink :to="to('announcements')" :current="view === 'announcements'">{{ t.myCourses.announcements }}</NavLink>
        <NavLink :to="to('events')" :current="view === 'events'">{{ t.myCourses.events }}</NavLink>
      </div>
    </nav>
    <!-- Yaklaşan / Geçmiş: filter chips (as on Başvurularım) under the switch, inside the events section; never a second segmented control -->
    <FilterBar v-if="view === 'events'" :items="whenItems" :label="t.myCourses.whenLabel" data-test="when" />

    <SkeletonRows v-if="list === 'loading'" :rows="3" />
    <ErrorState v-else-if="list === 'error'" :message="listError" @retry="loadList(false)" />
    <EmptyState v-else-if="isEmpty" :title="emptyText" data-test="empty" />
    <template v-else>
      <ul v-if="view === 'announcements'" class="items" data-test="announcements">
        <li v-for="a in announcements" :key="a.id" class="item surface" data-test="announcement">
          <p v-if="a.pinned" class="pin"><span class="pill info" data-test="pinned"><span class="dot" aria-hidden="true" />{{ t.myCourses.pinned }}</span></p>
          <h2>{{ a.title }}</h2>
          <p class="body">{{ a.body }}</p>
          <p class="muted">{{ formatIstanbulDate(a.createdAt) }}</p>
        </li>
      </ul>
      <ul v-else class="items" data-test="events">
        <li v-for="e in events" :key="e.id" class="item surface" data-test="event">
          <h2>{{ e.title }}</h2>
          <p class="when">{{ formatEventRange(e.startsAt, e.endsAt) }}</p>
          <p v-if="e.place" class="muted">{{ t.myCourses.place(e.place) }}</p>
          <p v-if="e.description" class="body">{{ e.description }}</p>
          <p v-if="externalUrl(e.linkUrl)" class="link">
            <a :href="externalUrl(e.linkUrl) ?? undefined" target="_blank" rel="noopener noreferrer" data-test="event-link">{{ t.myCourses.openLink }}</a>
          </p>
        </li>
      </ul>
      <p v-if="hasMore" class="more">
        <button type="button" class="btn secondary" :disabled="more" data-test="more" @click="loadList(true)">{{ t.myCourses.more }}</button>
      </p>
    </template>

    <p v-if="hasEnrolment" class="muted leave-note" data-test="leave-contact">{{ t.myCourses.leaveContact }}</p>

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
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); margin-bottom: var(--gap-block); }
.who { flex: 1 1 var(--w-col); min-width: 0; }
.who h1 { margin: 0; overflow-wrap: anywhere; }
.title-link { color: inherit; text-decoration: none; }
.title-link:hover { color: var(--primary-text); text-decoration: underline; }
.head-actions { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); margin: 0; }
.tap { display: inline-flex; align-items: center; min-height: var(--target); }
.switches { display: flex; flex-wrap: wrap; gap: var(--s3); margin-bottom: var(--gap-block); }
.items { list-style: none; margin: 0 0 var(--s4); padding: 0; display: grid; gap: var(--s3); }
.item { padding: var(--s4) var(--s5); }
.item h2 { font-size: var(--fs-item); margin: 0 0 var(--s2); overflow-wrap: anywhere; }
.item p { margin: 0 0 var(--s2); }
.pin { margin-bottom: var(--s2); }
/* Written by the kurum as plain text: line breaks kept, never markup */
.body { white-space: pre-line; overflow-wrap: anywhere; }
.when { font-weight: var(--fw-label); }
.more { margin: 0 0 var(--s4); }
.leave-note { margin: var(--s4) 0 0; } /* not ".contact": a scoped .contact also hit the Mesaj gönder button (its root has that class) and pushed it var(--s4) down */
.who { border: 0; margin: 0 0 var(--s3); padding: 0; min-width: 0; }
.who legend { padding: 0; margin-bottom: var(--s2); font-weight: var(--fw-label); }
</style>
