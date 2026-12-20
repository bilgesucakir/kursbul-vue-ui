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
import ErrorState from '@/components/ui/ErrorState.vue'
import NavLink from '@/components/ui/NavLink.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import CourtLines from '@/components/ui/CourtLines.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { session } from '@/auth/session'
import { unread as unreadCount } from '@/composables/useUnreadNotifications'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { currentProvider } from '@/panel/currentProvider'
import type { IconName } from '@/components/ui/AppIcon.vue'
import { formatNotificationTime, notificationDayKey, notificationDayLabel, notificationKind, notificationLink, notificationText } from '@/space/display'
import type { NotificationKind } from '@/space/display'
import { errorMessage, t } from '@/i18n'

const PAGE_SIZE = LIST_SIZE

const route = useRoute()
const router = useRouter()
const { notice, show, clear } = useNotice()
usePageTitle(() => t.notifications.title)

/** Design 3.0 is for the user's page only (route meta design3); the kurum panel (/panel/notifications) keeps its old look */
const providerSide = computed(() => String(route.name ?? '').startsWith('panel') || route.path.startsWith('/panel'))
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

/** Badge icon per kind; the colour comes from the kind class */
const KIND_ICON: Record<NotificationKind, IconName> = {
  application: 'apply', message: 'send', space: 'calendar', dues: 'tag', cancel: 'x-circle', match: 'type-education', other: 'bell',
}
const kindOf = (n: AppNotification): NotificationKind => notificationKind(n)

/** The user's page groups the rows by Istanbul day (list order is kept: newest first); the panel keeps one flat list. */
const groups = computed(() => {
  if (providerSide.value) return [{ key: 'all', label: '', rows: items.value }]
  const out: { key: string; label: string; rows: AppNotification[] }[] = []
  for (const n of items.value) {
    const key = notificationDayKey(n.createdAt)
    const last = out[out.length - 1]
    if (last && last.key === key) last.rows.push(n)
    else out.push({ key, label: notificationDayLabel(n.createdAt), rows: [n] })
  }
  return out
})

const hasUnread =computed(() => unreadCount.state.count > 0 || items.value.some((n) => !n.read))
const empty = computed(() => items.value.length === 0)
const to = (unread: boolean) => ({ path: route.path, query: unread ? { unread: '1' } : {} })
</script>

<template>
  <!-- Design 3.0 (route meta design3) for the user's page only; the kurum panel (/panel/notifications) keeps its old look -->
  <div class="inbox" :class="{ 'd3-theme d3-page': !providerSide, quiet: providerSide }">
    <div v-if="!providerSide" class="band d3-band">
      <CourtLines class="court" />
      <div class="wrap band-row">
        <h1>{{ t.notifications.title }}</h1>
      </div>
    </div>
    <!-- "Tümünü okundu işaretle" is a small double-tick button on the title row, shown only while something is unread -->
    <PageHeader v-else :title="t.notifications.title" />

    <div :class="providerSide ? 'panel-body' : 'wrap body'">
      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

      <div id="notif-fold" :class="['bar', { 'fold-open': foldOpen || providerSide }]">
        <nav :aria-label="t.notifications.filterLabel">
          <div class="seg">
            <NavLink :to="to(false)" :current="!onlyUnread">{{ t.notifications.all }}</NavLink>
            <NavLink :to="to(true)" :current="onlyUnread">{{ t.notifications.unread }}</NavLink>
          </div>
        </nav>
        <!-- the kurum panel: the small double-tick button is at the right end of the same row as Tümü / Okunmamış (owner, 2026-12-20) -->
        <button v-if="providerSide && hasUnread" type="button" class="btn secondary icon" :disabled="busy" :title="t.notifications.markAll" :aria-label="t.notifications.markAll" data-test="mark-all" @click="markAll">
          <AppIcon name="check-double" />
        </button>
        <button v-if="!providerSide && hasUnread" type="button" class="mark-all" :disabled="busy" :title="t.notifications.markAll" data-test="mark-all" @click="markAll">
          <AppIcon name="check-double" />
          <span class="mark-text">{{ t.notifications.markAll }}</span>
        </button>
      </div>

      <SkeletonRows v-if="state === 'loading'" :rows="5" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <div v-else-if="empty" class="empty-wrap">
        <span v-if="!providerSide" class="empty-icon" aria-hidden="true"><AppIcon name="bell" /></span>
        <EmptyState :title="onlyUnread ? t.notifications.emptyUnread : t.notifications.emptyAll" data-test="empty" />
      </div>
      <template v-else>
        <section v-for="g in groups" :key="g.key" class="day">
          <h2 v-if="g.label" class="day-label" data-test="day">{{ g.label }}</h2>
          <ul class="rows" :aria-label="t.notifications.listLabel">
            <li v-for="n in g.rows" :key="n.id" data-test="row" :class="{ unread: !n.read }">
              <component
                :is="link(n) ? 'a' : !n.read ? 'button' : 'div'"
                class="row surface"
                :class="[{ 'row-unread': !n.read }, providerSide ? `k-${kindOf(n)}` : '']"
                :href="href(n)"
                :type="!link(n) && !n.read ? 'button' : undefined"
                data-test="row-open"
                @click.prevent="open(n)"
              >
                <span class="dot" aria-hidden="true" />
                <span v-if="!providerSide" :class="['kind', `kind-${kindOf(n)}`]" :data-kind="kindOf(n)" data-test="kind" aria-hidden="true"><AppIcon :name="KIND_ICON[kindOf(n)]" /></span>
                <span class="main">
                  <span v-if="!n.read" class="visually-hidden">{{ t.notifications.unreadMark }}: </span>
                  <span class="sentence" data-test="sentence">{{ text(n) }}</span>
                  <span v-if="courseName(n)" class="course muted" data-test="course">{{ t.notifications.inCourse(courseName(n)) }}</span>
                </span>
                <span class="time muted" data-test="time">{{ formatNotificationTime(n.createdAt) }}</span>
                <AppIcon v-if="!providerSide && link(n)" class="go" name="chevron-right" aria-hidden="true" />
              </component>
            </li>
          </ul>
        </section>
        <PagerNav :total-pages="totalPages" />
      </template>
    </div>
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

/* ---- Design 3.0 (the user's page only: everything below sits under .d3-theme, so the kurum panel is untouched) ---- */
.d3-theme.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); min-height: 100%; }
.d3-theme .wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.d3-theme .band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 var(--d3-band-bottom); }
.d3-theme .band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.d3-theme .court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.d3-theme .band .wrap { position: relative; }
.d3-theme .band-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3); }
.d3-theme h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.d3-theme .mark-all { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--d3-h-seg); padding: 0 var(--s4); border: 0; border-radius: var(--radius-pill); background: var(--d3-glass-strong); color: var(--d3-on-band); font: inherit; font-weight: 700; cursor: pointer; }
.d3-theme .mark-all:hover:not(:disabled) { background: var(--d3-glass-hover); }
.d3-theme .mark-all:disabled { opacity: 0.6; cursor: default; }
.d3-theme .mark-all:focus-visible { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.d3-theme .body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }

/* Tümü / Okunmamış: a small switch at the right, like Yaklaşan / Geçmiş in Kurs alanı */
.d3-theme .bar { justify-content: space-between; margin-bottom: calc(var(--s7) + var(--s3)); }
.d3-theme .seg { display: inline-flex; gap: 0; padding: var(--s1); border-radius: var(--radius-pill); background: var(--surface); }
.d3-theme .seg :deep(a) { display: inline-flex; align-items: center; min-height: var(--s6); padding: 0 var(--s4); border: 0; border-radius: var(--radius-pill); background: transparent; color: var(--muted); font-size: var(--fs-small); font-weight: 700; text-decoration: none; }
.d3-theme .seg :deep(a:hover) { background: var(--d3-field-hover); color: var(--ink); }
.d3-theme .seg :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); }

/* day labels: quiet muted text, no pills */
.d3-theme .day { margin-bottom: var(--s5); }
.d3-theme .day-label { margin: 0 0 var(--s2); padding-inline: var(--s2); font-size: var(--fs-small); font-weight: 700; color: var(--muted); }
.d3-theme .rows { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--s2); }

.d3-theme .row { position: relative; display: grid; grid-template-columns: var(--d3-size-kind) minmax(0, 1fr) auto auto; align-items: center; column-gap: var(--s4); padding: var(--s3) var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); }
.d3-theme .row-unread { background: var(--d3-field); }
.d3-theme a.row:hover, .d3-theme button.row:hover { background: var(--d3-field-hover); }
.d3-theme a.row:focus-visible, .d3-theme button.row:focus-visible { outline: var(--ring) solid var(--d3-focus); outline-offset: var(--ring-offset); }
.d3-theme .dot { position: absolute; inset-inline-start: calc(var(--s4) + var(--d3-size-kind) - var(--d3-size-unread-dot)); top: calc(50% - var(--d3-size-kind) / 2 - var(--d3-size-unread-dot) / 4); width: var(--d3-size-unread-dot); height: var(--d3-size-unread-dot); z-index: 1; }
.d3-theme .unread .dot { background: var(--d3-saved); box-sizing: border-box; border: calc(var(--s1) / 2) solid var(--d3-field); }
.d3-theme .kind { display: grid; place-items: center; width: var(--d3-size-kind); height: var(--d3-size-kind); border-radius: 50%; background: var(--d3-field); color: var(--muted); }
.d3-theme .kind :deep(svg) { width: var(--d3-size-kind-icon); height: var(--d3-size-kind-icon); }
.d3-theme .row-unread .kind-other { background: var(--d3-field-hover); }
.d3-theme .kind-application { background: var(--d3-action); color: var(--d3-on-action); }
.d3-theme .kind-message { background: var(--d3-type-sports); color: var(--d3-on-type); }
.d3-theme .kind-space { background: var(--d3-type-music); color: var(--d3-on-type); }
.d3-theme .kind-dues { background: var(--d3-type-crafts); color: var(--d3-on-type); }
.d3-theme .kind-cancel { background: var(--d3-type-art); color: var(--d3-on-type); }
.d3-theme .kind-match { background: var(--d3-type-education); color: var(--d3-on-type); }
.d3-theme .sentence { font-weight: 800; color: var(--ink); }
.d3-theme .unread .sentence { font-weight: 900; }
.d3-theme .course { color: var(--muted); }
.d3-theme .time { justify-self: end; text-align: end; color: var(--muted); }
.d3-theme .go { width: var(--d3-size-kind-icon); height: var(--d3-size-kind-icon); color: var(--muted); }

.d3-theme .empty-wrap { display: grid; justify-items: center; gap: var(--s3); padding: var(--s6) var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); text-align: center; }
.d3-theme .empty-icon { display: grid; place-items: center; width: var(--d3-size-empty-icon); height: var(--d3-size-empty-icon); border-radius: 50%; background: var(--d3-field); color: var(--muted); }
.d3-theme .empty-icon :deep(svg) { width: var(--d3-size-kind); height: var(--d3-size-kind); }
.d3-theme .empty-wrap :deep(.empty) { padding: 0; }
.d3-theme .empty-wrap :deep(.empty-title) { margin: 0; font-size: var(--d3-fs-lead); font-weight: 800; }

@media (min-width: 960px) {
  .d3-theme .body { margin-top: calc(-1 * var(--d3-overlap)); }
}
@media (max-width: 599px) {
  .d3-theme h1 { font-size: var(--d3-fs-h1-phone); }
  .d3-theme .band-row { align-items: flex-start; }
  /* phone: the band holds only the title (the stripe stays clear); Tümü / Okunmamış and the mark-all button sit in one row below it */
  .d3-theme .band { padding-bottom: var(--s6); }
  .d3-theme .body { margin-top: 0; padding-top: var(--s4); }
  .d3-theme .bar { flex-wrap: nowrap; margin-bottom: var(--s4); }
  .d3-theme .mark-all { position: relative; flex: none; justify-content: center; width: var(--d3-h-seg); padding: 0; }
  .d3-theme .mark-all .mark-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .d3-theme .mark-all { background: var(--surface); color: var(--ink); }
  .d3-theme .mark-all:hover:not(:disabled) { background: var(--d3-field-hover); }
  .d3-theme .mark-all:focus-visible { outline-color: var(--d3-focus); }
  /* phone: the time goes under the title, the chevron stays at the right */
  .d3-theme .row { grid-template-columns: var(--d3-size-kind) minmax(0, 1fr) auto; column-gap: var(--s3); }
  .d3-theme .kind { grid-row: 1 / span 2; align-self: start; }
  .d3-theme .dot { top: calc(var(--s3) - var(--d3-size-unread-dot) / 4); }
  .d3-theme .main { grid-column: 2; }
  .d3-theme .time { grid-column: 2; grid-row: 2; justify-self: start; text-align: start; }
  .d3-theme .go { grid-column: 3; grid-row: 1 / span 2; }
}
@media (max-width: 959px) {
  .d3-theme .bar { display: flex; }
}

/* ---- The kurum panel (.quiet): compact rows with a slim bar in the kind colour (no round badge), a small unread dot, small tabs. The rules above that sit under .d3-theme
   also reach the panel frame, so these come last and are more specific ---- */
.inbox.quiet .bar { flex-wrap: nowrap; justify-content: space-between; margin-bottom: var(--s3); }
.inbox.quiet .seg { gap: var(--s1); padding: 0; background: transparent; }
.inbox.quiet .seg :deep(a) { min-height: var(--chip-h); padding: 0 var(--s3); background: var(--surface); }
.inbox.quiet .seg :deep(a:hover) { background: var(--d3-field-hover); }
.inbox.quiet .seg :deep(a[aria-current='page']) { background: var(--d3-action); color: var(--d3-on-action); }
.inbox.quiet .day { margin: 0; }
.inbox.quiet .rows { gap: var(--s1); }
.inbox.quiet .row { --kind: var(--muted); grid-template-columns: var(--s2) minmax(0, 1fr) auto; column-gap: var(--s3); min-height: var(--field-h); padding: var(--s2) var(--s3); border-radius: var(--radius); box-shadow: inset var(--d3-bar) 0 0 color-mix(in srgb, var(--kind) 55%, transparent); }
.inbox.quiet .row-unread { box-shadow: inset var(--d3-bar) 0 0 var(--kind); }
.inbox.quiet .k-application { --kind: var(--d3-action); }
.inbox.quiet .k-message { --kind: var(--d3-type-sports); }
.inbox.quiet .k-space { --kind: var(--d3-type-music); }
.inbox.quiet .k-dues { --kind: var(--d3-type-crafts); }
.inbox.quiet .k-cancel { --kind: var(--d3-type-art); }
.inbox.quiet .k-match { --kind: var(--d3-type-education); }
.inbox.quiet .dot { position: static; width: var(--s2); height: var(--s2); border: 0; }
.inbox.quiet .unread .dot { border: 0; background: var(--d3-saved); }
.inbox.quiet .sentence { font-weight: var(--fw-label); }
.inbox.quiet .unread .sentence { font-weight: var(--fw-strong); }
.inbox.quiet .time { font-size: var(--fs-small); }
.inbox.quiet .empty-wrap { padding: var(--s5) var(--s4); }
@media (max-width: 599px) {
  .inbox.quiet .row { grid-template-columns: var(--s2) minmax(0, 1fr); }
  .inbox.quiet .main { grid-column: 2; }
  .inbox.quiet .time { grid-column: 2; grid-row: 2; }
}
</style>
