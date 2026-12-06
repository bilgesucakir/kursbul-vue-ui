<script setup lang="ts">
/**
 * The devices that are signed in, as the API lists them (it says which one is this device).
 * Ending one session needs no "are you sure" (DESIGN.md: only deleting asks). "Sign out everywhere" ends all, this one too:
 * the API revokes every refresh token and bumps the token version, so we forget the session here and go to the login page.
 */
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import type { SessionInfo } from '@/api/types'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useAccountContext } from '@/account/context'
import { setFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { formatDateTime } from '@/format'
import { errorMessage, t } from '@/i18n'

const router = useRouter()
const ctx = useAccountContext()
const sessions = ref<SessionInfo[] | null>(null)
const loadError = ref<string | null>(null)
const busy = ref(false)

async function load(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  loadError.value = null
  try {
    sessions.value = await accountApi.sessions(id)
  } catch (e) {
    loadError.value = errorMessage(e)
  }
}

async function end(s: SessionInfo): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  ctx.notify(null)
  busy.value = true
  try {
    await accountApi.endSession(id, s.id)
    ctx.notify({ kind: 'success', text: t.account.sessions.ended })
    await load()
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
  }
}

async function endAll(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  ctx.notify(null)
  busy.value = true
  try {
    await accountApi.revokeAllSessions(id)
    setFlash('loggedOutEverywhere')
    session.clear()
    await router.replace('/login')
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section aria-labelledby="sessions-title" class="block-section">
    <h2 id="sessions-title">{{ t.account.sessions.title }}</h2>
    <p>{{ t.account.sessions.intro }}</p>

    <ErrorState v-if="loadError" :message="loadError" @retry="load" />
    <SkeletonRows v-else-if="!sessions" :rows="2" />
    <EmptyState v-else-if="sessions.length === 0" :title="t.account.sessions.empty" :level="3" />
    <ul v-else class="rows">
      <li v-for="s in sessions" :key="s.id" class="row">
        <div class="row-main">
          <p class="row-title">
            {{ s.deviceLabel || t.account.sessions.unknownDevice }}
            <span v-if="s.current" class="current"><AppIcon name="check" /> {{ t.account.sessions.current }}</span>
          </p>
          <p class="muted">{{ t.account.sessions.started(formatDateTime(s.createdAt)) }}</p>
          <p class="muted">{{ t.account.sessions.lastUsed(formatDateTime(s.lastUsedAt)) }}</p>
        </div>
        <button v-if="!s.current" class="btn secondary small" type="button" :disabled="busy" @click="end(s)">
          {{ t.account.sessions.end }}
        </button>
      </li>
    </ul>

    <p class="muted">{{ t.account.sessions.logoutAllHint }}</p>
    <button class="btn secondary" type="button" :disabled="busy" @click="endAll">{{ t.account.sessions.logoutAll }}</button>
  </section>
</template>

<style scoped>
.block-section { margin-bottom: var(--s7); }
.rows { list-style: none; margin: 0 0 var(--s4); padding: 0; border-top: 1px solid var(--line); }
.row { display: flex; flex-wrap: wrap; gap: var(--s3); align-items: center; justify-content: space-between; padding: var(--s3) 0; border-bottom: 1px solid var(--line); }
.row-main { min-width: 0; }
.row p { margin: 0; }
.row-title { font-weight: 600; font-size: var(--fs-item); }
.current { display: inline-flex; align-items: center; gap: var(--s1); margin-inline-start: var(--s2); font-size: var(--fs-small); font-weight: 600; color: var(--success); }
</style>
