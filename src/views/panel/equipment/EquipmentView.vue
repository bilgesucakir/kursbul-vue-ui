<script setup lang="ts">
/**
 * Malzeme (menu page, `/panel/equipment`, docs/tabs/panel-equipment.md, API doc 34): what the kurum owns in numbers. A table of the item
 * types with Toplam, Öğrencilerde and Depoda, "Sırala" and a search (`?q=&sort=&page=` in the address), the way to Geciken iadeler, and Excel'e
 * aktar at the bottom. The second tab "Verilenler" (?tab=loans, EquipmentLoansTab) says which student holds what; the number under Öğrencilerde opens it
 * for that item (owner, 2026-12-27). Reads and the Excel file are open on every plan; the write buttons need the plan feature EQUIPMENT.
 */
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentItem, EquipmentSort } from '@/api/types'
import EquipmentLoansTab from '@/components/panel/equipment/EquipmentLoansTab.vue'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import ExportForm from '@/components/panel/ExportForm.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ListTools from '@/components/ui/ListTools.vue'
import type { FilterField } from '@/components/ui/filterFields'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SortSelect from '@/components/ui/SortSelect.vue'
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
const tab = computed<'items' | 'loans'>(() => (firstQuery(route.query.tab) === 'loans' ? 'loans' : 'items'))
/** Malzemeler or Verilen malzemeler: the first select of both lists. */
const listField = computed<FilterField>(() => ({
  key: 'tab', id: 'eq-list', name: t.equipment.tabs.label, value: tab.value, view: true, test: 'list',
  options: [{ value: 'items', label: t.equipment.tabs.items }, { value: 'loans', label: t.equipment.tabs.loans }],
  set: (v) => void router.push({ path: '/panel/equipment', query: v === 'loans' ? { tab: 'loans' } : {} }),
}))
const SORTS: EquipmentSort[] = ['NAME_ASC', 'NAME_DESC', 'TOTAL_DESC', 'TOTAL_ASC']
const sort = computed(() => SORTS.find((x) => x === firstQuery(route.query.sort)) ?? 'NAME_ASC')
const sortOptions = computed(() => SORTS.map((x) => ({ value: x, label: t.equipment.sorts[x]! })))

const items = ref<EquipmentItem[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const overdue = ref(0)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  if (!id || tab.value !== 'items') return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await equipmentApi.list(id, { q: q.value || undefined, sort: sort.value, page: page.value - 1, size: SIZE })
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

function go(next: { q?: string; sort?: string }): void {
  const v = { q: q.value, sort: sort.value as string, ...next }
  void router.push({ path: '/panel/equipment', query: { ...(v.q ? { q: v.q } : {}), ...(v.sort !== 'NAME_ASC' ? { sort: v.sort } : {}) } })
}
const clear = (): void => go({ q: '' })
const whoHas = (i: EquipmentItem) => ({ path: '/panel/equipment', query: { tab: 'loans', item: i.id } })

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
  <EquipmentLoansTab v-if="tab === 'loans' && pid" :provider-id="pid" :can-write="canWrite" :list-field="listField" />
  <template v-else>
  <ListTools
    id="eq"
    :fields="[listField]"
    :search="{ value: q, label: t.equipment.list.searchLabel, placeholder: t.equipment.list.searchPlaceholder, button: t.equipment.list.search }"
    @search="(v) => go({ q: v })"
    @clear="clear"
  >
    <template #after><RouterLink v-if="overdue > 0" to="/panel/equipment/overdue" class="pill bad" data-test="overdue-line">{{ t.equipment.list.overdue(overdue) }}</RouterLink></template>
    <template #sort><SortSelect id="eq-sort" :label="t.equipment.sortLabel" :value="sort" :options="sortOptions" data-test="sort" @change="(v) => go({ sort: v })" /></template>
  </ListTools>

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
  <EmptyState v-else-if="empty" :title="t.equipment.list.emptyFilterTitle" :text="t.equipment.list.emptyFilterText" />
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
          <td class="num" :data-label="t.equipment.list.cols.out"><RouterLink v-if="i.outQuantity > 0" :to="whoHas(i)" class="cbadge tone-eq who" :aria-label="t.equipment.loans.whoHas(i.name, i.outQuantity)" :title="t.equipment.loans.whoHas(i.name, i.outQuantity)" data-test="who-has">{{ i.outQuantity }}</RouterLink><span v-else class="cbadge quiet-n">{{ i.outQuantity }}</span></td>
          <td class="num" :data-label="t.equipment.list.cols.available"><span :class="['cbadge', i.availableQuantity > 0 ? 'tone-ok' : 'tone-bad']">{{ i.availableQuantity }}</span></td>
          <td v-if="canWrite" class="actions">
            <!-- Geri al comes first: it is not in every row, so Ver and Adet artır stay in line (owner, 2026-12-27) -->
            <div class="btn-row">
              <RouterLink
                v-if="i.outQuantity > 0"
                :to="{ path: itemPath(i), query: { from: here }, hash: '#open' }"
                class="btn secondary"
                :aria-label="t.equipment.list.takeBackFor(i.name)"
                data-test="take-back"
              ><AppIcon name="leave" />{{ t.equipment.list.takeBack }}</RouterLink>
              <RouterLink v-if="i.availableQuantity > 0" :to="to(`${itemPath(i)}/give`)" class="btn secondary" :aria-label="t.equipment.list.giveFor(i.name)" data-test="give"><AppIcon name="apply" />{{ t.equipment.list.give }}</RouterLink>
              <span v-else class="btn secondary muted slot" aria-hidden="true"><AppIcon name="apply" />{{ t.equipment.list.give }}</span>
              <RouterLink :to="to(`${itemPath(i)}/increase`)" class="btn secondary" :aria-label="t.equipment.list.increaseFor(i.name)" data-test="increase"><AppIcon name="plus" />{{ t.equipment.list.increase }}</RouterLink>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>
  </template>

  <ExportForm v-if="pid" class="export" no-dates :texts="t.equipment.export" :run="runExport" @notice="onExportNotice" />
</template>

<style scoped>
.who { text-decoration: underline; }
.table-frame { margin-bottom: var(--s3); }
.export { margin-top: var(--gap-section); }
.rows td { white-space: nowrap; }
.rows th.num { text-align: end; }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.name { min-width: 0; }
.link { font-weight: var(--fw-label); }
.actions .btn-row { gap: var(--s2); justify-content: flex-end; flex-wrap: nowrap; }
.rows th:last-child { text-align: end; }
/* nothing to give out: the place of Ver stays empty, so the other buttons line up from row to row */
.slot { visibility: hidden; }
@media (max-width: 599px) {
  .slot { display: none; }
}
</style>
