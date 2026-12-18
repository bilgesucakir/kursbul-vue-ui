<script setup lang="ts">
/**
 * The left pane of Mesajlar: one row per conversation, newest first. The other side's name (the kurum for a user, with its logo or initials before the name, the
 * account holder for a kurum), the course, the last line ("Siz: " when we wrote it), a short time and the unread count as a
 * small number. The kurum side can sort (kept in the address by the parent). "Daha fazla göster" loads the next page.
 */
import { computed } from 'vue'
import type { LocationQueryRaw } from 'vue-router'
import type { ChatSide, ConversationSort } from '@/api/chat'
import { SORTS, otherName, previewLine, shortTime } from '@/chat/helpers'
import type { AnyConversation } from '@/chat/helpers'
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
  <section class="list" :aria-label="t.chat.listLabel">
    <!-- no visible "Sırala": the select says it by its options; the name stays for screen readers -->
    <div v-if="isProvider" class="sort">
      <select :value="sort" :aria-label="t.chat.sortLabel" data-test="sort" @change="onSort">
        <option v-for="s in SORTS" :key="s" :value="s">{{ t.chat.sort[s] }}</option>
      </select>
    </div>

    <SkeletonRows v-if="status === 'loading'" :rows="5" />
    <ErrorState v-else-if="status === 'error'" :message="error" @retry="emit('retry')" />
    <EmptyState v-else-if="items.length === 0" :title="isProvider ? t.chat.emptyProvider : t.chat.emptyUser" :level="2" data-test="list-empty">
      <RouterLink v-if="isProvider" class="btn secondary" to="/panel/applications">{{ t.chat.emptyProviderAction }}</RouterLink>
      <RouterLink v-else class="btn secondary" to="/courses">{{ t.chat.emptyUserAction }}</RouterLink>
    </EmptyState>
    <template v-else>
      <ul class="rows">
        <li v-for="c in items" :key="c.id" data-test="conversation">
          <RouterLink class="row" :class="{ active: c.id === activeId, unread: c.unreadCount > 0 }" :to="to(c)" :aria-current="c.id === activeId ? 'page' : undefined">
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
              <span v-if="c.unreadCount > 0" class="count" data-test="unread" :aria-label="t.chat.unread(c.unreadCount)">{{ c.unreadCount }}</span>
            </span>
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
.count {
  flex: none; min-width: 1.4rem; height: 1.4rem; padding: 0 6px; display: inline-grid; place-items: center;
  border-radius: var(--radius-pill); background: var(--primary); color: var(--on-primary); font-size: var(--fs-small); font-weight: var(--fw-strong);
}
.more { margin-top: var(--s3); }
</style>
