<script setup lang="ts">
/**
 * The left pane of Mesajlar: one row per conversation, newest first. The other side's name (the kurum for a user, with its logo or initials before the name, the
 * account holder for a kurum), the course, the last line ("Siz: " when we wrote it), a short time and the unread count as a
 * small number. The kurum side can sort (kept in the address by the parent). "Daha fazla göster" loads the next page.
 */
import { computed } from 'vue'
import type { LocationQueryRaw } from 'vue-router'
import type { ChatSide, ConversationSort } from '@/api/chat'
import { SORTS, hueClass, otherName, previewLine, shortTime } from '@/chat/helpers'
import type { AnyConversation } from '@/chat/helpers'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import ProviderLogo from '@/components/ui/ProviderLogo.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { t } from '@/i18n'

const props = defineProps<{
  items: AnyConversation[]
  status: 'loading' | 'ready' | 'error'
  error: string | null
  activeId: string | null
  viewer: ChatSide
  basePath: string
  query: LocationQueryRaw
  hasMore: boolean
  loadingMore: boolean
  sort: ConversationSort
}>()
const emit = defineEmits<{ more: []; retry: []; 'update:sort': [sort: ConversationSort] }>()

const isProvider = computed(() => props.viewer === 'PROVIDER')
const to = (c: AnyConversation) => ({ path: `${props.basePath}/${encodeURIComponent(c.id)}`, query: props.query })

function onSort(e: Event): void {
  emit('update:sort', (e.target as HTMLSelectElement).value as ConversationSort)
}
</script>

<template>
  <section class="list" :class="{ quiet: isProvider }" :aria-label="t.chat.listLabel">
    <h2 class="list-title">{{ t.chat.listLabel }}</h2>
    <!-- no visible "Sırala": the select says it by its options; the name stays for screen readers -->
    <div v-if="isProvider" class="sort">
      <select :value="sort" :aria-label="t.chat.sortLabel" data-test="sort" @change="onSort">
        <option v-for="s in SORTS" :key="s" :value="s">{{ t.chat.sort[s] }}</option>
      </select>
    </div>

    <SkeletonRows v-if="status === 'loading'" :rows="5" />
    <ErrorState v-else-if="status === 'error'" :message="error" @retry="emit('retry')" />
    <!-- The kurum: only the plain line, no card and no button (owner 2026-12-23) -->
    <p v-else-if="items.length === 0 && isProvider" class="muted list-empty" data-test="list-empty">{{ t.chat.emptyProvider }}</p>
    <EmptyState v-else-if="items.length === 0" :title="t.chat.emptyUser" :level="2" data-test="list-empty">
      <RouterLink class="btn secondary" to="/courses">{{ t.chat.emptyUserAction }}</RouterLink>
    </EmptyState>
    <template v-else>
      <ul class="rows plain">
        <li v-for="c in items" :key="c.id" data-test="conversation">
          <RouterLink class="row" :class="[{ active: c.id === activeId, unread: c.unreadCount > 0 }, 'providerId' in c ? hueClass(c.providerId) : '']" :to="to(c)" :aria-current="c.id === activeId ? 'page' : undefined">
            <span class="top">
              <span class="who">
                <ProviderLogo v-if="'providerName' in c" :name="c.providerName" :logo="c.providerLogo" />
                <span class="name" data-test="name">{{ otherName(c) }}</span>
              </span>
              <span class="time muted" data-test="time">{{ shortTime(c.lastMessageAt) }}</span>
            </span>
            <span v-if="c.courseName" class="course muted" data-test="course">{{ c.courseName }}</span>
            <span class="bottom">
              <span class="preview" data-test="preview">{{ previewLine(c, viewer) }}</span>
              <span v-if="c.unreadCount > 0" class="count-badge" data-test="unread" :aria-label="t.chat.unread(c.unreadCount)">{{ c.unreadCount }}</span>
            </span>
            <AppIcon class="go" name="chevron-right" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
      <button v-if="hasMore" type="button" class="btn quiet more" :disabled="loadingMore" data-test="more" @click="emit('more')">
        {{ loadingMore ? t.ui.loading : t.chat.more }}
      </button>
    </template>
  </section>
</template>

<style scoped>
.list { min-width: 0; }
.list-empty { margin: var(--s2) 0 0; }
.sort { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s3); }
.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s1); }
.row {
  display: grid; gap: var(--s1); min-height: var(--target); padding: var(--s3) var(--s4);
  border-radius: var(--radius); color: var(--ink); text-decoration: none;
}
.row:hover { background: var(--sunk); text-decoration: none; }
.row.active { background: var(--primary-soft); }
.top, .bottom { display: flex; align-items: baseline; justify-content: space-between; gap: var(--s3); min-width: 0; }
.who { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.name { font-weight: var(--fw-label); overflow-wrap: anywhere; }
.unread .name, .unread .preview { font-weight: var(--fw-strong); }
.time { flex: none; white-space: nowrap; }
.course { overflow-wrap: anywhere; }
.preview { min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.unread .preview { color: var(--ink); }
.more { margin-top: var(--s3); }
.list-title, .go { display: none; }

/* Design 3.0 (the user's Mesajlar; the kurum panel has no .d3-theme and keeps its look). The row is a grid: logo | name, course, last line | time, count | chevron. */
.hue-0 { --hue: var(--d3-type-sports); }
.hue-1 { --hue: var(--d3-type-art); }
.hue-2 { --hue: var(--d3-type-music); }
.hue-3 { --hue: var(--d3-type-crafts); }
.hue-4 { --hue: var(--d3-type-education); }
.d3-theme .list-title { display: block; margin: 0 0 var(--s3); padding-left: var(--s3); border-left: var(--d3-bar) solid var(--d3-type-music); font-size: var(--d3-fs-row); font-weight: 900; line-height: 1.2; }
.d3-theme .rows { gap: var(--s2); }
.d3-theme .row {
  grid-template-columns: var(--d3-size-chat-logo) minmax(0, 1fr) auto auto; column-gap: var(--s3); row-gap: 0; align-items: center;
  padding: var(--s3); border-radius: var(--d3-radius-card);
}
.d3-theme .top, .d3-theme .who, .d3-theme .bottom { display: contents; }
.d3-theme .row :deep(.provider-logo) { grid-column: 1; grid-row: 1 / span 3; width: var(--d3-size-chat-logo); height: var(--d3-size-chat-logo); border-radius: var(--d3-radius-logo); }
.d3-theme .row :deep(.provider-logo.initials) { background: var(--hue, var(--d3-action)); color: var(--d3-on-type); font-weight: 900; }
.d3-theme .name { grid-column: 2; grid-row: 1; min-width: 0; font-weight: 900; display: flex; align-items: center; gap: var(--s2); }
.d3-theme .time { grid-column: 3; grid-row: 1; font-size: var(--fs-small); }
.d3-theme .course {
  grid-column: 2 / span 2; grid-row: 2; justify-self: start; max-width: 100%; margin: var(--s1) 0; padding: 0 var(--s3); border-radius: var(--radius-pill);
  background: var(--d3-action-soft); color: var(--ink); font-size: var(--fs-tag); font-weight: 700; line-height: 1.6; overflow-wrap: anywhere; /* smaller than the last line, a label (owner 2026-12-23) */
}
.d3-theme .preview { grid-column: 2; grid-row: 3; }
.d3-theme .count-badge { grid-column: 3; grid-row: 3; justify-self: end; min-width: var(--d3-size-unread-dot); padding: 0 var(--s2); border-radius: var(--radius-pill); background: var(--d3-type-art); color: var(--d3-on-type); font-size: var(--fs-small); font-weight: 800; text-align: center; }
.d3-theme .unread .name::before { content: ''; flex: none; width: var(--d3-size-unread-dot); height: var(--d3-size-unread-dot); border-radius: 50%; background: var(--d3-type-art); }
.d3-theme .unread .time { color: var(--ink); font-weight: 700; }
.d3-theme .go { display: block; grid-column: 4; grid-row: 1 / span 3; color: var(--muted); }
.d3-theme .row.active .go { color: var(--d3-link); }
.d3-theme .row:hover { background: var(--d3-field); }
.d3-theme .row.active { background: var(--d3-field-hover); box-shadow: inset var(--d3-bar) 0 0 var(--d3-action); }
.d3-theme .sort select { border-radius: var(--radius-pill); }

/* The kurum panel (.quiet): compact rows, name | time over course and last line | unread count; the other side has no logo, so the grid has two columns and no chevron */
.list.quiet .list-title { margin: 0 0 var(--s2); padding: var(--s1) var(--s3) 0; border: 0; font-size: var(--fs-item); font-weight: var(--fw-strong); }
.list.quiet .sort select { border-radius: var(--radius); }
.list.quiet .rows { gap: var(--s0); }
.list.quiet .top, .list.quiet .who, .list.quiet .bottom { display: contents; }
.list.quiet .row { grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--s3); padding: var(--s2) var(--s3); border-radius: var(--radius); }
.list.quiet .row:hover { background: var(--d3-field); }
.list.quiet .row.active { background: var(--d3-action-soft); box-shadow: inset var(--d3-bar) 0 0 var(--d3-action); }
.list.quiet .name { grid-column: 1; grid-row: 1; font-weight: var(--fw-label); }
.list.quiet .unread .name { font-weight: var(--fw-strong); }
.list.quiet .time { grid-column: 2; grid-row: 1; font-size: var(--fs-small); }
.list.quiet .course { grid-column: 1 / -1; grid-row: 2; justify-self: start; margin: 0; padding: 0; border-radius: 0; background: none; color: var(--muted); font-weight: inherit; }
.list.quiet .preview { grid-column: 1; grid-row: 3; font-size: var(--fs-small); }
.list.quiet .count-badge { grid-column: 2; grid-row: 3; font-weight: var(--fw-strong); }
.list.quiet .go { display: none; }
</style>
