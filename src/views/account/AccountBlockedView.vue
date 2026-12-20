<script setup lang="ts">
/**
 * Engellenen kurumlar (API doc 21): the kurums this USER account blocked in chat, by name, with the date. "Engeli kaldır" calls
 * the thread's unblock (there is one thread per kurum) and takes the row off the list. A provider manager has no such list.
 */
import { onMounted, ref } from 'vue'
import { userChatApi } from '@/api/chat'
import type { BlockedProvider } from '@/api/chat'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useAccountContext } from '@/account/context'
import { session } from '@/auth/session'
import { formatDate } from '@/format'
import { errorMessage, t } from '@/i18n'

const ctx = useAccountContext()
const items = ref<BlockedProvider[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const busyId = ref<string | null>(null)

async function load(): Promise<void> {
  const id = session.state.accountId
  // A provider manager has no such list (UX only; the API decides): nothing to ask.
  if (!id) return
  if (session.state.accountType === 'PROVIDER_MANAGER') {
    state.value = 'ready'
    return
  }
  state.value = 'loading'
  loadError.value = null
  try {
    items.value = await userChatApi.blocks(id)
    state.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(load)

async function unblock(row: BlockedProvider): Promise<void> {
  const id = session.state.accountId
  if (!id || busyId.value) return
  busyId.value = row.conversationId
  ctx.notify(null)
  try {
    await userChatApi.unblock(id, row.conversationId)
    items.value = items.value.filter((x) => x.conversationId !== row.conversationId)
    ctx.notify({ kind: 'success', text: t.chatEntry.blocked.unblocked(row.providerName) })
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <section aria-labelledby="blocked-title">
    <h2 id="blocked-title">{{ t.chatEntry.blocked.title }}</h2>
    <div class="surface">
      <SkeletonRows v-if="state === 'loading'" :rows="3" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <p v-else-if="items.length === 0" class="empty" data-test="blocked-empty">{{ t.chatEntry.blocked.empty }}</p>
      <ul v-else class="rows" :aria-label="t.chatEntry.blocked.list">
        <li v-for="b in items" :key="b.conversationId" class="row" data-test="blocked-row">
          <div class="who">
            <strong>{{ b.providerName }}</strong>
            <span class="muted">{{ t.chatEntry.blocked.since(formatDate(b.blockedAt)) }}</span>
          </div>
          <button type="button" class="btn secondary" :disabled="busyId !== null" data-test="unblock" @click="unblock(b)">
            <span aria-hidden="true">{{ t.chatEntry.blocked.unblock }}</span>
            <span class="visually-hidden">{{ t.chatEntry.blocked.unblockLabel(b.providerName) }}</span>
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.empty { margin: 0; }
.rows { gap: var(--s2); }
.row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); padding: var(--s3) var(--s4); border-radius: var(--d3-radius-card); background: var(--field); }
.who { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
</style>
