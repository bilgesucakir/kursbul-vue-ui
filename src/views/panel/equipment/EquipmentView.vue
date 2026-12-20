<script setup lang="ts">
/**
 * Malzeme (menu page, `/panel/equipment`, docs/tabs/panel-equipment.md, API doc 34): what the kurum owns in numbers. A table of the item
 * types with Toplam, Öğrencilerde and Depoda, a search (`?q=&page=` in the address), the way to Geciken iadeler, and Excel'e aktar at the
 * bottom. Reads and the Excel file are open on every plan; the write buttons need the plan feature EQUIPMENT.
 */
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentItem } from '@/api/types'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import ExportForm from '@/components/panel/ExportForm.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { firstQuery, totalPagesOf } from '@/panel/equipmentForm'
import { equipmentFlashText, takeEquipmentFlash } from '@/panel/equipmentFlash'
import { canManageStudents } from '@/panel/permissions'
import { useEquipmentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const SIZE = 20

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
const page = usePage()
const plan = useEquipmentPlan()
const { notice, show, focusTitle } = useNotice()
const flash = takeEquipmentFlash()
if (flash) show('success', equipmentFlashText(flash))

const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))

const q = computed(() => firstQuery(route.query.q).trim())
const draft = ref(q.value)
watch(q, (v) => (draft.value = v))

const items = ref<EquipmentItem[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const overdue = ref(0)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await equipmentApi.list(id, { q: q.value || undefined, page: page.value - 1, size: SIZE })
    if (mine !== token) return
    items.value = res.items
    totalPages.value = totalPagesOf(res)
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}

/** The count behind the Geciken iadeler line: one row asked for, only `totalElements` is read. An extra, so a failure leaves the line out. */
async function loadOverdue(): Promise<void> {
  const id = pid.value
  if (!id) return
  try {
    overdue.value = (await equipmentApi.overdue(id, { size: 1 })).totalElements
  } catch {
    overdue.value = 0
  }
}

onMounted(() => {
  void load()
  void loadOverdue()
})
watch(() => route.fullPath, () => void load())
watch(pid, () => {
  void load()
  void loadOverdue()
})

function search(): void {
  const next = draft.value.trim()
  void router.push({ path: '/panel/equipment', query: next ? { q: next } : {} })
}
function clear(): void {
  draft.value = ''
  void router.push({ path: '/panel/equipment' })
}

/** Where a button of a row goes: the page it opens, and the list as it is now to come back to. */
const here = computed(() => route.fullPath)
const to = (path: string) => ({ path, query: { from: here.value } })
const itemPath = (i: EquipmentItem) => `/panel/equipment/${encodeURIComponent(i.id)}`
const empty = computed(() => items.value.length === 0 && state.value === 'ready')

const runExport = () => equipmentApi.exportAll(pid.value!)
function onExportNotice(kind: 'success' | 'error', text: string): void {
  show(kind, text)
  void focusTitle()
}
</script>

<template>
  <PageHeader :title="t.equipment.title">
    <div v-if="canWrite" class="btn-row">
      <RouterLink to="/panel/equipment/import" class="btn excel" data-test="upload"><AppIcon name="upload" />{{ t.equipment.list.upload }}</RouterLink>
      <RouterLink to="/panel/equipment/new" class="btn" data-test="add"><AppIcon name="plus" />{{ t.equipment.list.add }}</RouterLink>
    </div>
  </PageHeader>

  <NoticeBar :notice="notice" />
  <EquipmentPlanNotice v-if="showPlanNotice" />
  <div class="toolbar">
    <p v-if="overdue > 0" class="overdue" data-test="overdue-line">
      <RouterLink to="/panel/equipment/overdue" class="pill bad"><span class="dot" aria-hidden="true" />{{ t.equipment.list.overdue(overdue) }}</RouterLink>
    </p>
    <form class="search" role="search" novalidate @submit.prevent="search">
      <input id="eq-q" v-model="draft" type="search" maxlength="100" autocomplete="off" :placeholder="t.equipment.list.searchPlaceholder" :aria-label="t.equipment.list.searchLabel" data-test="q" />
      <button type="submit" class="btn"><AppIcon name="search" />{{ t.equipment.list.search }}</button>
    </form>
    <ActiveChips :chips="q ? [{ key: 'q', label: q }] : []" @remove="clear" @clear="clear" />
  </div>

  <SkeletonRows v-if="state === 'loading'" :rows="4" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <EmptyState v-else-if="empty && !q" :title="t.equipment.list.emptyTitle" :text="t.equipment.list.emptyText">
    <template v-if="canWrite">
      <div class="btn-row">
        <RouterLink to="/panel/equipment/new" class="btn"><AppIcon name="plus" />{{ t.equipment.list.add }}</RouterLink>
        <RouterLink to="/panel/equipment/import" class="btn excel"><AppIcon name="upload" />{{ t.equipment.list.upload }}</RouterLink>
      </div>
    </template>
  </EmptyState>
  <EmptyState v-else-if="empty" :title="t.equipment.list.emptyFilterTitle" :text="t.equipment.list.emptyFilterText">
    <button type="button" class="btn secondary" @click="clear">{{ t.equipment.list.clear }}</button>
  </EmptyState>
  <template v-else>
    <div class="table-frame">
    <table v-stack class="rows" data-test="items">
      <caption class="visually-hidden">{{ t.equipment.list.listLabel }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ t.equipment.list.cols.name }}</th>
          <th scope="col" class="num">{{ t.equipment.list.cols.total }}</th>
          <th scope="col" class="num">{{ t.equipment.list.cols.out }}</th>
          <th scope="col" class="num">{{ t.equipment.list.cols.available }}</th>
          <th v-if="canWrite" scope="col">{{ t.equipment.list.cols.actions }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="i in items" :key="i.id" :data-test="`item-${i.id}`">
          <td class="name"><RouterLink :to="itemPath(i)" class="link">{{ i.name }}</RouterLink></td>
          <td class="num" :data-label="t.equipment.list.cols.total">{{ i.totalQuantity }}</td>
          <td class="num" :data-label="t.equipment.list.cols.out"><span :class="['cbadge', i.outQuantity > 0 ? 'tone-eq' : 'quiet-n']">{{ i.outQuantity }}</span></td>
          <td class="num" :data-label="t.equipment.list.cols.available"><span :class="['cbadge', i.availableQuantity > 0 ? 'tone-ok' : 'tone-bad']">{{ i.availableQuantity }}</span></td>
          <td v-if="canWrite" class="actions">
            <div class="btn-row">
              <RouterLink v-if="i.availableQuantity > 0" :to="to(`${itemPath(i)}/give`)" class="btn secondary" :aria-label="t.equipment.list.giveFor(i.name)" data-test="give"><AppIcon name="apply" />{{ t.equipment.list.give }}</RouterLink>
              <span v-else class="muted none" data-test="none-in-storage">{{ t.equipment.list.noneInStorage }}</span>
              <RouterLink
                v-if="i.outQuantity > 0"
                :to="{ path: itemPath(i), query: { from: here }, hash: '#open' }"
                class="btn secondary"
                :aria-label="t.equipment.list.takeBackFor(i.name)"
                data-test="take-back"
              ><AppIcon name="leave" />{{ t.equipment.list.takeBack }}</RouterLink>
              <RouterLink :to="to(`${itemPath(i)}/increase`)" class="btn secondary" :aria-label="t.equipment.list.increaseFor(i.name)" data-test="increase"><AppIcon name="plus" />{{ t.equipment.list.increase }}</RouterLink>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>

  <ExportForm v-if="pid" no-dates :texts="t.equipment.export" :run="runExport" @notice="onExportNotice" />
</template>

<style scoped>
.toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s3) var(--s4); margin-bottom: var(--gap-block); }
.overdue { margin: 0; }
.overdue .pill:hover { text-decoration: none; }
/* The box and Ara (and Temizle) stay on one line: the box shrinks, the buttons never wrap */
.search { display: flex; flex-wrap: nowrap; align-items: center; gap: var(--s2); margin-inline-start: auto; min-width: 0; max-width: 100%; }
.search input { flex: 0 1 var(--w-field); min-width: 0; }
.search .btn { flex: none; }
.table-frame { margin-bottom: var(--s3); }
.rows td { white-space: nowrap; }
.rows th.num { text-align: end; }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.name { min-width: 0; }
.link { font-weight: var(--fw-label); }
.actions .btn-row { gap: var(--s2); justify-content: flex-end; }
.rows th:last-child { text-align: end; }
.none { display: inline-flex; align-items: center; min-height: var(--target); }
/* Phones: the search box takes the whole row with Ara at its right, "Geciken iadeler" sits under it at the left; the cards are the shared table.stack */
@media (max-width: 599px) {
  .toolbar { flex-direction: column; align-items: stretch; gap: var(--s3); }
  .search { order: -1; margin-inline-start: 0; width: 100%; }
  .search input { flex: 1 1 auto; }
  .overdue { align-self: flex-start; }
}
</style>
