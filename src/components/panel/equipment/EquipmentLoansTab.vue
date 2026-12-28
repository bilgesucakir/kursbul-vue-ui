<script setup lang="ts">
/**
 * "Verilenler", the second tab of Malzeme (docs/tabs/panel-equipment.md, API doc 34): which item is with which student, how many, since when and when it
 * is expected back (owner, 2026-12-27). Filters apply at once, "Sırala" is at the right, the search under them looks at the item and the student name;
 * all in the address (?tab=loans&item=&status=&q=&sort=&page=). It opens on what is with the students now.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentItem, EquipmentLoan, EquipmentLoanSort } from '@/api/types'
import AppIcon from '@/components/ui/AppIcon.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import ListTools from '@/components/ui/ListTools.vue'
import type { FilterField } from '@/components/ui/filterFields'
import SortSelect from '@/components/ui/SortSelect.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { vStack } from '@/components/ui/stack'
import { usePage } from '@/composables/usePage'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { LIST_SIZE } from '@/pageSize'
import { firstQuery, totalPagesOf } from '@/panel/equipmentForm'

const props = defineProps<{ providerId: string; canWrite: boolean }>()

const STATUSES = ['OPEN', 'LATE', 'CLOSED', 'ALL'] as const
type Status = (typeof STATUSES)[number]
const SORTS: EquipmentLoanSort[] = ['GIVEN_DESC', 'GIVEN_ASC', 'EXPECTED_ASC', 'EXPECTED_DESC', 'ITEM_ASC', 'ITEM_DESC', 'STUDENT_ASC', 'STUDENT_DESC', 'QUANTITY_DESC', 'QUANTITY_ASC']

const route = useRoute()
const router = useRouter()
const page = usePage()
const item = computed(() => firstQuery(route.query.item))
const q = computed(() => firstQuery(route.query.q).trim().slice(0, 100))
const status = computed<Status>(() => STATUSES.find((s) => s === firstQuery(route.query.status)) ?? 'OPEN')
const sort = computed(() => SORTS.find((s) => s === firstQuery(route.query.sort)) ?? 'GIVEN_DESC')
const filtered = computed(() => !!(item.value || q.value) || status.value !== 'OPEN')
const sortOptions = computed(() => SORTS.map((s) => ({ value: s, label: t.equipment.loans.sorts[s]! })))

function go(next: { item?: string; q?: string; status?: string; sort?: string }): void {
  const v = { item: item.value, q: q.value, status: status.value as string, sort: sort.value as string, ...next }
  const query: Record<string, string> = { tab: 'loans' }
  if (v.item) query.item = v.item
  if (v.status !== 'OPEN') query.status = v.status
  if (v.q) query.q = v.q
  if (v.sort !== 'GIVEN_DESC') query.sort = v.sort
  void router.push({ path: '/panel/equipment', query })
}

const loans = ref<EquipmentLoan[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
/** Not one loan, open or closed. The list opens on the open ones, so an empty list alone does not say it. */
const none = ref(false)
let token = 0
async function load(): Promise<void> {
  if (firstQuery(route.query.tab) !== 'loans') return // already on the way to another page
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await equipmentApi.allLoans(props.providerId, {
      itemId: item.value || undefined, q: q.value || undefined, status: status.value === 'LATE' ? 'OPEN' : status.value, overdueOnly: status.value === 'LATE',
      sort: sort.value, page: page.value - 1, size: LIST_SIZE,
    })
    const nothing = res.items.length === 0 && !filtered.value && (await equipmentApi.allLoans(props.providerId, { status: 'ALL', size: 1 })).items.length === 0
    if (mine !== token) return
    none.value = nothing
    loans.value = res.items
    totalPages.value = totalPagesOf(res)
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
/** The items of the select. An extra: without them the search still finds an item. */
const items = ref<EquipmentItem[]>([])
async function loadItems(): Promise<void> {
  try {
    items.value = (await equipmentApi.list(props.providerId, { size: 200, sort: 'NAME_ASC' })).items
  } catch {
    items.value = []
  }
}
onMounted(() => {
  void load()
  void loadItems()
})
watch(() => route.fullPath, () => void load())
watch(() => props.providerId, () => {
  void load()
  void loadItems()
})

const fullName = (l: EquipmentLoan) => `${l.firstName} ${l.lastName}`.trim() || t.equipment.unnamedStudent
const kind = (l: EquipmentLoan) => (l.status === 'OPEN' ? 'loanOpen' : l.status === 'RETURNED' ? 'loanReturned' : 'loanGivenAway')
const itemPath = (l: EquipmentLoan) => `/panel/equipment/${encodeURIComponent(l.itemId)}`
/** Open: what is still out (and how many were given when some came back); closed: what was given. */
const count = (l: EquipmentLoan) =>
  l.status !== 'OPEN' ? String(l.quantity) : l.outstandingQuantity === l.quantity ? String(l.quantity) : t.equipment.loans.ofGiven(l.outstandingQuantity, l.quantity)

/** Which item, which loans; "Şu an öğrencide" is the default, so it does not count as a filter. */
const fields = computed<FilterField[]>(() => [
  {
    key: 'item', id: 'loans-item', name: t.equipment.loans.item, value: item.value, test: 'loan-item', allLabel: t.equipment.loans.allItems,
    options: items.value.map((i) => ({ value: i.id, label: i.name })), set: (v) => go({ item: v }),
  },
  {
    key: 'status', id: 'loans-status', name: t.equipment.loans.statusLabel, value: status.value, view: true, test: 'loan-status',
    options: STATUSES.map((s) => ({ value: s, label: t.equipment.loans.statuses[s]! })), set: (v) => go({ status: v }),
  },
])
</script>

<template>
  <!-- nothing was ever given out: nothing to filter (owner 2026-12-27) -->
  <ListTools
    v-if="!none"
    id="loans"
    :fields="fields"
    :active="status !== 'OPEN'"
    :search="{ value: q, label: t.equipment.loans.searchLabel, placeholder: t.equipment.loans.searchPlaceholder, button: t.equipment.list.search }"
    @search="(v) => go({ q: v })"
    @clear="go({ item: '', q: '', status: 'OPEN' })"
  >
    <template #sort><SortSelect id="loans-sort" :label="t.equipment.sortLabel" :value="sort" :options="sortOptions" data-test="loan-sort" @change="(v) => go({ sort: v })" /></template>
  </ListTools>

  <SkeletonRows v-if="state === 'loading'" :rows="5" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <p v-else-if="loans.length === 0" class="surface muted" data-test="loans-empty">{{ none ? t.equipment.loans.none : filtered ? t.equipment.loans.emptyFilter : t.equipment.loans.empty }}</p>
  <template v-else>
    <div class="table-frame">
      <table v-stack class="rows" data-test="loans">
        <caption class="visually-hidden">{{ t.equipment.loans.caption }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.equipment.loans.item }}</th>
            <th scope="col">{{ t.equipment.loans.student }}</th>
            <th scope="col" class="num">{{ t.equipment.loans.quantity }}</th>
            <th scope="col">{{ t.equipment.loans.givenOn }}</th>
            <th scope="col">{{ t.equipment.loans.expected }}</th>
            <th scope="col">{{ t.equipment.loans.status }}</th>
            <th v-if="canWrite" scope="col"><span class="visually-hidden">{{ t.equipment.list.cols.actions }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in loans" :key="l.id" data-test="loan-row">
            <td class="wrap"><RouterLink :to="itemPath(l)" class="link">{{ l.itemName }}</RouterLink></td>
            <td class="wrap"><RouterLink :to="`/panel/students/${encodeURIComponent(l.studentId)}`">{{ fullName(l) }}</RouterLink></td>
            <td class="num">{{ count(l) }}</td>
            <td>{{ formatDay(l.givenOn) }}</td>
            <td :class="{ muted: !l.expectedBackOn }">{{ l.expectedBackOn ? formatDay(l.expectedBackOn) : t.equipment.item.noExpected }}</td>
            <td><StatusText :kind="l.overdue ? 'overdue' : kind(l)" /></td>
            <td v-if="canWrite" class="act">
              <RouterLink
                v-if="l.status === 'OPEN'"
                :to="{ path: `${itemPath(l)}/loans/${encodeURIComponent(l.id)}/return`, query: { from: route.fullPath } }"
                class="btn secondary"
                :aria-label="t.equipment.loans.takeBackFor(l.itemName, fullName(l))"
                data-test="loan-return"
              ><AppIcon name="leave" />{{ t.equipment.list.takeBack }}</RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.table-frame { margin-bottom: var(--s3); }
.rows td { white-space: nowrap; }
@media not all and (max-width: 599px) { .rows :is(th, td) { padding-inline: var(--s3); } } /* seven columns fit the panel */
.rows td.wrap { white-space: normal; }
.link { font-weight: var(--fw-label); }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.act { text-align: end; }
</style>
