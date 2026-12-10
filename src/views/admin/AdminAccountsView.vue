<script setup lang="ts">
/**
 * Hesaplar (docs/admin-panel.md 3.3): a paged list with filters (type, status, name search) kept in the address, and the
 * exact-email lookup. The list never shows an email, phone or birth date. The lookup sends the email in the BODY of a POST,
 * never in the address, then opens the account page.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminAccountItem } from '@/api/adminTypes'
import type { Paged } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { ACCOUNT_STATUSES, ACCOUNT_TYPES, enumQuery, fullName, handOffAccount, oneQuery, takeNotice } from '@/admin/records'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDate } from '@/format'
import { t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminRecords.accounts.title)
const notice = takeNotice()

const type = computed(() => enumQuery(route.query.type, ACCOUNT_TYPES))
const status = computed(() => enumQuery(route.query.status, ACCOUNT_STATUSES))
const q = computed(() => oneQuery(route.query.q))

const result = ref<Paged<AdminAccountItem> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.accounts({ type: type.value, status: status.value, q: q.value }, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([type, status, q, page], load, { immediate: true })

function setFilter(key: 'type' | 'status' | 'q', value: string): void {
  const query = { ...route.query, [key]: value.trim() || undefined }
  delete query.page
  void router.push({ path: route.path, query })
}

const search = ref(q.value ?? '')
watch(q, (v) => (search.value = v ?? ''))

const columns = computed<DataColumn[]>(() => [
  { key: 'name', label: t.adminRecords.accounts.cols.name },
  { key: 'accountType', label: t.adminRecords.accounts.cols.type },
  { key: 'status', label: t.adminRecords.accounts.cols.status },
  { key: 'emailVerified', label: t.adminRecords.accounts.cols.verified },
  { key: 'createdAt', label: t.adminRecords.accounts.cols.created },
])

// ---- find by email
const email = ref('')
const finding = ref(false)
const lookupError = ref<string | null>(null)
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

async function lookup(): Promise<void> {
  if (finding.value) return
  const value = email.value.trim()
  lookupError.value = null
  if (!EMAIL_RE.test(value)) {
    lookupError.value = t.adminRecords.accounts.lookupInvalid
    return
  }
  finding.value = true
  try {
    const view = await adminApi.lookupAccount(value)
    handOffAccount(view)
    email.value = ''
    await router.push(`/admin/accounts/${encodeURIComponent(view.account.id)}`)
  } catch (e) {
    lookupError.value = adminErrorMessage(e)
  } finally {
    finding.value = false
  }
}
</script>

<template>
  <h1>{{ t.adminRecords.accounts.title }}</h1>
  <PageMessage kind="success" :message="notice" />

  <section class="block" aria-labelledby="lookup-title">
    <h2 id="lookup-title">{{ t.adminRecords.accounts.lookupTitle }}</h2>
    <div class="surface">
      <form novalidate class="inline" @submit.prevent="lookup">
        <FormField :label="t.adminRecords.accounts.lookupLabel" :hint="t.adminRecords.accounts.lookupHint" :error="lookupError" v-slot="f">
          <input :id="f.id" v-model="email" type="email" autocomplete="off" maxlength="254" data-test="lookup-email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <button type="submit" class="btn" :disabled="finding" data-test="lookup-submit">{{ finding ? t.adminRecords.accounts.finding : t.adminRecords.accounts.lookupButton }}</button>
      </form>
    </div>
  </section>

  <form class="field-row filters" role="search" :aria-label="t.adminRecords.accounts.filterLabel" @submit.prevent="setFilter('q', search)">
    <div class="form-field">
      <label for="acc-q" class="form-field-label">{{ t.adminRecords.accounts.searchLabel }}</label>
      <input id="acc-q" v-model="search" type="search" autocomplete="off" maxlength="100" data-test="filter-q" />
    </div>
    <div class="form-field">
      <label for="acc-type" class="form-field-label">{{ t.adminRecords.accounts.cols.type }}</label>
      <select id="acc-type" :value="type ?? ''" data-test="filter-type" @change="setFilter('type', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in ACCOUNT_TYPES" :key="s" :value="s">{{ t.admin.overview.types[s] }}</option>
      </select>
    </div>
    <div class="form-field">
      <label for="acc-status" class="form-field-label">{{ t.adminRecords.accounts.cols.status }}</label>
      <select id="acc-status" :value="status ?? ''" data-test="filter-status" @change="setFilter('status', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ t.admin.all }}</option>
        <option v-for="s in ACCOUNT_STATUSES" :key="s" :value="s">{{ t.admin.overview.statuses[s] }}</option>
      </select>
    </div>
    <button type="submit" class="btn secondary" data-test="search-submit">{{ t.adminRecords.accounts.search }}</button>
  </form>
  <p class="muted">{{ t.adminRecords.accounts.listLogged }}</p>

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="t.adminRecords.accounts.emptyTitle" :text="t.adminRecords.accounts.emptyText" />
    <DataTable
      v-else
      :columns="columns"
      :rows="result.items"
      :row-key="(r: AdminAccountItem) => r.id"
      :first-to="(r: AdminAccountItem) => `/admin/accounts/${r.id}`"
      :caption="t.adminRecords.accounts.listLabel"
    >
      <template #cell-name="{ row }">{{ fullName(row as AdminAccountItem) }}</template>
      <template #cell-accountType="{ row }">{{ t.admin.overview.types[(row as AdminAccountItem).accountType] ?? (row as AdminAccountItem).accountType }}</template>
      <template #cell-status="{ row }">{{ t.admin.overview.statuses[(row as AdminAccountItem).status] ?? (row as AdminAccountItem).status }}</template>
      <template #cell-emailVerified="{ row }">{{ (row as AdminAccountItem).emailVerified ? t.admin.yes : t.admin.no }}</template>
      <template #cell-createdAt="{ row }">{{ formatDate((row as AdminAccountItem).createdAt) }}</template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.block { margin: var(--s4) 0; }
.block > .surface { padding: var(--s4); }
.block h2 { margin-top: 0; }
.inline { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--s3) var(--s4); }
.inline .btn { margin-top: var(--s5); }
.filters { margin: var(--s4) 0 var(--s2); align-items: flex-end; }
</style>
