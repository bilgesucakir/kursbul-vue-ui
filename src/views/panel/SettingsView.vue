<script setup lang="ts">
/**
 * Kurum › Ayarlar (docs/tabs/panel-provider.md section 5): delete the kurum. Owner only (staff never see this page).
 * Re-authentication (doc 15): the current password, or for an account without a password a 6-digit code sent by email.
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { providerApi } from '@/api/providers'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import FormField from '@/components/ui/FormField.vue'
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
const { notice, show, clear, focusFirstError } = useNotice()
const cooldown = useCooldown()

const isOwner = computed(() => canDeleteProvider(currentProvider.role.value))
const hasPassword = ref<boolean | null>(null)
const password = ref('')
const code = ref('')
const codeSent = ref(false)
const fieldError = ref<string | null>(null)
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

async function sendCode(): Promise<void> {
  if (!pid.value) return
  clear()
  busy.value = true
  try {
    await providerApi.sendDeletionCode(pid.value)
    codeSent.value = true
    cooldown.start(RESEND_COOLDOWN_SECONDS)
    show('info', t.provider.settings.codeSent)
  } catch (e) {
    show('error', errorMessage(e))
    if (e instanceof ApiError && e.code === 'CODE_COOLDOWN') cooldown.start(e.retryAfter ?? RESEND_COOLDOWN_SECONDS)
  } finally {
    busy.value = false
  }
}

async function openDialog(): Promise<void> {
  clear()
  if (hasPassword.value) fieldError.value = password.value ? null : t.provider.settings.passwordRequired
  else fieldError.value = /^[0-9]{6}$/.test(code.value.trim()) ? null : t.validation.sixDigitCode
  if (fieldError.value) {
    await focusFirstError()
    return
  }
  dialogOpen.value = true
}

async function confirm(): Promise<void> {
  const id = pid.value
  if (!id) return
  busy.value = true
  try {
    await providerApi.remove(id, hasPassword.value ? { password: password.value } : { code: code.value.trim() })
    password.value = ''
    code.value = ''
    dialogOpen.value = false
    setFlash('providerDeleted')
    await currentProvider.load() // now empty: the panel offers to create a new kurum
    await router.replace('/panel/new')
  } catch (e) {
    dialogOpen.value = false
    // A wrong password or code belongs next to its field; anything else (OWNER_ONLY, a network error) goes to the top
    if (e instanceof ApiError && ['REAUTHENTICATION_FAILED', 'INVALID_OR_EXPIRED_CODE', 'REAUTHENTICATION_REQUIRED'].includes(e.code)) {
      fieldError.value = errorMessage(e)
      await focusFirstError()
    } else {
      show('error', errorMessage(e))
    }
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

        <form v-if="hasPassword" novalidate @submit.prevent="openDialog">
          <FormField :label="t.account.password.current" :hint="t.provider.settings.passwordHint" :error="fieldError" width="short" v-slot="f">
            <input :id="f.id" v-model="password" type="password" autocomplete="current-password" maxlength="128" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <button class="btn danger" type="submit" :disabled="busy">{{ t.provider.settings.open }}</button>
        </form>

        <div v-else-if="hasPassword === false && !codeSent">
          <p>{{ t.provider.settings.codeIntro }}</p>
          <button class="btn secondary" type="button" :disabled="busy" @click="sendCode">{{ t.provider.settings.sendCode }}</button>
        </div>

        <form v-else-if="hasPassword === false" novalidate @submit.prevent="openDialog">
          <FormField :label="t.common.code" :error="fieldError" width="short" v-slot="f">
            <input :id="f.id" v-model="code" class="code-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <div class="btn-row">
            <button class="btn danger" type="submit" :disabled="busy">{{ t.provider.settings.open }}</button>
            <button class="btn secondary" type="button" :disabled="busy || cooldown.seconds.value > 0" @click="sendCode">
              {{ cooldown.seconds.value > 0 ? t.provider.settings.resendIn(cooldown.seconds.value) : t.provider.settings.resend }}
            </button>
          </div>
        </form>

        <p class="muted">{{ t.provider.settings.pauseNote }}</p>
      </div>
    </section>

    <ConfirmDialog
      :open="dialogOpen"
      :title="t.provider.settings.dialogTitle(currentProvider.current.value?.name ?? '')"
      :text="dialogText"
      :confirm-label="t.provider.settings.confirm"
      :busy="busy"
      @confirm="confirm"
      @cancel="dialogOpen = false"
    />
  </template>
</template>

<style scoped>
.danger-zone { max-width: var(--w-form); }
.danger-zone p { margin-top: 0; }
.danger-zone h2 { color: var(--error); }
.goes { margin: 0 0 var(--s4); padding-inline-start: var(--s5); }
</style>
