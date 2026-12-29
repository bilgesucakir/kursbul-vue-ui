<script setup lang="ts">
/**
 * Bildirimler (docs/tabs/notifications.md section 3, API doc 20): the EMAIL switches that do something today, as tick boxes
 * with their text. A user has the application status, the tryout invitation and new messages; a provider manager has new
 * applications, the application status and new messages. One Kaydet sends only these switches (PUT changes only what it lists).
 * In-app notifications always arrive and security emails are always sent. A user also has one PUSH switch, on until unticked: the weekly notice about
 * new courses in their interests (NEW_COURSE_MATCH), which arrives in the phone app.
 */
import { computed, onMounted, ref } from 'vue'
import { notificationApi } from '@/api/courseSpace'
import type { NotificationType } from '@/api/courseSpace'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useAccountContext } from '@/account/context'
import { session } from '@/auth/session'
import { errorMessage, t } from '@/i18n'

const ctx = useAccountContext()
const isManager = computed(() => ctx.account.value?.accountType === 'PROVIDER_MANAGER')

/** The switches shown, in order: the type and the words next to its tick box. */
const switches = computed<{ type: NotificationType; label: string }[]>(() =>
  isManager.value
    ? [
        { type: 'NEW_APPLICATION', label: t.notifications.prefs.managerNewApplication },
        { type: 'APPLICATION_STATUS', label: t.notifications.prefs.managerApplicationStatus },
        { type: 'NEW_MESSAGE', label: t.notifications.prefs.newMessage },
      ]
    : [
        { type: 'APPLICATION_STATUS', label: t.notifications.prefs.userApplicationStatus },
        { type: 'TRYOUT_INVITE', label: t.notifications.prefs.userTryoutInvite },
        { type: 'NEW_MESSAGE', label: t.notifications.prefs.newMessage },
        { type: 'DUES_REMINDER', label: t.notifications.prefs.userDuesReminder },
      ],
)

/** The PUSH switch of a user; on by default, like the emails (owner 2026-12-29). */
const MATCH = 'NEW_COURSE_MATCH'
const match = ref(false)
const savedMatch = ref(false)

const loaded = ref(false)
const loadError = ref<string | null>(null)
const busy = ref(false)
/** What is ticked now, by type. A switch the API does not list is on (its default). */
const on = ref<Record<string, boolean>>({})
const saved = ref<Record<string, boolean>>({})

const changed = computed(() => match.value !== savedMatch.value || switches.value.some((s) => on.value[s.type] !== saved.value[s.type]))

async function load(): Promise<void> {
  const id = session.state.accountId
  if (!id) return
  loadError.value = null
  try {
    const res = await notificationApi.preferences(id)
    const state: Record<string, boolean> = {}
    for (const s of switches.value) {
      const p = res.preferences.find((x) => x.type === s.type && x.channel === 'EMAIL')
      state[s.type] = p ? p.enabled : true
    }
    match.value = savedMatch.value = !isManager.value && (res.preferences.find((x) => x.type === MATCH && x.channel === 'PUSH')?.enabled ?? true)
    on.value = { ...state }
    saved.value = { ...state }
    loaded.value = true
  } catch (e) {
    loadError.value = errorMessage(e)
  }
}

async function submit(): Promise<void> {
  const id = session.state.accountId
  if (!id || busy.value) return
  ctx.notify(null)
  busy.value = true
  try {
    await notificationApi.savePreferences(id, [
      ...switches.value.map((s) => ({ type: s.type, channel: 'EMAIL' as const, enabled: on.value[s.type] ?? true })),
      ...(isManager.value ? [] : [{ type: MATCH as NotificationType, channel: 'PUSH' as const, enabled: match.value }]),
    ])
    savedMatch.value = match.value
    saved.value = { ...on.value }
    ctx.notify({ kind: 'success', text: t.notifications.prefs.saved })
  } catch (e) {
    ctx.notify({ kind: 'error', text: errorMessage(e) })
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section aria-labelledby="notif-title" class="prefs">
    <h2 id="notif-title">{{ t.notifications.prefs.title }}</h2>
    <div class="surface">

      <ErrorState v-if="loadError" :message="loadError" @retry="load" />
      <SkeletonRows v-else-if="!loaded" :rows="3" />
      <form v-else novalidate @submit.prevent="submit">
        <fieldset class="group">
          <legend>{{ t.notifications.prefs.emailTitle }}</legend>
          <div class="checks">
            <label v-for="s in switches" :key="s.type" class="check" :data-test="`switch-${s.type}`">
              <input v-model="on[s.type]" type="checkbox" />
              <span>{{ s.label }}</span>
            </label>
          </div>
        </fieldset>
        <fieldset v-if="!isManager" class="group">
          <legend>{{ t.notifications.prefs.phoneTitle }}</legend>
          <div class="checks">
            <label class="check" :data-test="`switch-${MATCH}`">
              <input v-model="match" type="checkbox" aria-describedby="match-hint" />
              <span>{{ t.notifications.prefs.newCourseMatch }}</span>
            </label>
          </div>
          <p id="match-hint" class="hint muted">{{ t.notifications.prefs.newCourseMatchHint }}</p>
        </fieldset>
        <button class="btn" type="submit" :disabled="busy || !changed" data-test="save">
          {{ busy ? t.notifications.prefs.saving : t.notifications.prefs.save }}
        </button>
      </form>

      <ul class="notes muted">
        <li>{{ t.notifications.prefs.noteInApp }}</li>
        <li>{{ t.notifications.prefs.noteSecurity }}</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.group { border: 0; margin: 0 0 var(--s4); padding: 0; min-width: 0; }
.group legend { padding: 0; margin-bottom: var(--s3); font-weight: 800; }
/* each switch is a rounded row, the whole row is the tick target */
.checks { gap: var(--s2); }
.check { align-items: center; gap: var(--s3); padding: var(--s3) var(--s4); border-radius: var(--d3-radius-card); background: var(--field); cursor: pointer; }
.check:hover { background: var(--field-hover); }
.check input { margin-top: 0; }
.check:has(input:focus-visible) { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
.hint { margin: var(--s2) 0 0; font-size: var(--fs-small); }
.notes { margin: var(--s5) 0 0; padding-inline-start: var(--s5); display: grid; gap: var(--s1); }
</style>
