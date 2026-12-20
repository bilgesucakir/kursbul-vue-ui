<script setup lang="ts">
/**
 * Kurum › Ekip (docs/tabs/panel-provider.md section 3): team members and invitations. Owner only (API: 403 OWNER_ONLY for staff),
 * so staff see a short note and nothing is requested. The plan's team member limit is shown before inviting.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { providerApi } from '@/api/providers'
import type { Invitation, Member, Membership, ProviderRole } from '@/api/types'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { formatDateTime } from '@/format'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { canManageTeam } from '@/panel/permissions'
import { isOnlyOwner, managerLimit } from '@/panel/teamLimits'
import { useProviderId } from '@/panel/useProviderId'
import { checkEmail } from '@/validation'
import { rotatingTone } from '@/panel/typeTone'

const router = useRouter()
const pid = useProviderId()
const { notice, show, clear, focusTitle } = useNotice()

const isOwner = computed(() => canManageTeam(currentProvider.role.value))
const members = ref<Member[]>([])
const invitations = ref<Invitation[]>([])
const membership = ref<Membership | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)

async function load(): Promise<void> {
  if (!pid.value || !isOwner.value) return
  status.value = 'loading'
  try {
    const id = pid.value
    const [m, i, plan] = await Promise.all([
      providerApi.members(id),
      providerApi.invitations(id),
      // The plan is a nice-to-have here: without it the page just does not show the limit line.
      providerApi.membership(id).catch(() => null),
    ])
    members.value = m
    invitations.value = i
    membership.value = plan
    status.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    status.value = 'error'
  }
}
onMounted(load)
watch(pid, load)

const limit = computed(() => managerLimit(membership.value))
const limitText = computed(() => {
  if (!membership.value) return ''
  const l = limit.value
  if (!l.enforced) return ''
  return l.limit === null ? t.provider.team.unlimited : t.provider.team.limit(l.limit, l.used)
})

const myAccountId = computed(() => session.state.accountId)
const roleName = (r: ProviderRole): string => t.provider.roles[r] ?? r
const fullName = (m: Member): string => `${m.firstName} ${m.lastName}`.trim()
const daysLeft = (iso: string): number => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
const expiry = (i: Invitation): string => (daysLeft(i.expiresAt) <= 0 ? t.provider.team.expiresToday : t.provider.team.expiresIn(daysLeft(i.expiresAt)))

// ---- invite ----
const inviteOpen = ref(false)
const inviteEmail = ref('')
const inviteRole = ref<ProviderRole>('STAFF')
const inviteError = ref<string | null>(null)
const inviting = ref(false)
const emailInput = ref<HTMLInputElement | null>(null)

async function openInvite(): Promise<void> {
  clear()
  inviteOpen.value = true
  await nextTick()
  emailInput.value?.focus()
}

async function sendInvite(): Promise<void> {
  if (!pid.value) return
  clear()
  inviteError.value = inviteEmail.value.trim() ? checkEmail(inviteEmail.value) : t.validation.inviteEmailRequired
  if (inviteError.value) {
    emailInput.value?.focus()
    return
  }
  inviting.value = true
  try {
    await providerApi.invite(pid.value, inviteEmail.value.trim().toLowerCase(), inviteRole.value)
    inviteEmail.value = ''
    inviteOpen.value = false
    show('success', t.provider.team.sent)
    await load()
    await focusTitle()
  } catch (e) {
    show('error', errorMessage(e)) // PLAN_LIMIT_REACHED, TOO_MANY_INVITATIONS, TOO_MANY_REQUESTS
  } finally {
    inviting.value = false
  }
}

async function revoke(i: Invitation): Promise<void> {
  if (!pid.value) return
  clear()
  try {
    await providerApi.revokeInvitation(pid.value, i.id)
    show('success', t.provider.team.revoked)
    await load()
  } catch (e) {
    show('error', errorMessage(e))
  }
  await focusTitle()
}

// ---- role change and removal (a dialog each) ----
const roleTarget = ref<{ member: Member; role: ProviderRole } | null>(null)
const removeTarget = ref<Member | null>(null)
const working = ref(false)

const roleDialogTitle = computed(() =>
  roleTarget.value ? t.provider.team.roleDialogTitle(fullName(roleTarget.value.member), roleName(roleTarget.value.role)) : '',
)
const roleDialogText = computed(() => (roleTarget.value?.role === 'OWNER' ? t.provider.team.roleDialogOwner : t.provider.team.roleDialogStaff))

async function confirmRole(): Promise<void> {
  const target = roleTarget.value
  if (!target || !pid.value) return
  working.value = true
  clear()
  try {
    await providerApi.changeRole(pid.value, target.member.accountId, target.role)
    roleTarget.value = null
    show('success', t.provider.team.roleChanged)
    if (target.member.accountId === myAccountId.value) {
      // My own role changed: the menu and the pages follow it (an owner who made themselves staff leaves this page).
      await currentProvider.load()
      if (!isOwner.value) {
        await router.replace('/panel/provider')
        return
      }
    }
    await load()
  } catch (e) {
    roleTarget.value = null
    show('error', errorMessage(e)) // LAST_OWNER
  } finally {
    working.value = false
  }
  await focusTitle()
}

async function confirmRemove(): Promise<void> {
  const target = removeTarget.value
  if (!target || !pid.value) return
  working.value = true
  clear()
  try {
    await providerApi.removeMember(pid.value, target.accountId)
    removeTarget.value = null
    show('success', t.provider.team.removed)
    await load()
  } catch (e) {
    removeTarget.value = null
    show('error', errorMessage(e)) // LAST_OWNER
  } finally {
    working.value = false
  }
  await focusTitle()
}

</script>

<template>
  <PageHeader :title="t.pages.panelTeam">
    <button v-if="isOwner && status === 'ready' && !inviteOpen" type="button" class="btn" :disabled="limit.full" @click="openInvite">
      <AppIcon name="send" />{{ t.provider.team.invite }}
    </button>
  </PageHeader>

  <EmptyState v-if="!isOwner" :title="t.provider.team.ownerOnlyTitle" :text="t.provider.team.ownerOnlyText" />

  <template v-else>
    <NoticeBar :notice="notice" />
    <SkeletonRows v-if="status === 'loading'" :rows="3" />
    <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
    <template v-else>
      <p v-if="limitText" class="muted limit" data-test="limit">{{ limitText }}</p>
      <p v-if="limit.full" class="alert warning" role="note">{{ t.provider.team.full }}</p>

      <form v-if="inviteOpen" class="invite" novalidate @submit.prevent="sendInvite">
        <h2>{{ t.provider.team.formTitle }}</h2>
        <div class="surface">
          <FormField :label="t.provider.team.email" :hint="t.provider.team.formHint" :error="inviteError" v-slot="f">
            <input :id="f.id" ref="emailInput" :value="inviteEmail" type="email" autocomplete="off" maxlength="254" :aria-describedby="f.describedby" :aria-invalid="f.invalid" @input="inviteEmail = ($event.target as HTMLInputElement).value" />
          </FormField>
          <FormField :label="t.provider.team.role" width="short" v-slot="f">
            <select :id="f.id" v-model="inviteRole" data-test="invite-role">
              <option value="STAFF">{{ roleName('STAFF') }}</option>
              <option value="OWNER">{{ roleName('OWNER') }}</option>
            </select>
          </FormField>
          <div class="btn-row">
            <button type="submit" class="btn with-icon" :disabled="inviting"><AppIcon name="send" />{{ inviting ? t.provider.team.sending : t.provider.team.send }}</button>
            <button type="button" class="btn quiet" :disabled="inviting" @click="inviteOpen = false">{{ t.provider.cancel }}</button>
          </div>
        </div>
      </form>

      <section class="sec" :aria-label="t.provider.team.members">
        <ul class="people surface" :aria-label="t.provider.team.members">
          <li v-for="m in members" :key="m.accountId" class="person">
            <div class="grow">
              <strong>{{ fullName(m) }}</strong>
              <span v-if="m.accountId === myAccountId" class="muted you">{{ t.provider.team.you }}</span>
              <span class="muted line">{{ m.email }}</span>
              <span class="muted line">{{ t.provider.team.joined(formatDateTime(m.joinedAt)) }}</span>
            </div>
            <span :class="['cbadge', rotatingTone(m.role)]">{{ roleName(m.role) }}</span>
            <div class="btn-row">
              <button v-if="!isOnlyOwner(members, m.accountId)" type="button" class="btn quiet" :aria-label="t.provider.team.changeRoleFor(fullName(m))" @click="roleTarget = { member: m, role: m.role === 'OWNER' ? 'STAFF' : 'OWNER' }">
                {{ t.provider.team.changeRole }}
              </button>
              <button v-if="m.accountId !== myAccountId" type="button" class="btn quiet rm" :aria-label="t.provider.team.removeMemberFor(fullName(m))" @click="removeTarget = m">
                <AppIcon name="x-circle" />{{ t.provider.team.removeMember }}
              </button>
            </div>
          </li>
        </ul>
      </section>

      <section class="sec" aria-labelledby="team-invitations">
        <h2 id="team-invitations">{{ t.provider.team.invitations }}</h2>
        <p v-if="!invitations.length" class="muted none surface">{{ t.provider.team.noInvitations }}</p>
        <ul v-else class="people surface" :aria-label="t.provider.team.invitations">
            <li v-for="i in invitations" :key="i.id" class="person">
              <div class="grow">
                <strong class="mail">{{ i.email }}</strong>
                <span class="muted line">{{ expiry(i) }}</span>
              </div>
              <span :class="['cbadge', rotatingTone(i.role)]">{{ roleName(i.role) }}</span>
              <button type="button" class="btn quiet rm" :aria-label="t.provider.team.revokeFor(i.email)" @click="revoke(i)"><AppIcon name="x-circle" />{{ t.provider.team.revoke }}</button>
            </li>
        </ul>
      </section>
    </template>
  </template>

  <ConfirmDialog
    :open="roleTarget !== null"
    :title="roleDialogTitle"
    :text="roleDialogText"
    :confirm-label="t.provider.team.roleConfirm"
    :busy="working"
    undoable
    @confirm="confirmRole"
    @cancel="roleTarget = null"
  />
  <ConfirmDialog
    :open="removeTarget !== null"
    :title="removeTarget ? t.provider.team.removeDialogTitle(fullName(removeTarget)) : ''"
    :text="t.provider.team.removeDialogText"
    :confirm-label="t.provider.team.removeConfirm"
    :busy="working"
    undoable
    @confirm="confirmRemove"
    @cancel="removeTarget = null"
  />
</template>

<style scoped>
.limit { margin: 0 0 var(--s3); }
.invite { max-width: var(--w-form); margin-bottom: var(--s5); }
/* Quiet Design 3.0: a small type-colour dot before a section title, compact rows */
.invite h2, .sec h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s2); font-size: var(--fs-item); }
.invite h2::before, .sec h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--d3-action); }
.sec h2::before { background: var(--d3-type-crafts); }
.sec { margin-bottom: var(--s5); }
.sec:last-child { margin-bottom: 0; }
.people { list-style: none; margin: 0; padding: var(--s2); }
ul.people.surface { padding: var(--s2); }
.person { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); padding: var(--s3); border-radius: var(--radius); }
.person:hover { background: var(--sunk); }
.grow { flex: 1 1 var(--w-col); min-width: 0; overflow-wrap: anywhere; }
.line { display: block; font-size: var(--fs-small); }
.you { margin-inline-start: var(--s2); font-size: var(--fs-small); }
.mail { overflow-wrap: anywhere; }
.none { margin: 0; padding: var(--s4) var(--s5); max-width: none; } /* the same width as the Ekip card above (a paragraph is otherwise capped at --w-text) */
</style>
