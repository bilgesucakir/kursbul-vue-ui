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
import ListTools from '@/components/ui/ListTools.vue'
import MoreFilters from '@/components/ui/MoreFilters.vue'
import type { FilterField } from '@/components/ui/filterFields'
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

// The id fields: filled from the address, sent with "Uygula" (typing an id does not search at every key). The selects and the dates work at once.
const ID_KEYS = ['providerId', 'actorAccountId', 'subjectAccountId', 'targetId'] as const
const ids = reactive({ providerId: '', actorAccountId: '', subjectAccountId: '', targetId: '' })
function fillIds(): void {
  for (const k of ID_KEYS) ids[k] = filters.value[k] ?? ''
}
fillIds()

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
watch(filters, fillIds)

/** The filters of the address with these changes, from page 1. */
function go(next: Record<string, string>): void {
  const values: Record<string, string | undefined> = { ...filters.value, ...next }
  const query: Record<string, string> = {}
  for (const k of FILTER_KEYS) if (values[k]) query[k] = values[k]!
  void router.push({ path: route.path, query })
}
const applyIds = (): void => go(Object.fromEntries(ID_KEYS.map((k) => [k, ids[k].trim()])))
const range = computed({ get: () => ({ from: filters.value.from ?? '', to: filters.value.to ?? '' }), set: (r) => go(r) })

function clear(): void {
  void router.push({ path: route.path })
}

const targetTypes = computed(() => Object.keys(t.admin.activity.targetTypes))
const actionKeys = computed(() => Object.keys(t.admin.activity.actions).sort((x, y) => (t.admin.activity.actions[x] ?? x).localeCompare(t.admin.activity.actions[y] ?? y)))

const filterFields = computed<FilterField[]>(() => {
  const field = (key: 'actorKind' | 'action' | 'targetType', name: string, keys: readonly string[], words: Record<string, string>): FilterField => ({
    key, id: `act-${key}`, name, value: filters.value[key] ?? '', test: `f-${key}`, options: keys.map((k) => ({ value: k, label: words[k] ?? k })), set: (v) => go({ [key]: v }),
  })
  const a = t.admin.activity
  return [
    field('actorKind', a.actorKind, ACTOR_KINDS, a.actorKinds),
    field('action', a.action, actionKeys.value, a.actions),
    field('targetType', a.targetType, targetTypes.value, a.targetTypes),
  ]
})
const idSet = computed(() => ID_KEYS.some((k) => !!filters.value[k]))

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
  <ListTools id="act" :fields="filterFields" :active="!!(range.from || range.to) || idSet" @clear="clear">
    <template #after>
      <div class="field">
        <label class="visually-hidden" for="act-range">{{ t.admin.activity.dates }}</label>
        <DateRangeField id="act-range" v-model="range" :placeholder="t.admin.activity.dates" />
      </div>
    </template>
  </ListTools>
  <div class="ids">
    <MoreFilters id="act-ids" :active="idSet">
      <form class="surface" :aria-label="t.admin.activity.filterLabel" @submit.prevent="applyIds">
        <div class="field-row">
          <FormField v-for="k in ID_KEYS" :key="k" :label="t.admin.activity[k]" v-slot="f">
            <input :id="f.id" v-model="ids[k]" type="text" autocomplete="off" spellcheck="false" :data-test="`f-${k}`" />
          </FormField>
        </div>
        <button type="submit" class="btn" data-test="apply">{{ t.admin.apply }}</button>
      </form>
    </MoreFilters>
  </div>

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
.ids { display: grid; justify-items: start; gap: var(--s3); margin-bottom: var(--gap-block); }
.ids form { padding: var(--s4); }
</style>
