<script setup lang="ts">
/**
 * Kurslarım (docs/tabs/my-courses.md, API docs 19 and 20): the next events, then the courses the account is accepted to,
 * in pages like the other lists, one card per accepted application (a parent with two children in one course sees two cards). "X için" only when the
 * applicant is not the account's own person.
 */
import CourtLines from '@/components/ui/CourtLines.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { courseJoinUserApi } from '@/api/courseJoins'
import type { MyCourseJoin } from '@/api/courseJoins'
import { spaceMemberApi } from '@/api/courseSpace'
import type { CourseEvent, MyCourse } from '@/api/courseSpace'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { joinErrorMessage } from '@/join/joinForm'
import { formatEventRange, isForOther, personName } from '@/space/display'
import { errorMessage, lang, t } from '@/i18n'
import { LIST_SIZE } from '@/pageSize'

usePageTitle(() => t.pages.myCourses)
const { notice, show, clear } = useNotice()

// After leaving a course: "Kurstan ayrıldınız." (kept in memory for one page change)
const flashKey = takeFlash()
const flash = flashKey ? flashText(flashKey) : null

const route = useRoute()
const router = useRouter()
const page = usePage()
const totalPages = ref(1)
const courses = ref<MyCourse[]>([])
const events = ref<CourseEvent[]>([])
const pending = ref<MyCourseJoin[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0
/** The account's own name, from the session or (when only the type is known) one read of the account. */
const own = ref<{ first: string | null; last: string | null }>({ first: null, last: null })

async function loadOwnName(accountId: string): Promise<void> {
  await session.ensureAccount()
  if (session.state.firstName !== null) {
    own.value = { first: session.state.firstName, last: session.state.lastName }
    return
  }
  try {
    const a = await accountApi.get(accountId)
    own.value = { first: a.firstName, last: a.lastName }
  } catch {
    // unknown name: no "için" line rather than a wrong one
  }
}

async function load(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId) return
  const mine = ++token
  state.value = 'loading'
  try {
    // The name of the account decides "X için"; it is read once and shared by the session store.
    const [list] = await Promise.all([spaceMemberApi.myCourses(accountId, { page: page.value - 1, size: LIST_SIZE }), loadOwnName(accountId)])
    if (mine !== token) return
    if (!list.items.length && page.value > 1) {
      // A page past the end (a course was left): the last page that exists
      const last = Math.min(Math.max(list.totalPages, 1), page.value - 1)
      await router.replace({ path: route.path, query: { ...route.query, page: last > 1 ? String(last) : undefined } })
      return
    }
    courses.value = list.items
    totalPages.value = Math.max(list.totalPages, 1)
    state.value = 'ready'
    // Joins waiting for the kurum's answer: also a bonus
    try {
      const p = await courseJoinUserApi.list(accountId, { status: 'PENDING', page: 0, size: 100 })
      if (mine === token) pending.value = p.items
    } catch {
      if (mine === token) pending.value = []
    }
    // The events are a bonus: when they fail the courses still show.
    try {
      const up = await spaceMemberApi.upcomingEvents(accountId, { page: 0, size: 5 })
      if (mine === token) events.value = up.items.slice(0, 5)
    } catch {
      if (mine === token) events.value = []
    }
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(load)
watch(page, () => void load())

const forWhom = (c: MyCourse): string =>
  isForOther(c, own.value.first, own.value.last) ? t.myCourses.forOther(personName(c.applicantFirstName, c.applicantLastName)) : ''
const empty = computed(() => courses.value.length === 0 && pending.value.length === 0)
const rowKey = (c: MyCourse): string => c.applicationId ?? `e:${c.studentId ?? ''}:${c.courseId}`

// ---- withdrawing a pending join ----
const toWithdraw = ref<MyCourseJoin | null>(null)
const busy = ref(false)
const joinName = (j: MyCourseJoin): string => personName(j.studentFirstName, j.studentLastName)

async function withdraw(): Promise<void> {
  const accountId = session.state.accountId
  const j = toWithdraw.value
  if (!accountId || !j || busy.value) return
  busy.value = true
  clear()
  try {
    await courseJoinUserApi.withdraw(accountId, j.id)
    pending.value = pending.value.filter((x) => x.id !== j.id)
    show('success', t.myCourses.withdrawn)
  } catch (e) {
    show('error', joinErrorMessage(e))
  } finally {
    busy.value = false
    toWithdraw.value = null
  }
}

/** Design 3.0: each course card carries its type's colour and icon */
const TYPE_ICONS: Record<string, IconName> = { SPORTS: 'type-sports', ART: 'type-art', MUSIC: 'type-music', CRAFTS_HOBBIES: 'type-crafts', EDUCATION: 'type-education' }
const typeIcon = (type: string): IconName => TYPE_ICONS[type] ?? 'tag'
/** An event's day as a big number and a short month, for the date block */
function eventDay(iso: string): { day: string; month: string } {
  const d = new Date(iso)
  return { day: String(d.getDate()), month: d.toLocaleDateString(lang.value === 'en' ? 'en-GB' : 'tr-TR', { month: 'short' }) }
}
</script>

<template>
  <!-- Design 3.0 (route meta design3): navy band with the title and Kursa katıl; course cards in their type colours; upcoming events and pending joins at the side -->
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap head">
        <h1>{{ t.pages.myCourses }}</h1>
        <RouterLink to="/my-courses/join" class="btn join" data-test="join"><AppIcon name="plus" />{{ t.myCourses.joinButton }}</RouterLink>
      </div>
    </div>

    <div class="wrap body">
      <div class="msgs">
        <PageMessage kind="success" :message="flash" />
        <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
      </div>

      <div v-if="state === 'loading'" class="pane"><SkeletonRows :rows="4" /></div>
      <div v-else-if="state === 'error'" class="pane"><ErrorState :message="loadError" @retry="load" /></div>
      <div v-else class="cols">
        <div class="main">
          <div v-if="empty" class="pane">
            <EmptyState :title="t.myCourses.emptyTitle" data-test="empty">
              <RouterLink to="/courses" class="btn">{{ t.myCourses.emptyAction }}</RouterLink>
            </EmptyState>
          </div>
          <ul v-else-if="courses.length" class="cards" :aria-label="t.myCourses.listLabel">
            <li v-for="c in courses" :key="rowKey(c)" :class="['card-c', `type-${c.courseType.toLowerCase()}`]" data-test="course">
              <div class="card-top">
                <span class="type-dot" aria-hidden="true"><AppIcon :name="typeIcon(c.courseType)" /></span>
                <span class="type-name">{{ t.courses.types[c.courseType] }}</span>
              </div>
              <RouterLink :to="`/courses/${encodeURIComponent(c.courseId)}`" class="title" data-test="course-link">{{ c.courseName }}</RouterLink>
              <p class="line muted"><RouterLink v-if="c.providerId" :to="`/providers/${encodeURIComponent(c.providerId)}`" class="provider-link" data-test="provider-link">{{ c.providerName }}</RouterLink><template v-else>{{ c.providerName }}</template></p>
              <p v-if="forWhom(c)" class="line who" data-test="for-whom">{{ forWhom(c) }}</p>
              <RouterLink :to="`/my-courses/${encodeURIComponent(c.courseId)}`" class="btn space-link" data-test="space-link">{{ t.myCourses.goToSpace }}<AppIcon name="chevron-right" /></RouterLink>
            </li>
          </ul>
          <PagerNav v-if="courses.length" :total-pages="totalPages" />
        </div>

        <aside class="side">
          <section v-if="events.length" class="pane" aria-labelledby="upcoming-title" data-test="upcoming">
            <h2 id="upcoming-title" class="h">{{ t.myCourses.upcomingTitle }}</h2>
            <ul class="events" :aria-label="t.myCourses.upcomingLabel">
              <li v-for="e in events" :key="e.id" class="event" data-test="event">
                <span class="date" aria-hidden="true"><b>{{ eventDay(e.startsAt).day }}</b>{{ eventDay(e.startsAt).month }}</span>
                <div class="ev-text">
                  <p class="line muted small">{{ e.courseName }}</p>
                  <p class="ev-title">{{ e.title }}</p>
                  <p class="line small">{{ formatEventRange(e.startsAt, e.endsAt) }}</p>
                  <p v-if="e.place" class="line muted small">{{ t.myCourses.place(e.place) }}</p>
                </div>
              </li>
            </ul>
          </section>

          <section v-if="pending.length" class="pane" aria-labelledby="pending-title" data-test="pending">
            <h2 id="pending-title" class="h pending-h">{{ t.myCourses.pendingTitle }}</h2>
            <ul class="pend" :aria-label="t.myCourses.pendingLabel">
              <li v-for="j in pending" :key="j.id" class="pend-row" data-test="pending-row">
                <p class="ev-title">{{ j.courseName }}</p>
                <p class="line muted small">{{ j.providerName }}</p>
                <p class="line small" data-test="pending-name">{{ t.myCourses.forOther(joinName(j)) }}</p>
                <p class="line actions">
                  <span class="pill warn" data-test="pending-pill"><span class="dot" aria-hidden="true" />{{ t.myCourses.pendingPill }}</span>
                  <button type="button" class="btn quiet withdraw" data-test="withdraw" @click="toWithdraw = j">{{ t.myCourses.withdraw }}</button>
                </p>
              </li>
            </ul>
          </section>
          <!-- always there: what the course space holds, so the page never looks empty (owner, 2026-12-19) -->
          <section class="pane info" aria-labelledby="space-title" data-test="space-info">
            <span class="info-icon" aria-hidden="true"><AppIcon name="type-education" /></span>
            <h2 id="space-title" class="info-title">{{ t.myCourses.spaceTitle }}</h2>
            <ul class="info-list">
              <li v-for="item in t.myCourses.spaceItems" :key="item"><AppIcon name="check" />{{ item }}</li>
            </ul>
            <p class="line muted small">{{ t.myCourses.spaceNote }}</p>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        :open="toWithdraw !== null"
        :title="t.myCourses.withdrawTitle"
        :text="toWithdraw ? t.myCourses.withdrawText(toWithdraw.courseName, joinName(toWithdraw)) : ''"
        :confirm-label="t.myCourses.withdrawConfirm"
        :busy="busy"
        undoable
        @confirm="withdraw"
        @cancel="toWithdraw = null"
      />
    </div>
  </div>
</template>

<style scoped>
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3); }
h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.join { min-height: var(--d3-h-seg); border-radius: var(--radius-pill); background: var(--d3-on-band); color: var(--d3-band); font-weight: 800; }
.join:hover { background: var(--d3-on-band); color: var(--d3-action); }

.body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.msgs :deep(.page-message) { margin-bottom: var(--s3); }
.msgs :deep(.page-message:empty) { display: none; }
.cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); align-items: start; }
.main, .side { min-width: 0; }
.side { display: grid; gap: var(--s4); }
.pane { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.h { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); font-size: var(--d3-fs-lead); font-weight: 900; }
.h::before { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--c, var(--d3-action)); }
.info { background: var(--d3-type-education); color: var(--d3-on-type); }
.info-icon { display: grid; place-items: center; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--d3-on-type); color: var(--d3-type-education); }
.info-title { margin: var(--s3) 0 var(--s3); font-size: var(--d3-fs-lead); font-weight: 900; color: inherit; }
.info-list { display: grid; gap: var(--s2); margin: 0 0 var(--s3); padding: 0; list-style: none; font-weight: 600; }
.info-list li { display: flex; align-items: center; gap: var(--s2); }
.info .muted { color: inherit; opacity: 0.8; }
.pending-h { --c: var(--d3-type-music); }

/* course cards: two per row on wide screens, a top bar and an icon in the course type's colour */
.cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); /* two even columns: one course is half the list width, never a thin strip; one column on phones */ gap: var(--s4); margin: 0; padding: 0; list-style: none; }
.card-c { --c: var(--d3-action); display: flex; flex-direction: column; align-items: flex-start; gap: var(--s1); min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); border-top: var(--d3-h-bar) solid var(--c); }
/* a single course fills the whole list width, laid out in a row: type and text at the left, the button at the right (owner, 2026-12-19) */
.card-c:only-child { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--s5); align-items: center; }
.card-c:only-child > :not(.space-link) { grid-column: 1; }
.card-c:only-child .space-link { grid-column: 2; grid-row: 1 / span 4; align-self: center; margin: 0; padding-inline: var(--s5); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
.card-top { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s2); }
.type-dot { display: grid; place-items: center; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--c); color: var(--d3-on-type); }
.type-dot :deep(.icon) { width: var(--d3-size-dot-icon); height: var(--d3-size-dot-icon); }
.type-name { color: var(--muted); font-size: var(--fs-small); font-weight: 700; }
.title { color: var(--ink); font-size: var(--d3-fs-row); font-weight: 900; text-decoration: none; overflow-wrap: anywhere; }
.title:hover { color: var(--primary-text); }
.line { margin: 0; overflow-wrap: anywhere; }
.who { font-weight: 700; }
/* the kurum name is its own link, above the card's other links */
.provider-link { position: relative; z-index: 1; color: inherit; text-decoration: none; font-weight: 700; }
.provider-link:hover { color: var(--primary-text); text-decoration: underline; }
.small { font-size: var(--fs-small); }
.space-link { margin-top: auto; align-self: stretch; justify-content: center; min-height: var(--d3-h-seg); margin-block-start: var(--s4); border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font-weight: 800; }
.space-link:hover { background: var(--d3-action-hover); color: var(--d3-on-action); }

/* upcoming: a date block and the event */
.events, .pend { display: grid; gap: var(--s3); margin: 0; padding: 0; list-style: none; }
.event { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--s3); align-items: start; }
.date { display: grid; place-items: center; align-content: center; width: var(--d3-h-field); height: var(--d3-h-field); border-radius: var(--d3-radius-control); background: var(--d3-band); color: var(--d3-on-band); font-size: var(--fs-small); line-height: 1.1; }
.date b { font-size: var(--d3-fs-lead); font-weight: 900; }
.ev-text { min-width: 0; }
.ev-title { margin: 0; font-weight: 800; overflow-wrap: anywhere; }
.pend-row { padding: var(--s3) var(--s4); border-radius: var(--d3-radius-control); background: var(--field); }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); margin-top: var(--s2); }
.withdraw { border-radius: var(--radius-pill); color: var(--d3-saved); font-weight: var(--fw-label); }
.withdraw:hover { background: color-mix(in srgb, var(--d3-type-art) 14%, transparent); color: var(--d3-saved); }

@media (min-width: 960px) {
  .body { margin-top: calc(-1 * var(--d3-overlap)); }
  .cols { grid-template-columns: minmax(0, 1fr) var(--d3-w-aside); }
  .side { position: sticky; top: var(--s4); }
}
@media (max-width: 599px) {
  h1 { font-size: var(--d3-fs-h1-phone); }
  .pane, .card-c { padding: var(--s4); }
  .cards { grid-template-columns: minmax(0, 1fr); }
  .card-c:only-child { display: flex; }
  .card-c:only-child .space-link { align-self: stretch; margin-top: var(--s4); }
}
</style>
