<script setup lang="ts">
/**
 * Kurslarım (docs/tabs/my-courses.md, API docs 19 and 20): the next events, then the courses the account is accepted to,
 * one card per accepted application (a parent with two children in one course sees two cards). "X için" only when the
 * applicant is not the account's own person.
 */
import { computed, onMounted, ref } from 'vue'
import { accountApi } from '@/api/auth'
import { courseJoinUserApi } from '@/api/courseJoins'
import type { MyCourseJoin } from '@/api/courseJoins'
import { spaceMemberApi } from '@/api/courseSpace'
import type { CourseEvent, MyCourse } from '@/api/courseSpace'
import AppIcon from '@/components/ui/AppIcon.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { joinErrorMessage } from '@/join/joinForm'
import { formatEventRange, isForOther, personName } from '@/space/display'
import { errorMessage, t } from '@/i18n'

usePageTitle(() => t.pages.myCourses)
const { notice, show, clear } = useNotice()

// After leaving a course: "Kurstan ayrıldınız." (kept in memory for one page change)
const flashKey = takeFlash()
const flash = flashKey ? flashText(flashKey) : null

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
    const [list] = await Promise.all([spaceMemberApi.myCourses(accountId, { page: 0, size: 100 }), loadOwnName(accountId)])
    if (mine !== token) return
    courses.value = list.items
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
</script>

<template>
  <div class="page">
    <div class="head">
      <h1>{{ t.pages.myCourses }}</h1>
      <RouterLink to="/my-courses/join" class="btn secondary" data-test="join">{{ t.myCourses.joinButton }}</RouterLink>
    </div>
    <PageMessage kind="success" :message="flash" />
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <SkeletonRows v-if="state === 'loading'" :rows="4" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
    <template v-else>
      <section v-if="events.length" class="upcoming" aria-labelledby="upcoming-title" data-test="upcoming">
        <h2 id="upcoming-title">{{ t.myCourses.upcomingTitle }}</h2>
        <ul class="rows" :aria-label="t.myCourses.upcomingLabel">
          <li v-for="e in events" :key="e.id" class="row surface" data-test="event">
            <p class="line muted">{{ e.courseName }}</p>
            <p class="title">{{ e.title }}</p>
            <p class="line">{{ formatEventRange(e.startsAt, e.endsAt) }}</p>
            <p v-if="e.place" class="line muted">{{ t.myCourses.place(e.place) }}</p>
          </li>
        </ul>
      </section>

      <section v-if="pending.length" class="upcoming" aria-labelledby="pending-title" data-test="pending">
        <h2 id="pending-title">{{ t.myCourses.pendingTitle }}</h2>
        <ul class="rows" :aria-label="t.myCourses.pendingLabel">
          <li v-for="j in pending" :key="j.id" class="row surface" data-test="pending-row">
            <p class="title">{{ j.courseName }}</p>
            <p class="line muted">{{ j.providerName }}</p>
            <p class="line" data-test="pending-name">{{ t.myCourses.forOther(joinName(j)) }}</p>
            <p class="line actions">
              <span class="pill warn" data-test="pending-pill"><span class="dot" aria-hidden="true" />{{ t.myCourses.pendingPill }}</span>
              <button type="button" class="btn quiet small" data-test="withdraw" @click="toWithdraw = j">{{ t.myCourses.withdraw }}</button>
            </p>
          </li>
        </ul>
      </section>

      <div v-if="empty" class="surface empty-box">
        <EmptyState :title="t.myCourses.emptyTitle" data-test="empty">
          <RouterLink to="/courses" class="btn">{{ t.myCourses.emptyAction }}</RouterLink>
        </EmptyState>
      </div>
      <ul v-else class="rows" :aria-label="t.myCourses.listLabel">
        <li v-for="c in courses" :key="rowKey(c)" class="row course-row surface" data-test="course">
          <div class="info">
            <RouterLink :to="`/courses/${encodeURIComponent(c.courseId)}`" class="title" data-test="course-link">{{ c.courseName }}</RouterLink>
            <p class="line muted">{{ c.providerName }}</p>
            <p v-if="forWhom(c)" class="line" data-test="for-whom">{{ forWhom(c) }}</p>
          </div>
          <RouterLink :to="`/my-courses/${encodeURIComponent(c.courseId)}`" class="space-link" data-test="space-link">{{ t.myCourses.goToSpace }}<AppIcon name="chevron-right" /></RouterLink>
        </li>
      </ul>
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
    </template>
  </div>
</template>

<style scoped>
/* The header and the content share one width, so the button sits near the content's right edge */
.page { max-width: var(--w-panel); }
.empty-box { padding: var(--s3) var(--s5); }
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3); margin-bottom: var(--s3); }
.head h1 { margin: 0; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); margin-top: var(--s2); }
.upcoming { margin-bottom: var(--s5); }
.upcoming h2 { margin-bottom: var(--s3); }
.rows { list-style: none; margin: var(--s3) 0 var(--s4); padding: 0; display: grid; gap: var(--s3); }
.upcoming .rows { margin-top: 0; }
.row { padding: var(--s4) var(--s5); }
.title { display: inline-flex; align-items: center; min-height: var(--target); margin: 0; font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; }
.upcoming .title { min-height: 0; }
/* info at the left, "Kurs alanına git →" at the right, both centred vertically */
.course-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); }
.course-row .info { flex: 1 1 14rem; min-width: 0; }
.space-link { display: inline-flex; align-items: center; gap: var(--s1); min-height: var(--target); font-weight: var(--fw-label); white-space: nowrap; }
.line { margin: 0; overflow-wrap: anywhere; }
</style>
