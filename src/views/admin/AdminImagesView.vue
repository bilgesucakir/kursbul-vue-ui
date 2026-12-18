<script setup lang="ts">
/**
 * Görseller (docs/admin-panel.md 3.7): the newest pictures as thumbnails with kind and provider, for spotting bad uploads.
 * Filters (kind, provider from a link) and the page live in the address. "Görseli sil" opens the confirm step with a note;
 * nothing is sent before confirming. The provider's team sees the note in its history.
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminImageItem, ImageKind } from '@/api/adminTypes'
import type { Paged } from '@/api/types'
import AdminActionDialog from '@/components/admin/AdminActionDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { oneId, oneOf, withParam } from '@/admin/query'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDateTime } from '@/format'
import { t } from '@/i18n'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import { clearTarget, fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'

const KINDS: readonly ImageKind[] = ['PROVIDER_LOGO', 'COURSE_PHOTO', 'LOCATION_PHOTO']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminCatalog.images.title)

const kind = computed(() => oneOf(route.query.kind, KINDS))
const providerId = computed(() => oneId(route.query.providerId))

const result = ref<Paged<AdminImageItem> | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
let seq = 0

async function load(): Promise<void> {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await adminApi.images({ kind: kind.value, providerId: providerId.value }, page.value)
    if (mine === seq) result.value = r
  } catch (e) {
    if (mine === seq) error.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
watch([kind, providerId, page], load, { immediate: true })

function setParam(key: string, value: string | undefined): void {
  void router.push({ path: route.path, query: withParam(route.query, key, value) })
}

// ---- Delete: the confirm step first, nothing is sent before it
const pending = ref<AdminImageItem | null>(null)
const busy = ref(false)
const dialogError = ref<string | null>(null)

function ask(img: AdminImageItem): void {
  notice.value = null
  dialogError.value = null
  pending.value = img
}
function cancel(): void {
  if (!busy.value) pending.value = null
}
async function confirm(note: string): Promise<void> {
  const img = pending.value
  if (!img || busy.value) return
  busy.value = true
  dialogError.value = null
  try {
    await adminApi.deleteImage(img.id, note)
    pending.value = null
    notice.value = t.adminCatalog.images.deleted
    await load()
  } catch (e) {
    dialogError.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}

function kindWord(k: string): string {
  return t.adminCatalog.images.kinds[k] ?? k
}

/** The select filters, written once: FilterFields draws the groups, the chips and "clear" come from the same list. */
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'kind',
    id: 'img-kind',
    name: t.adminCatalog.images.kind,
    value: kind.value ?? '',
    test: 'filter-kind',
    options: [...KINDS.map((k) => ({ value: k, label: kindWord(k) }))],
    set: (v) => setParam('kind', v),
  },
])
const chips = computed(() => fieldChips(filterFields.value, undefined))
function removeChip(key: string): void {
  filterFields.value.find((f) => f.key === key)?.set('')
}
function clearFilters(): void {
  void router.push(clearTarget(route.path, route.query, ['kind']))
}
</script>

<template>
  <h1>{{ t.adminCatalog.images.title }}</h1>
  <PageMessage kind="success" :message="notice" />
  <form class="filters" role="search" :aria-label="t.adminCatalog.images.filterLabel" @submit.prevent>
    <FilterFields :fields="filterFields" />
  </form>
  <ActiveChips :chips="chips" @remove="removeChip" @clear="clearFilters" />
  <p v-if="providerId" class="muted" data-test="for-provider">
    {{ t.adminCatalog.images.forProvider }}
    <button type="button" class="quiet small" @click="setParam('providerId', undefined)">{{ t.adminCatalog.clearFilter }}</button>
  </p>

  <SkeletonRows v-if="loading && !result" :rows="5" />
  <ErrorState v-else-if="error" :message="error" @retry="load" />
  <template v-else-if="result">
    <EmptyState v-if="result.items.length === 0" :title="t.adminCatalog.images.emptyTitle" :text="t.adminCatalog.images.emptyText" />
    <ul v-else class="grid" :aria-label="t.adminCatalog.images.gridLabel" data-test="grid">
      <li v-for="img in result.items" :key="img.id" class="tile surface">
        <img :src="img.image.urls.small" :alt="t.adminCatalog.images.alt(kindWord(img.kind), img.providerName)" :width="img.image.width" :height="img.image.height" loading="lazy" decoding="async" class="thumb" />
        <p class="kind">{{ kindWord(img.kind) }}</p>
        <p class="muted"><RouterLink :to="`/admin/providers/${img.providerId}`">{{ img.providerName }}</RouterLink></p>
        <p class="muted">{{ formatDateTime(img.createdAt) }}<template v-if="!img.publiclyVisible"> · {{ t.adminCatalog.images.hidden }}</template></p>
        <button type="button" class="btn danger" data-test="delete" @click="ask(img)">{{ t.adminCatalog.images.delete }}</button>
      </li>
    </ul>
    <PagerNav :total-pages="result.totalPages" />
  </template>

  <AdminActionDialog
    :open="pending !== null"
    :title="t.adminCatalog.images.dialog.title"
    :text="t.adminCatalog.images.dialog.text"
    :confirm-label="busy ? t.adminCatalog.images.dialog.working : t.adminCatalog.images.dialog.confirm"
    :busy="busy"
    team
    :error="dialogError"
    @confirm="confirm"
    @cancel="cancel"
  />
</template>

<style scoped>
.filters { margin: var(--s4) 0; }
.grid { list-style: none; margin: var(--s4) 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(var(--w-thumb) * 2), 1fr)); gap: var(--s4); }
.tile { padding: var(--s3); display: flex; flex-direction: column; gap: var(--s2); }
.tile p { margin: 0; }
.thumb { width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: cover; border-radius: var(--radius); background: var(--sunk); }
.kind { font-weight: var(--fw-label); }
.tile .btn { align-self: flex-start; margin-top: var(--s1); }
</style>
