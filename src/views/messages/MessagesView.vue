<script setup lang="ts">
/**
 * Mesajlar (docs/tabs/messages.md, API doc 21): one screen for both sides. /messages and /messages/:id are the user's,
 * /panel/messages and /panel/messages/:id the kurum's (panel frame). From 960px wide there are two panes (the list, the open
 * thread); below that the list and the thread are separate screens (the :id address shows only the thread, with a way back).
 * The thread is read with the newest 30 messages, marked read, and polled every 10 s while open and visible; the list every 30 s.
 * Message bodies live in memory only: never in an address, a log or storage.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { makeBackend } from '@/chat/backend'
import { parseSort } from '@/chat/helpers'
import { useConversationList } from '@/chat/useConversationList'
import { usePolling } from '@/chat/usePolling'
import { useThread } from '@/chat/useThread'
import ConversationList from '@/components/chat/ConversationList.vue'
import MessageComposer from '@/components/chat/MessageComposer.vue'
import MessageThread from '@/components/chat/MessageThread.vue'
import ReportDialog from '@/components/chat/ReportDialog.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import BackLink from '@/components/ui/BackLink.vue'
import CourtLines from '@/components/ui/CourtLines.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { session } from '@/auth/session'
import { unread } from '@/composables/useUnreadNotifications'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { useProviderId } from '@/panel/useProviderId'
import { t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const { notice, show, clear } = useNotice()
usePageTitle(() => t.chat.title)

const providerSide = computed(() => String(route.name ?? '').startsWith('panel') || route.path.startsWith('/panel'))
const viewer = computed(() => (providerSide.value ? 'PROVIDER' : 'USER') as 'PROVIDER' | 'USER')
const basePath = computed(() => (providerSide.value ? '/panel/messages' : '/messages'))
const pid = useProviderId()
const ownerId = computed(() => (providerSide.value ? pid.value : session.state.accountId))
const backend = computed(() => (ownerId.value ? makeBackend(viewer.value, ownerId.value) : null))

const activeId = computed(() => {
  const raw = route.params.id
  const id = Array.isArray(raw) ? raw[0] : raw
  return id ? String(id) : null
})
const sort = computed(() => (providerSide.value ? parseSort(route.query.sort) : 'NEWEST'))
/** The address keeps the sort (only when it is not the default) while moving between threads. */
const keepQuery = computed(() => (sort.value === 'NEWEST' ? {} : { sort: sort.value }))
const listLink = computed(() => ({ path: basePath.value, query: keepQuery.value }))
/**
 * The way back above a thread: to the page the person came from when it is one of our own pages outside Mesajlar (e.g. the
 * application that said "Konuşmayı aç"), otherwise to the list. The previous address is the router's own history state.
 */
const cameFrom = computed<string | null>(() => {
  void route.fullPath
  const back: unknown = (router.options.history.state as { back?: unknown } | undefined)?.back
  if (typeof back !== 'string' || !back.startsWith('/') || back.startsWith('//')) return null
  return back === basePath.value || back.startsWith(basePath.value + '/') || back.startsWith(basePath.value + '?') ? null : back
})

const list = useConversationList(() => backend.value, () => sort.value)
const thread = useThread(() => backend.value, {
  onRead: (c) => {
    list.patch(c.id, { unreadCount: 0 })
    void unread.refresh()
  },
  onChanged: (c) => list.patch(c.id, c),
  onSent: (c) => list.patch(c.id, c, true),
})
const { conversation, messages, hasOlder, status, loadError, loadingOlder, sending, busy, actionError } = thread

watch(backend, () => void list.load(), { immediate: true })
watch(sort, () => void list.load())
watch([activeId, backend], () => void thread.open(activeId.value), { immediate: true })

usePolling(() => thread.poll(), 10_000)
usePolling(() => list.refresh(), 30_000)

function setSort(s: string): void {
  const query = { ...route.query }
  if (s === 'NEWEST') delete query.sort
  else query.sort = s
  void router.replace({ path: route.path, query })
}

// ---- send, block, report ----
const composer = ref<InstanceType<typeof MessageComposer> | null>(null)

async function onSend(body: string): Promise<void> {
  clear()
  if (await thread.send(body)) composer.value?.clear()
}

const blockOpen = ref(false)
async function confirmBlock(): Promise<void> {
  clear()
  await thread.block()
  blockOpen.value = false
}
async function unblock(): Promise<void> {
  clear()
  await thread.unblock()
}

const reportId = ref<string | null>(null)
function reported(): void {
  reportId.value = null
  show('success', t.report.sent)
}
</script>

<template>
  <!-- Design 3.0 (route meta design3): the user's pages wear the full theme; the kurum panel (/panel/messages) is the quiet version (class quiet, below) -->
  <div class="messages" :class="{ 'd3-theme d3-page': !providerSide, quiet: providerSide }">
    <div v-if="!providerSide" class="band d3-band" :class="{ 'band-open': activeId !== null }">
      <CourtLines class="court" />
      <div class="wrap">
        <BackLink v-if="activeId !== null && cameFrom" :to="cameFrom" :label="t.chat.backTo" />
        <BackLink v-else-if="activeId !== null" class="to-list" :to="listLink" :label="t.chat.backToList" />
        <h1 :class="{ 'visually-hidden-open': activeId !== null }">{{ t.chat.title }}</h1>
      </div>
    </div>
    <PageHeader v-else :title="t.chat.title" :class="{ 'thread-open': activeId !== null }" />
    <div :class="providerSide ? 'panel-body' : 'wrap body'">
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <div class="panes" :class="{ 'has-thread': activeId !== null }">
      <div class="pane-list">
        <ConversationList
          :items="list.items.value"
          :status="list.status.value"
          :error="list.error.value"
          :active-id="activeId"
          :viewer="viewer"
          :base-path="basePath"
          :query="keepQuery"
          :has-more="list.hasMore.value"
          :loading-more="list.loadingMore.value"
          :sort="sort"
          @more="list.more()"
          @retry="list.load()"
          @update:sort="setSort"
        />
      </div>

      <div class="pane-thread">
        <div v-if="activeId !== null && providerSide" class="back">
          <BackLink v-if="cameFrom" :to="cameFrom" :label="t.chat.backTo" />
          <BackLink v-else class="to-list" :to="listLink" :label="t.chat.backToList" />
        </div>
        <p v-if="activeId === null" class="muted pick state" data-test="pick">{{ t.chat.pickOne }}</p>
        <SkeletonRows v-else-if="status === 'loading' || status === 'idle'" class="state" :rows="4" />
        <ErrorState v-else-if="status === 'error'" class="state" :message="loadError" @retry="thread.open(activeId)" />
        <EmptyState v-else-if="status === 'notfound'" class="state" :title="t.chat.notFound" data-test="notfound">
          <RouterLink class="btn secondary" :to="listLink">{{ t.chat.backToList }}</RouterLink>
        </EmptyState>
        <MessageThread
          v-else-if="conversation"
          :conversation="conversation"
          :messages="messages"
          :viewer="viewer"
          :has-older="hasOlder"
          :loading-older="loadingOlder"
          @older="thread.older()"
          @report="(id: string) => (reportId = id)"
        >
          <template #actions>
            <button v-if="!conversation.blockedByMe" type="button" class="btn danger" :disabled="busy" data-test="block" @click="blockOpen = true">
              <AppIcon name="x-circle" />{{ t.chat.block }}
            </button>
          </template>
          <template #footer>
            <PageMessage kind="error" :message="actionError" />
            <MessageComposer v-if="conversation.canSend" ref="composer" :busy="sending" :quiet="providerSide" @send="onSend" />
            <div v-else class="blocked" data-test="blocked">
              <p>{{ conversation.blockedByMe ? t.chat.blockedByMe : t.chat.cannotSend }}</p>
              <button v-if="conversation.blockedByMe" type="button" class="btn secondary" :disabled="busy" data-test="unblock" @click="unblock">
                {{ t.chat.unblock }}
              </button>
            </div>
          </template>
        </MessageThread>
      </div>
    </div>
    </div>

    <ConfirmDialog
      :open="blockOpen"
      :title="t.chat.blockTitle"
      :text="t.chat.blockText"
      :confirm-label="t.chat.block"
      :busy="busy"
      undoable
      @confirm="confirmBlock"
      @cancel="blockOpen = false"
    />
    <ReportDialog :open="reportId !== null" target-type="MESSAGE" :target-id="reportId ?? ''" @close="reportId = null" @done="reported" />
  </div>
</template>

<style scoped>
.panes { display: grid; gap: var(--s4); }
.pane-list { padding: var(--s3); border-radius: var(--card-radius); background: var(--card-bg); }
/* the list pane and the thread pane are the same height: the list box goes down to the bottom with the thread */
.pane-thread { min-width: 0; height: var(--h-pane); min-height: var(--h-pane-min); display: flex; flex-direction: column; }
.pane-thread > :deep(.thread) { flex: 1; min-height: 0; }
.pick { margin: var(--s5) 0; text-align: center; }
.back { flex: none; }
.blocked { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3); }
.blocked p { margin: 0; color: var(--muted); }

/* Phones: the list and the thread are separate screens. An open conversation drops the big "Mesajlar" title (still there for screen readers):
   the back link is enough, and the card sits right under the site header (owner, 2026-12-18) */
@media (max-width: 599px) {
  .thread-open { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .has-thread .pane-thread { height: var(--h-pane-open); }
}
.has-thread .pane-list { display: none; }
.panes:not(.has-thread) .pane-thread { display: none; }

@media (min-width: 960px) {
  /* the list is beside the thread, so a link back to it is not needed */
  .back :deep(.to-list) { display: none; }
  .back:not(:has(> :not(.to-list))) { display: none; }
  .panes { grid-template-columns: var(--w-chat-list) minmax(0, 1fr); align-items: stretch; height: var(--h-pane); min-height: var(--h-pane-min); }
  .panes .pane-list { display: block; }
  .pane-list { height: 100%; overflow-y: auto; }
  .panes .pane-thread { display: flex; height: 100%; }
}

/* ---- Design 3.0 (the user's pages only: everything below sits under .d3-theme, so the kurum panel is untouched) ---- */
.d3-theme.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.d3-theme .wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.d3-theme .band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding: var(--s6) 0 var(--d3-band-bottom); }
.d3-theme .band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.d3-theme .court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.d3-theme .band .wrap { position: relative; }
.d3-theme .band :deep(a:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.d3-theme .band :deep(.back-link a) { color: var(--d3-on-band); font-weight: 700; }
.d3-theme h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); }
.d3-theme .body { position: relative; margin-top: calc(-1 * var(--d3-overlap-phone)); }
.d3-theme .pane-list { padding: var(--s3); border-radius: var(--d3-radius-card); background: var(--surface); }
.d3-theme .pane-thread { height: var(--d3-h-pane); min-height: var(--d3-h-pane-min); }
.d3-theme .state { padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.d3-theme .pick { flex: 1; display: grid; place-items: center; margin: 0; color: var(--muted); }
.d3-theme .blocked { padding: var(--s2) var(--s3); border-radius: var(--radius-pill); background: var(--d3-field); }
.d3-theme .blocked p { margin: 0; }
@media (min-width: 960px) {
  .d3-theme .body { margin-top: calc(-1 * var(--d3-overlap)); }
  .d3-theme .panes { grid-template-columns: var(--d3-w-chat-list) minmax(0, 1fr); height: var(--d3-h-pane); min-height: var(--d3-h-pane-min); }
  .d3-theme .pane-thread { height: 100%; }
  .d3-theme .band .to-list { display: none; }
}
@media (max-width: 599px) {
  .d3-theme h1 { font-size: var(--d3-fs-h1-phone); }
  /* an open conversation: a short band with just the way back; the name is in the thread's head; the title stays for screen readers */
  .d3-theme .band-open { padding: var(--s2) 0 calc(var(--d3-overlap-phone) - var(--s2)); }
  .d3-theme .visually-hidden-open { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .d3-theme .has-thread .pane-thread { height: var(--d3-h-pane-open); }
}

/* ---- The kurum panel (.quiet): two surface cards, a regular-size composer, no big band. The rules above that sit under .d3-theme also reach the panel frame, so these come last and are more specific ---- */
.messages.quiet .panes { gap: var(--s3); }
.messages.quiet .pane-list { padding: var(--s2); border-radius: var(--d3-radius-card); background: var(--surface); }
.messages.quiet .state { padding: var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); }
.messages.quiet .pick { flex: 1; display: grid; place-items: center; margin: 0; padding: var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); color: var(--muted); }
.messages.quiet .blocked { padding: var(--s2) var(--s3); border-radius: var(--radius); background: var(--d3-field); }
.messages.quiet .back { padding: var(--s2) var(--s3); }
@media (min-width: 960px) {
  .messages.quiet .panes { grid-template-columns: var(--d3-p-msg-list) minmax(0, 1fr); }
}
@media (max-width: 599px) {
  .messages.quiet .has-thread .pane-thread { height: var(--d3-h-pane); }
}
</style>
