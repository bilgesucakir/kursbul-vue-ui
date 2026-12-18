<script setup lang="ts">
/**
 * Bildirimler (docs/tabs/notifications.md, API doc 20): the in-app inbox of any signed-in account, newest first, with
 * Tümü / Okunmamış in the address (?unread=1&page=). One component for /notifications (users, public frame) and
 * /panel/notifications (provider managers, panel frame): the words and links follow the account type. A notification holds ids
 * and a status only, so the sentence comes from the type and the status; the course name is added best effort from a list
 * the account can already read (Kurslarım and Başvurularım for users, the kurum's courses for managers); a new message has only a
 * conversation id, so its course comes from the account's conversation list (one request each, never one per notification). Opening a row marks it read first.
 */
import { LIST_SIZE } from '@/pageSize'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { applicationApi } from '@/api/applications'
import { providerChatApi, userChatApi } from '@/api/chat'
import { courseApi } from '@/api/courses'
import { notificationApi, spaceMemberApi } from '@/api/courseSpace'
import type { AppNotification } from '@/api/courseSpace'
import PageHeader from '@/components/panel/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import NavLink from '@/components/ui/NavLink.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { session } from '@/auth/session'
import { unread as unreadCount } from '@/composables/useUnreadNotifications'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { currentProvider } from '@/panel/currentProvider'
import { formatNotificationTime, notificationLink, notificationText } from '@/space/display'
import { errorMessage, t } from '@/i18n'

const PAGE_SIZE = LIST_SIZE

const route = useRoute()
const router = useRouter()
const { notice, show, clear } = useNotice()
usePageTitle(() => t.notifications.title)

const manager = computed(() => session.isProviderManager.value)
const onlyUnread = computed(() => route.query.unread === '1')
/** Phone: Tümü / Okunmamış sits behind the funnel; it is filled while Okunmamış is picked (owner, 2026-12-18) */
const foldOpen = ref(false)
const page = usePage()

const items = ref<AppNotification[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const busy = ref(false)
let token = 0

async function load(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await notificationApi.list(accountId, onlyUnread.value, { page: page.value - 1, size: PAGE_SIZE })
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
watch(() => route.fullPath, () => void load(), { immediate: true })

// ---- course names, best effort: no name means the line is left out ----
const courseNames = ref<Record<string, string>>({})
/** conversation id -> the course the conversation is about (conversations without a course are left out). */
const conversationCourses = ref<Record<string, string>>({})

async function loadCourseNames(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId) return
  try {
    await session.ensureAccount()
  } catch {
    return
  }
  const size = { page: 0, size: 100 }
  const names: Record<string, string> = {}
  const conversations: Record<string, string> = {}
  const addConversations = (items: { id: string; courseName: string | null }[]) => {
    for (const c of items) if (c.courseName) conversations[c.id] = c.courseName
  }
  const jobs: Promise<void>[] = []
  if (session.isProviderManager.value) {
    try {
      if (currentProvider.state.status === 'idle') await currentProvider.load()
    } catch {
      // names are a bonus
    }
    const providerId = currentProvider.state.selectedId
    if (!providerId) return
    jobs.push(courseApi.list(providerId, size).then((res) => { for (const c of res.items) names[c.id] = c.name }))
    jobs.push(providerChatApi.list(providerId, 'NEWEST', 0, 100).then((res) => addConversations(res.items)))
  } else {
    jobs.push(spaceMemberApi.myCourses(accountId, size).then((res) => { for (const c of res.items) names[c.courseId] = c.courseName }))
    // applications to courses the user is not (yet) in: a rejected, tryout or submitted application still has its course name
    jobs.push(applicationApi.list(accountId, size).then((res) => { for (const a of res.items) if (a.courseId && !names[a.courseId]) names[a.courseId] = a.courseName }))
    jobs.push(userChatApi.list(accountId, 0, 100).then((res) => addConversations(res.items)))
  }
  // each list is best effort on its own: a failed one only leaves its lines out
  await Promise.allSettled(jobs)
  courseNames.value = names
  conversationCourses.value = conversations
}
void loadCourseNames()

const text = (n: AppNotification): string => notificationText(n, manager.value)
const link = (n: AppNotification): string | null => notificationLink(n, manager.value)
// A dues reminder names its course in the sentence, so there is no extra course line (and, as for other types, no sender line).
const courseName = (n: AppNotification): string => {
  if (n.type === 'DUES_REMINDER') return ''
  if (n.type === 'NEW_MESSAGE') return n.payload.conversationId ? (conversationCourses.value[n.payload.conversationId] ?? '') : ''
  return n.payload.courseId ? (courseNames.value[n.payload.courseId] ?? '') : ''
}
const href = (n: AppNotification): string | undefined => {
  const l = link(n)
  return l ? router.resolve(l).href : undefined
}

/** Marks one row read (a failure is ignored: opening still works) and tells the bell. */
async function markRead(n: AppNotification): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId || n.read) return
  try {
    await notificationApi.markRead(accountId, n.id)
    n.read = true
    void unreadCount.refresh()
  } catch {
    // the row stays unread; the bell keeps its number
  }
}

async function open(n: AppNotification): Promise<void> {
  await markRead(n)
  const l = link(n)
  if (l) await router.push(l)
}

async function markAll(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId || busy.value) return
  busy.value = true
  clear()
  try {
    await notificationApi.markAllRead(accountId)
    unreadCount.set(0)
    await load()
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    busy.value = false
  }
}

const hasUnread = computed(() => unreadCount.state.count > 0 || items.value.some((n) => !n.read))
const empty = computed(() => items.value.length === 0)
const to = (unread: boolean) => ({ path: route.path, query: unread ? { unread: '1' } : {} })
</script>

<template>
  <div class="inbox">
    <!-- "Tümünü okundu işaretle" is a small double-tick button on the title row, shown only while something is unread -->
    <PageHeader :title="t.notifications.title">
      <button v-if="hasUnread" type="button" class="btn secondary icon" :disabled="busy" :title="t.notifications.markAll" :aria-label="t.notifications.markAll" data-test="mark-all" @click="markAll">
        <AppIcon name="check-double" />
      </button>
      <FilterToggle :filled="onlyUnread" :expanded="foldOpen" controls="notif-fold" @click="foldOpen = !foldOpen" />
    </PageHeader>
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <div id="notif-fold" :class="['bar', { 'fold-open': foldOpen }]">
      <nav :aria-label="t.notifications.filterLabel">
        <div class="seg">
          <NavLink :to="to(false)" :current="!onlyUnread">{{ t.notifications.all }}</NavLink>
          <NavLink :to="to(true)" :current="onlyUnread">{{ t.notifications.unread }}</NavLink>
        </div>
      </nav>
    </div>

    <SkeletonRows v-if="state === 'loading'" :rows="5" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
    <EmptyState v-else-if="empty" :title="onlyUnread ? t.notifications.emptyUnread : t.notifications.emptyAll" data-test="empty" />
    <template v-else>
      <ul class="rows" :aria-label="t.notifications.listLabel">
        <li v-for="n in items" :key="n.id" data-test="row" :class="{ unread: !n.read }">
          <component
            :is="link(n) ? 'a' : !n.read ? 'button' : 'div'"
            class="row surface"
            :href="href(n)"
            :type="!link(n) && !n.read ? 'button' : undefined"
            data-test="row-open"
            @click.prevent="open(n)"
          >
            <span class="dot" aria-hidden="true" />
            <span class="main">
              <span v-if="!n.read" class="visually-hidden">{{ t.notifications.unreadMark }}: </span>
              <span class="sentence" data-test="sentence">{{ text(n) }}</span>
              <span v-if="courseName(n)" class="course muted" data-test="course">{{ t.notifications.inCourse(courseName(n)) }}</span>
            </span>
            <span class="time muted" data-test="time">{{ formatNotificationTime(n.createdAt) }}</span>
          </component>
        </li>
      </ul>
      <PagerNav :total-pages="totalPages" />
    </template>
  </div>
</template>

<style scoped>
.bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3); margin-bottom: var(--gap-block); }
.rows { margin: 0 0 var(--s4); gap: var(--s2); }
.row {
  display: flex; align-items: center; gap: var(--s3); width: 100%; min-height: var(--target);
  padding: var(--s3) var(--s4); font: inherit; color: var(--ink); text-align: start; text-decoration: none;
  border: 0; cursor: default;
}
a.row, button.row { cursor: pointer; }
a.row:hover, button.row:hover { background: var(--sunk); text-decoration: none; }
/* A small dot marks an unread row; read rows keep the space so the text lines up */
.dot { flex: none; width: var(--s2); height: var(--s2); border-radius: 50%; background: transparent; }
.unread .dot { background: var(--primary); }
.main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--s1); }
.sentence { overflow-wrap: anywhere; }
.unread .sentence { font-weight: var(--fw-strong); }
.course { overflow-wrap: anywhere; }
.time { flex: none; white-space: nowrap; }
@media (max-width: 599px) {
  .bar:not(.fold-open) { display: none; }
}
</style>
