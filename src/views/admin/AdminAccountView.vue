<script setup lang="ts">
/**
 * One account (docs/admin-panel.md 3.3). The one place an email, phone and birth date are shown, so the page says the view is
 * logged. Actions: Düzenle, Askıya al / Yeniden etkinleştir, Hesabı sil (red, last). Every change of state goes through the confirm
 * step with a note; nothing is sent before confirming. API refusals are shown in words (only owner of a provider, admin accounts).
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminAccountView } from '@/api/adminTypes'
import AdminActionDialog from '@/components/admin/AdminActionDialog.vue'
import AccountEditForm from '@/components/admin/records/AccountEditForm.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { fullName, placeNames, setNotice, takeHandedAccount, useActionDialog } from '@/admin/records'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDate, formatDateTime, formatPhone } from '@/format'
import { t } from '@/i18n'

type Action = 'suspend' | 'reactivate' | 'delete'

const route = useRoute()
const router = useRouter()
const accountId = computed(() => String(route.params.id ?? ''))
const L = computed(() => t.adminRecords.account)

const view = ref<AdminAccountView | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const notice = ref<string | null>(null)
const place = ref('')
const editing = ref(false)

const account = computed(() => view.value?.account ?? null)
const name = computed(() => (account.value ? fullName(account.value) : ''))
usePageTitle(() => name.value || L.value.title)
const isAdmin = computed(() => account.value?.accountType === 'ADMIN')
const suspended = computed(() => account.value?.status === 'DISABLED')

async function show(v: AdminAccountView): Promise<void> {
  view.value = v
  place.value = await placeNames(v.account.homeCityId, v.account.homeDistrictId, v.account.homeNeighborhoodId)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  notice.value = null
  editing.value = false
  try {
    const handed = takeHandedAccount(accountId.value)
    await show(handed ?? (await adminApi.account(accountId.value)))
  } catch (e) {
    loadError.value = adminErrorMessage(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)
watch(accountId, (id, old) => {
  if (id !== old) void load()
})

async function saved(v: AdminAccountView): Promise<void> {
  editing.value = false
  notice.value = L.value.saved
  await show(v)
}

// ---- suspend, reactivate, delete
const dlg = useActionDialog<Action>()

const dialog = computed(() => {
  const n = name.value
  const c = view.value?.counts
  switch (dlg.pending.value) {
    case 'suspend':
      return { title: L.value.dialog.suspendTitle(n), text: L.value.dialog.suspendText, confirm: L.value.dialog.confirmSuspend, undoable: true }
    case 'reactivate':
      return { title: L.value.dialog.reactivateTitle(n), text: L.value.dialog.reactivateText, confirm: L.value.dialog.confirmReactivate, undoable: true }
    case 'delete':
      return {
        title: L.value.dialog.deleteTitle(n),
        text: L.value.dialog.deleteText(c?.applications ?? 0, c?.savedCourses ?? 0, c?.conversations ?? 0),
        confirm: L.value.dialog.confirmDelete,
        undoable: false,
      }
    default:
      return { title: '', text: '', confirm: '', undoable: true }
  }
})

async function confirm(note: string): Promise<void> {
  let deleted = false
  const ok = await dlg.confirm(note, async (action, n) => {
    if (action === 'delete') {
      await adminApi.deleteAccount(accountId.value, n)
      setNotice(L.value.deleted(name.value))
      deleted = true
      return
    }
    const next = action === 'suspend' ? await adminApi.suspendAccount(accountId.value, n) : await adminApi.reactivateAccount(accountId.value, n)
    notice.value = action === 'suspend' ? L.value.suspended : L.value.reactivated
    await show(next)
  })
  if (ok && deleted) await router.push('/admin/accounts')
}
</script>

<template>
  <p><RouterLink to="/admin/accounts">{{ L.backToList }}</RouterLink></p>
  <SkeletonRows v-if="loading" :rows="5" />
  <ErrorState v-else-if="loadError" :message="loadError" @retry="load" />
  <template v-else-if="view && account">
    <h1>{{ name }}</h1>
    <PageMessage kind="success" :message="notice" />
    <p class="muted" data-test="logged">{{ t.admin.logged }}</p>

    <section class="block" aria-labelledby="acc-facts">
      <h2 id="acc-facts">{{ L.facts }}</h2>
      <div class="surface">
        <dl class="facts">
          <div><dt>{{ L.name }}</dt><dd>{{ name }}</dd></div>
          <div><dt>{{ L.type }}</dt><dd>{{ t.admin.overview.types[account.accountType] ?? account.accountType }}</dd></div>
          <div><dt>{{ L.status }}</dt><dd>{{ t.admin.overview.statuses[account.status] ?? account.status }}</dd></div>
          <div><dt>{{ L.email }}</dt><dd class="text" data-test="email">{{ account.email || t.admin.none }}</dd></div>
          <div><dt>{{ L.emailVerified }}</dt><dd>{{ account.emailVerified ? t.admin.yes : t.admin.no }}</dd></div>
          <div><dt>{{ L.phone }}</dt><dd>{{ account.phone ? formatPhone(account.phone) : t.admin.none }}</dd></div>
          <div><dt>{{ L.birthDate }}</dt><dd>{{ account.birthDate ? formatDate(account.birthDate) : t.admin.none }}</dd></div>
          <div><dt>{{ L.homePlace }}</dt><dd>{{ place || t.admin.none }}</dd></div>
          <div><dt>{{ L.language }}</dt><dd>{{ account.language === 'EN' ? 'English' : 'Türkçe' }}</dd></div>
          <div><dt>{{ L.created }}</dt><dd>{{ formatDateTime(account.createdAt) }}</dd></div>
        </dl>
      </div>
    </section>

    <section class="block" aria-labelledby="acc-logins">
      <h2 id="acc-logins">{{ L.logins }}</h2>
      <div class="surface">
        <dl class="facts">
          <div><dt>{{ L.password }}</dt><dd>{{ account.hasPassword ? L.passwordYes : L.passwordNo }}</dd></div>
        </dl>
        <p class="muted">{{ L.loginsNote }}</p>
      </div>
    </section>

    <section class="block" aria-labelledby="acc-members">
      <h2 id="acc-members">{{ L.memberships }}</h2>
      <div class="surface">
        <p v-if="view.memberships.length === 0" class="muted">{{ L.noMemberships }}</p>
        <ul v-else class="plain">
          <li v-for="m in view.memberships" :key="m.providerId">
            <RouterLink :to="`/admin/providers/${m.providerId}`">{{ m.providerName }}</RouterLink>
            · {{ t.provider.roles[m.role] ?? m.role }} · {{ L.joined(formatDate(m.joinedAt)) }}
          </li>
        </ul>
      </div>
    </section>

    <section class="block" aria-labelledby="acc-counts">
      <h2 id="acc-counts">{{ L.counts }}</h2>
      <div class="surface">
        <dl class="facts">
          <div><dt>{{ L.applications }}</dt><dd>{{ view.counts.applications }}</dd></div>
          <div><dt>{{ L.savedCourses }}</dt><dd>{{ view.counts.savedCourses }}</dd></div>
          <div><dt>{{ L.conversations }}</dt><dd>{{ view.counts.conversations }}</dd></div>
          <div><dt>{{ L.reportsMade }}</dt><dd>{{ view.counts.reportsMade }}</dd></div>
        </dl>
        <p class="muted">{{ L.countsNote }}</p>
      </div>
    </section>

    <p class="links">
      <RouterLink :to="{ path: '/admin/activity', query: { subjectAccountId: account.id } }" data-test="link-activity">{{ L.activityAbout }}</RouterLink>
      <RouterLink :to="{ path: '/admin/activity', query: { actorAccountId: account.id } }">{{ L.activityBy }}</RouterLink>
    </p>

    <AccountEditForm v-if="editing" :account="account" @saved="saved" @cancel="editing = false" />

    <template v-if="!editing">
      <h2>{{ L.actions }}</h2>
      <p v-if="isAdmin" class="muted">{{ L.adminProtected }}</p>
      <div class="btn-row">
        <button type="button" class="btn secondary" data-test="edit" @click="editing = true">{{ L.edit }}</button>
        <template v-if="!isAdmin">
          <button v-if="!suspended" type="button" class="btn danger" data-test="suspend" @click="dlg.ask('suspend')">{{ L.suspend }}</button>
          <button v-else type="button" class="btn secondary" data-test="reactivate" @click="dlg.ask('reactivate')">{{ L.reactivate }}</button>
          <button type="button" class="btn danger" data-test="delete" @click="dlg.ask('delete')">{{ L.delete }}</button>
        </template>
      </div>
    </template>
  </template>

  <AdminActionDialog
    :open="dlg.open.value"
    :title="dialog.title"
    :text="dialog.text"
    :confirm-label="dlg.busy.value ? L.dialog.working : dialog.confirm"
    :busy="dlg.busy.value"
    :undoable="dialog.undoable"
    :error="dlg.error.value"
    @confirm="confirm"
    @cancel="dlg.cancel"
  />
</template>

<style scoped>
h2 { margin-top: var(--gap-section); }
.block { margin-top: var(--s4); }
.block > .surface { padding: var(--s4); }
.block h2 { margin-top: 0; font-size: var(--fs-section); }
.facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--w-field-short), 1fr)); gap: var(--s3) var(--s5); margin: 0; }
.facts dt { font-size: var(--fs-small); color: var(--faint); font-weight: var(--fw-label); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.plain { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.links { display: flex; flex-wrap: wrap; gap: var(--s4); margin: var(--s4) 0 0; }
</style>
