<script setup lang="ts">
/**
 * The right pane of Mesajlar: the other side's name and the course, the messages oldest first (own on the right on
 * --primary-soft, the other side's on the left on --surface), a date line between days and "Daha eski mesajlar" at the top.
 * Text only: bodies are shown with `white-space: pre-wrap` inside {{ }}, never as markup. The pane scrolls itself:
 * to the bottom when the first messages arrive, and to the bottom when a new one arrives while the reader is near it;
 * when older messages are added at the top the scroll position stays where it was.
 * "Şikayet et" appears under a message of the other side (on hover or focus on a desktop, always on touch).
 */
import { computed, nextTick, ref, watch } from 'vue'
import type { ChatMessage, ChatSide } from '@/api/chat'
import { clockTime, hueClass, isStepLine, otherName, stepLink, stepText, withDayLines } from '@/chat/helpers'
import type { AnyConversation } from '@/chat/helpers'
import AppIcon from '@/components/ui/AppIcon.vue'
import ProviderLogo from '@/components/ui/ProviderLogo.vue'
import { t } from '@/i18n'

const props = defineProps<{
  conversation: AnyConversation
  messages: ChatMessage[]
  /** Whose side is reading: chooses the wording and the link of step lines. */
  viewer?: ChatSide
  hasOlder: boolean
  loadingOlder: boolean
}>()
const emit = defineEmits<{ older: []; report: [messageId: string] }>()

const scroller = ref<HTMLElement | null>(null)
const items = computed(() => withDayLines(props.messages))
/** A user reads the kurum's name and the course's name as links to their public pages; for the kurum the course opens in the panel. */
const providerLink = computed(() => ('providerId' in props.conversation && props.viewer !== 'PROVIDER' ? `/providers/${encodeURIComponent(props.conversation.providerId)}` : null))
const courseLink = computed(() => (props.conversation.courseId ? `${props.viewer === 'PROVIDER' ? '/panel' : ''}/courses/${encodeURIComponent(props.conversation.courseId)}` : null))
let before = { height: 0, top: 0, first: '', last: '', count: 0, nearBottom: true }

// remember how the pane looked just before the list changes
watch(
  () => props.messages,
  () => {
    const el = scroller.value
    before = {
      height: el?.scrollHeight ?? 0,
      top: el?.scrollTop ?? 0,
      first: before.first,
      last: before.last,
      count: before.count,
      nearBottom: el ? el.scrollHeight - el.scrollTop - el.clientHeight < 80 : true,
    }
  },
  { flush: 'pre' },
)
watch(
  () => props.messages,
  async (now) => {
    await nextTick()
    const el = scroller.value
    if (!el) return
    const first = now[0]?.id ?? ''
    const last = now[now.length - 1]?.id ?? ''
    if (before.count === 0 && now.length > 0) {
      el.scrollTop = el.scrollHeight
    } else if (first !== before.first && last === before.last) {
      // older messages were added above: keep what the reader was looking at
      el.scrollTop = before.top + (el.scrollHeight - before.height)
    } else if (last !== before.last && (before.nearBottom || now[now.length - 1]?.own)) {
      el.scrollTop = el.scrollHeight
    }
    before.first = first
    before.last = last
    before.count = now.length
  },
  { flush: 'post', immediate: true },
)
</script>

<template>
  <section class="thread" :class="['providerId' in conversation ? hueClass(conversation.providerId) : '', { quiet: viewer === 'PROVIDER' }]" :aria-label="t.chat.threadLabel">
    <header class="head">
      <div class="who">
        <ProviderLogo v-if="'providerName' in conversation" :name="conversation.providerName" :logo="conversation.providerLogo" />
        <div class="who-text">
        <h2 class="title" data-test="thread-name">
          <RouterLink v-if="providerLink" :to="providerLink" class="head-link" data-test="thread-provider-link">{{ otherName(conversation) }}</RouterLink>
          <template v-else>{{ otherName(conversation) }}</template>
        </h2>
        <p v-if="conversation.courseName" class="course muted" data-test="thread-course">
          <RouterLink v-if="courseLink" :to="courseLink" class="head-link" data-test="thread-course-link">{{ conversation.courseName }}</RouterLink>
          <template v-else>{{ conversation.courseName }}</template>
        </p>
        </div>
      </div>
      <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
    </header>

    <div ref="scroller" class="scroll" data-test="scroller">
      <button v-if="hasOlder" type="button" class="btn quiet older" :disabled="loadingOlder" data-test="older" @click="emit('older')">
        {{ loadingOlder ? t.chat.olderLoading : t.chat.older }}
      </button>
      <p v-if="messages.length === 0" class="muted empty" data-test="no-messages">{{ t.chat.noMessages }}</p>
      <ul class="messages">
        <template v-for="it in items" :key="it.key">
          <li v-if="it.kind === 'day'" class="day muted" :class="{ today: it.label === t.chat.today }" data-test="day">{{ it.label }}</li>
          <li v-else-if="isStepLine(it.message) && it.message.event" class="step muted" data-test="step">
            <AppIcon class="step-icon" name="info" aria-hidden="true" />
            <RouterLink class="step-link" :to="stepLink(it.message.event.applicationId, viewer ?? 'USER')" data-test="step-link">
              <span data-test="step-text">{{ stepText(it.message.event, viewer ?? 'USER') }}</span>
              <span data-test="msg-time">{{ clockTime(it.message.createdAt) }}</span>
            </RouterLink>
          </li>
          <li v-else class="msg" :class="it.message.own ? 'own' : 'other'" data-test="message">
            <div class="bubble">
              <p class="body" data-test="body">{{ it.message.body ?? '' }}</p>
              <p class="meta muted">
                <button v-if="!it.message.own" type="button" class="report" data-test="report" :title="t.chat.report" :aria-label="t.chat.report" @click="emit('report', it.message.id)">
                  <AppIcon name="flag" />
                </button>
                <span data-test="msg-time">{{ clockTime(it.message.createdAt) }}</span>
              </p>
            </div>
          </li>
        </template>
      </ul>
    </div>

    <div class="foot"><slot name="footer" /></div>
  </section>
</template>

<style scoped>
.thread { display: flex; flex-direction: column; min-width: 0; min-height: 0; height: 100%; background: var(--inset-bg); border-radius: var(--card-radius); overflow: hidden; }
.head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--s2) var(--s3); padding: var(--s3) var(--s4); background: var(--surface); }
.who { display: flex; align-items: center; gap: var(--s3); min-width: 0; }
.who-text { min-width: 0; }
.title { margin: 0; font-size: var(--fs-item); overflow-wrap: anywhere; }
.course { margin: 0; overflow-wrap: anywhere; }
.head-link { color: inherit; }
.head-link:hover { color: var(--primary-hover); }
.course .head-link { color: var(--muted); }
.actions { display: flex; flex-wrap: wrap; gap: var(--s2); }
/* Phones: "Engelle" does not take its own row; it sits at the right of the name row, compact */
@media (max-width: 599px) {
  .head { flex-wrap: nowrap; padding-block: var(--s2); }
  .who { flex: 1 1 auto; }
  .actions { flex: none; flex-wrap: nowrap; }
  .actions :deep(.btn) { min-height: var(--chip-h); padding-inline: var(--s3); font-size: var(--fs-small); }
}
.scroll { flex: 1; min-height: 0; overflow-y: auto; padding: var(--s4); overscroll-behavior: contain; }
.older { display: block; margin: 0 auto var(--s3); }
.empty { text-align: center; }
.messages { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s2); }
.day { align-self: center; margin: var(--s3) 0 var(--s1); padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--neutral-soft); }
.step { align-self: center; max-width: 90%; text-align: center; font-size: var(--fs-small); }
.step-link { display: inline-flex; flex-wrap: wrap; justify-content: center; gap: 0 var(--s2); color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.step-link:hover, .step-link:focus-visible { text-decoration: underline; }
.msg { display: flex; }
.msg.own { justify-content: flex-end; }
.bubble { max-width: min(var(--w-bubble), 85%); padding: var(--s2) var(--s3); border-radius: var(--card-radius); background: var(--card-bg); }
.own .bubble { background: var(--primary-soft); }
.body { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.meta { display: flex; align-items: center; gap: var(--s2); margin: var(--s1) 0 0; }
/* The time always sits at the right edge; the report flag (if any) at the left */
.meta [data-test="msg-time"] { margin-left: auto; }
/* A small flag button at the left of the bubble: a quiet background, no border */
.report { display: inline-flex; align-items: center; justify-content: center; padding: 0; border: 0; background: none; color: var(--error); cursor: pointer; } /* every report flag is a bare red icon: no background, no padding (owner, 2026-12-18) */
.report:hover, .report:focus-visible { color: var(--error); filter: brightness(1.25); }
.foot { padding: var(--s3) var(--s4); background: var(--surface); }
.foot:empty { display: none; }

/* Design 3.0 (the user's Mesajlar; every rule is under .d3-theme, so the kurum panel keeps its look): a surface pane, a head with the logo, bubbles in action blue and surface */
.hue-0 { --hue: var(--d3-type-sports); }
.hue-1 { --hue: var(--d3-type-art); }
.hue-2 { --hue: var(--d3-type-music); }
.hue-3 { --hue: var(--d3-type-crafts); }
.hue-4 { --hue: var(--d3-type-education); }
.step-icon { display: none; }
.d3-theme .thread { background: var(--surface); border-radius: var(--d3-radius-card); }
.d3-theme .head { padding: var(--s3) var(--s4); background: var(--surface); box-shadow: inset 0 var(--d3-bar) 0 var(--hue, var(--d3-type-sports)); }
.d3-theme .head :deep(.provider-logo) { width: var(--d3-size-chat-logo); height: var(--d3-size-chat-logo); border-radius: var(--d3-radius-logo); }
.d3-theme .head :deep(.provider-logo.initials) { background: var(--hue, var(--d3-action)); color: var(--d3-on-type); font-weight: 900; }
.d3-theme .title { font-size: var(--d3-fs-row); font-weight: 900; }
.d3-theme .head-link:hover { color: var(--d3-link); }
.d3-theme .course { display: inline-block; margin-top: var(--s1); padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--d3-action-soft); font-size: var(--fs-small); font-weight: 700; }
.d3-theme .course, .d3-theme .course .head-link { color: var(--ink); }
.d3-theme .actions :deep(.btn) { border-radius: var(--radius-pill); font-weight: 700; }
.d3-theme .scroll { background: var(--d3-field); padding: var(--s4); }
.d3-theme .older { border-radius: var(--radius-pill); }
.d3-theme .messages { gap: var(--s2); }
.d3-theme .day { padding: var(--s1) var(--s3); border-radius: var(--radius-pill); background: color-mix(in srgb, var(--d3-type-music) 22%, var(--surface)); color: var(--ink); font-size: var(--fs-small); font-weight: 700; }
.d3-theme .day.today { background: var(--d3-action-soft-hover); }
.d3-theme .step { display: inline-flex; align-items: center; gap: var(--s2); color: var(--muted); font-weight: 600; }
.d3-theme .step .step-icon { display: block; flex: none; }
.d3-theme .bubble { padding: var(--s2) var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); color: var(--ink); }
.d3-theme .msg.other .bubble { border-bottom-left-radius: var(--d3-radius-bubble-corner); box-shadow: inset var(--d3-bar) 0 0 var(--hue, transparent); padding-left: calc(var(--s4) + var(--d3-bar)); }
.d3-theme .own .bubble { border-bottom-right-radius: var(--d3-radius-bubble-corner); background: var(--d3-action); color: var(--d3-on-action); }
.d3-theme .meta { margin-top: var(--s1); font-size: var(--fs-small); }
.d3-theme .own .meta { color: var(--d3-on-band-soft); }
.d3-theme .report { color: var(--d3-saved); }
.d3-theme .report:hover, .d3-theme .report:focus-visible { color: var(--d3-saved); }
.d3-theme .foot { padding: var(--s3) var(--s4); background: var(--surface); }

/* The kurum panel (.quiet): a surface card, a plain head, bubbles in blue (own) and the field colour (other), nothing loud */
.thread.quiet .head { padding: var(--s2) var(--s4); box-shadow: none; background: color-mix(in srgb, var(--d3-field) 55%, var(--surface)); } /* a shade apart from the message space (owner 2026-12-23) */
.thread.quiet .title { font-size: var(--fs-item); font-weight: var(--fw-strong); }
.thread.quiet .course { display: block; margin: 0; padding: 0; border-radius: 0; background: none; font-weight: inherit; }
.thread.quiet .course, .thread.quiet .course .head-link { color: var(--muted); }
.thread.quiet .actions :deep(.btn) { border-radius: var(--radius); font-weight: var(--fw-label); }
.thread.quiet .scroll { background: var(--surface); padding: var(--s3) var(--s4); }
.thread.quiet .older { border-radius: var(--radius); }
.thread.quiet .day { background: var(--d3-field); color: var(--muted); font-weight: var(--fw-label); }
.thread.quiet .day.today { background: var(--d3-action-soft); color: var(--ink); }
.thread.quiet .bubble { padding: var(--s2) var(--s3); border-radius: var(--radius); background: var(--d3-field); }
.thread.quiet .msg.other .bubble { box-shadow: none; padding-left: var(--s3); border-bottom-left-radius: var(--d3-radius-bubble-corner); }
.thread.quiet .own .bubble { background: var(--d3-action); border-bottom-right-radius: var(--d3-radius-bubble-corner); }
.thread.quiet .foot { padding: var(--s2) var(--s4) var(--s3); }
</style>
