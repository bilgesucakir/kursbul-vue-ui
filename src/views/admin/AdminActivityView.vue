<script setup lang="ts">
/**
 * Etkinlik kaydı (docs/admin-panel.md 3.10): the whole activity log, newest first, with pages. The filters and the page live
 * in the address. Actions are Turkish words (the API's fixed action names, mapped in src/i18n); who and target link to their admin pages.
 */
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { ActivityFilters, AdminActivityEntry } from '@/api/adminTypes'
import type { Paged } from '@/api/types'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { ACTOR_KINDS, detailsText, filtersFromQuery, FILTER_KEYS, targetPath } from '@/admin/activity'
import { adminErrorMessage } from '@/admin/errors'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.admin.activity.title)

const filters = computed<ActivityFilters>(() => filtersFromQuery(route.query))

// The form: filled from the address, sent with "Uygula" (typing in an id field does not search at every key)
const form = reactive({
  providerId: '',
  actorAccountId: '',
  subjectAccountId: '',
  targetType: '',
  targetId: '',
  action: '',
  actorKind: '',
  range: { from: '', to: '' },
})
function fillForm(): void {
  const f = filters.value
  form.providerId = f.providerId ?? ''
  form.actorAccountId = f.actorAccountId ?? ''
  form.subjectAccountId = f.subjectAccountId ?? ''
  form.targetType = f.targetType ?? ''
  form.targetId = f.targetId ?? ''
  form.action = f.action ?? ''
  form.actorKind = f.actorKind ?? ''
  form.range = { from: f.from ?? '', to: f.to ?? '' }
}
fillForm()

const result = ref<Paged<AdminActivityEntry> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.activity(filters.value, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([filters, page], load, { immediate: true })
watch(filters, fillForm)

const periodError = computed(() => (form.range.from && form.range.to && form.range.to < form.range.from ? t.admin.activity.invalidPeriod : null))

function apply(): void {
  if (periodError.value) return
  const values: Record<string, string> = {
    providerId: form.providerId.trim(),
    actorAccountId: form.actorAccountId.trim(),
    subjectAccountId: form.subjectAccountId.trim(),
    targetType: form.targetType,
    targetId: form.targetId.trim(),
    action: form.action,
    actorKind: form.actorKind,
    from: form.range.from,
    to: form.range.to,
  }
  const query: Record<string, string> = {}
  for (const k of FILTER_KEYS) if (values[k]) query[k] = values[k]
  void router.push({ path: route.path, query })
}

function clear(): void {
  void router.push({ path: route.path })
}

const targetTypes = computed(() => Object.keys(t.admin.activity.targetTypes))
const actionKeys = computed(() => Object.keys(t.admin.activity.actions).sort((x, y) => (t.admin.activity.actions[x] ?? x).localeCompare(t.admin.activity.actions[y] ?? y)))

const columns = computed<DataColumn[]>(() => [
  { key: 'occurredAt', label: t.admin.activity.cols.time },
  { key: 'actor', label: t.admin.activity.cols.who },
  { key: 'action', label: t.admin.activity.cols.action },
  { key: 'target', label: t.admin.activity.cols.target },
  { key: 'details', label: t.admin.activity.cols.details },
])

function actorLabel(e: AdminActivityEntry): string {
  return t.admin.activity.actorRoles[e.actorRole] ?? t.admin.activity.unknownActor
}
function actionLabel(e: AdminActivityEntry): string {
  return t.admin.activity.actions[e.action] ?? t.admin.activity.unknownAction
}
function targetLabel(e: AdminActivityEntry): string {
  return e.targetType ? (t.admin.activity.targetTypes[e.targetType.toUpperCase()] ?? e.targetType) : t.admin.none
}
</script>

<template>
  <h1>{{ t.admin.activity.title }}</h1>
  <form class="surface filters" role="search" :aria-label="t.admin.activity.filterLabel" @submit.prevent="apply">
    <div class="field-row">
      <FormField :label="t.admin.activity.actorKind" width="short" v-slot="f">
        <select :id="f.id" v-model="form.actorKind" data-test="f-actorKind">
          <option value="">{{ t.admin.all }}</option>
          <option v-for="k in ACTOR_KINDS" :key="k" :value="k">{{ t.admin.activity.actorKinds[k] }}</option>
        </select>
      </FormField>
      <FormField :label="t.admin.activity.action" width="short" v-slot="f">
        <select :id="f.id" v-model="form.action" data-test="f-action">
          <option value="">{{ t.admin.all }}</option>
          <option v-for="k in actionKeys" :key="k" :value="k">{{ t.admin.activity.actions[k] }}</option>
        </select>
      </FormField>
      <FormField :label="t.admin.activity.targetType" width="short" v-slot="f">
        <select :id="f.id" v-model="form.targetType" data-test="f-targetType">
          <option value="">{{ t.admin.all }}</option>
          <option v-for="k in targetTypes" :key="k" :value="k">{{ t.admin.activity.targetTypes[k] }}</option>
        </select>
      </FormField>
      <FormField width="range" :label="t.admin.activity.dates" :error="periodError" v-slot="f">
        <DateRangeField v-model="form.range" :id="f.id" :invalid="!!f.invalid" :placeholder="t.admin.activity.datesPlaceholder" />
      </FormField>
    </div>
    <div class="field-row">
      <FormField :label="t.admin.activity.providerId" v-slot="f">
        <input :id="f.id" v-model="form.providerId" type="text" autocomplete="off" spellcheck="false" data-test="f-providerId" />
      </FormField>
      <FormField :label="t.admin.activity.actorAccountId" v-slot="f">
        <input :id="f.id" v-model="form.actorAccountId" type="text" autocomplete="off" spellcheck="false" data-test="f-actorAccountId" />
      </FormField>
      <FormField :label="t.admin.activity.subjectAccountId" v-slot="f">
        <input :id="f.id" v-model="form.subjectAccountId" type="text" autocomplete="off" spellcheck="false" data-test="f-subjectAccountId" />
      </FormField>
      <FormField :label="t.admin.activity.targetId" v-slot="f">
        <input :id="f.id" v-model="form.targetId" type="text" autocomplete="off" spellcheck="false" data-test="f-targetId" />
      </FormField>
    </div>
    <div class="btn-row">
      <button type="submit" class="btn" data-test="apply">{{ t.admin.apply }}</button>
      <button type="button" class="btn quiet" @click="clear">{{ t.admin.clear }}</button>
    </div>
  </form>

  <SkeletonRows v-if="loading && !result" :rows="6" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="t.admin.activity.emptyTitle" :text="t.admin.activity.emptyText" />
    <DataTable v-else :columns="columns" :rows="result.items" :row-key="(r: AdminActivityEntry) => String(r.id)" :caption="t.admin.activity.listLabel">
      <template #cell-occurredAt="{ row }">{{ formatDateTime(row.occurredAt) }}</template>
      <template #cell-actor="{ row }">
        <RouterLink v-if="row.actorAccountId" :to="`/admin/accounts/${row.actorAccountId}`">{{ actorLabel(row) }}</RouterLink>
        <template v-else>{{ actorLabel(row) }}</template>
      </template>
      <template #cell-action="{ row }">{{ actionLabel(row) }}</template>
      <template #cell-target="{ row }">
        <RouterLink v-if="targetPath(row.targetType, row.targetId)" :to="targetPath(row.targetType, row.targetId)!">{{ targetLabel(row) }}</RouterLink>
        <template v-else>{{ targetLabel(row) }}</template>
      </template>
      <template #cell-details="{ row }">{{ detailsText(row.details) || t.admin.none }}</template>
    </DataTable>
    <PagerNav :total-pages="result.totalPages" />
  </template>
</template>

<style scoped>
.filters { padding: var(--s4); margin: var(--s4) 0; }
.filters .btn-row { margin-top: var(--s4); }
</style>
