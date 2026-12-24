<script setup lang="ts">
/**
 * Kurum › Ayarlar (docs/tabs/panel-provider.md section 5): delete the kurum. Owner only (staff never see this page).
 * Re-authentication (doc 15): the current password, or for an account without a password a 6-digit code sent by email.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { providerApi } from '@/api/providers'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import ReauthDialog from '@/components/account/ReauthDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { setFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { RESEND_COOLDOWN_SECONDS } from '@/constants'
import { useCooldown } from '@/composables/useCooldown'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { canDeleteProvider } from '@/panel/permissions'
import { useProviderId } from '@/panel/useProviderId'

const router = useRouter()
const pid = useProviderId()
const { notice, show, clear, focusTitle } = useNotice()
const cooldown = useCooldown()

const isOwner = computed(() => canDeleteProvider(currentProvider.role.value))
const hasPassword = ref<boolean | null>(null)
const dialogOpen = ref(false)
const busy = ref(false)
const locationCount = ref<number | null>(null)
const invitationCount = ref<number | null>(null)
const memberCount = ref<number | null>(null)

onMounted(async () => {
  const accountId = session.state.accountId
  const id = pid.value
  if (!isOwner.value || !id) return
  // What goes with the kurum is listed with counts where the API can tell; a failed count just leaves the plain word.
  const [account, locations, invitations, members] = await Promise.all([
    accountId ? accountApi.get(accountId).catch(() => null) : null,
    providerApi.locations(id).catch(() => null),
    providerApi.invitations(id).catch(() => null),
    providerApi.members(id).catch(() => null),
  ])
  hasPassword.value = account ? account.hasPassword : true
  locationCount.value = locations?.length ?? null
  invitationCount.value = invitations?.length ?? null
  memberCount.value = members?.length ?? null
})

const goes = computed<string[]>(() => {
  const s = t.provider.settings
  const list = [locationCount.value === null ? s.goesLocationsUnknown : s.goesLocations(locationCount.value), s.goesCourses, s.goesImages]
  list.push(invitationCount.value === null ? s.goesInvitationsUnknown : s.goesInvitations(invitationCount.value))
  if (memberCount.value !== null) list.push(s.goesMembers(memberCount.value))
  list.push(s.goesConversations)
  return list
})
const dialogText = computed(() => `${t.provider.settings.goes} ${goes.value.join('; ')}.`)

/** Mails the code (an account without a password); true when it went out. */
async function sendCode(): Promise<boolean> {
  if (!pid.value) return false
  try {
    await providerApi.sendDeletionCode(pid.value)
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    show('info', t.provider.settings.codeSent)
    return true
  } catch (e) {
    show('error', errorMessage(e))
    if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') cooldown.start(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
    return false
  }
}

/** "Kurumu sil": the dialog asks for the password; an account without a password gets its code mailed first. */
async function openDialog(): Promise<void> {
  clear()
  if (hasPassword.value) {
    dialogOpen.value = true
    return
  }
  busy.value = true
  const sent = await sendCode()
  busy.value = false
  if (sent) dialogOpen.value = true
}

async function resend(): Promise<void> {
  busy.value = true
  await sendCode()
  busy.value = false
}

async function confirm(value: string): Promise<void> {
  const id = pid.value
  if (!id) return
  busy.value = true
  try {
    await providerApi.remove(id, hasPassword.value ? { password: value } : { code: value })
    dialogOpen.value = false
    setFlash('providerDeleted')
    await currentProvider.load() // now empty: the panel offers to create a new kurum
    await router.replace('/panel/new')
  } catch (e) {
    // A wrong password or code, OWNER_ONLY, a network error: the API's refusal in our words, at the top of the page
    dialogOpen.value = false
    show('error', errorMessage(e))
    await focusTitle()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <PageHeader :title="t.pages.panelSettings" />

  <EmptyState v-if="!isOwner" :title="t.provider.settings.ownerOnly" />
  <template v-else>
    <NoticeBar :notice="notice" />
    <section aria-labelledby="delete-provider-title" class="danger-zone">
      <h2 id="delete-provider-title">{{ t.provider.settings.title }}</h2>
      <div class="surface">
        <p>{{ t.provider.settings.text }}</p>
        <ul class="goes">
          <li v-for="g in goes" :key="g">{{ g }}</li>
        </ul>

        <button class="btn danger" type="button" :disabled="busy || hasPassword === null" data-test="delete-open" @click="openDialog"><AppIcon name="x-circle" />{{ t.provider.settings.open }}</button>
      </div>
    </section>

    <ReauthDialog
      :open="dialogOpen"
      :kind="hasPassword ? 'password' : 'code'"
      :title="t.provider.settings.dialogTitle(currentProvider.current.value?.name ?? '')"
      :text="dialogText"
      :confirm-label="t.provider.settings.confirm"
      :busy="busy"
      tone="danger"
      :undoable="false"
      @confirm="confirm"
      @cancel="dialogOpen = false"
    >
      <button v-if="!hasPassword" type="button" class="btn quiet" :disabled="busy || cooldown.seconds.value > 0" data-test="resend-delete" @click="resend">
        {{ cooldown.seconds.value > 0 ? t.provider.settings.resendIn(cooldown.seconds.value) : t.provider.settings.resend }}
      </button>
    </ReauthDialog>
  </template>
</template>

<style scoped>
.danger-zone { max-width: none; } /* the full panel width (owner 2026-12-24) */
.danger-zone p { margin-top: 0; }
.danger-zone h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s2); font-size: var(--fs-item); }
.danger-zone h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--d3-type-art); }
.goes { margin: 0 0 var(--s4); padding-inline-start: var(--s5); }
</style>
