<script setup lang="ts">
/**
 * Branşlar (docs/admin-panel.md 3.9). Two pages in one tab, chosen by `?view=` in the address:
 *  - the list: the 5 course types, each opening to its categories, branches and sub-branches with how many courses use each
 *    (inactive ones marked);
 *  - "Diğer" names: what providers typed as their own branch name, per type, paged.
 * "Listeye ekle" on a "Diğer" name opens PromoteBranchForm (category, optional parent, names, confirm with the course count).
 */
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminBranchNode, AdminBranchTree, AdminCustomBranch } from '@/api/adminTypes'
import type { CourseType, Paged } from '@/api/types'
import PromoteBranchForm from '@/components/admin/PromoteBranchForm.vue'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { oneOf, withParam } from '@/admin/query'
import { usePage } from '@/composables/usePage'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'
import ActiveChips from '@/components/ui/ActiveChips.vue'
import FilterFields from '@/components/ui/FilterFields.vue'
import { clearTarget, fieldChips } from '@/components/ui/filterFields'
import type { FilterField } from '@/components/ui/filterFields'

const TYPES: readonly CourseType[] = ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION']

const route = useRoute()
const router = useRouter()
const page = usePage()
usePageTitle(() => t.adminCatalog.branches.title)

const view = computed<'list' | 'custom'>(() => (oneOf(route.query.view, ['custom'] as const) ? 'custom' : 'list'))
const type = computed(() => oneOf(route.query.type, TYPES))

function show(v: 'list' | 'custom'): void {
  void router.push({ path: route.path, query: v === 'custom' ? { view: 'custom' } : {} })
}
function setType(value: string): void {
  void router.push({ path: route.path, query: withParam(route.query, 'type', value || undefined) })
}

// ---- The list
const tree = ref<AdminBranchTree | null>(null)
const treeLoading = ref(false)
const treeError = ref<string | null>(null)

async function loadTree(): Promise<void> {
  treeLoading.value = true
  treeError.value = null
  try {
    tree.value = await adminApi.branches()
  } catch (e) {
    treeError.value = adminErrorMessage(e)
  } finally {
    treeLoading.value = false
  }
}

// ---- "Diğer" names
const custom = ref<Paged<AdminCustomBranch> | null>(null)
const customLoading = ref(false)
const customError = ref<string | null>(null)
let seq = 0

async function loadCustom(): Promise<void> {
  const mine = ++seq
  customLoading.value = true
  customError.value = null
  try {
    const r = await adminApi.customBranches(type.value, page.value)
    if (mine === seq) custom.value = r
  } catch (e) {
    if (mine === seq) customError.value = adminErrorMessage(e)
  } finally {
    if (mine === seq) customLoading.value = false
  }
}

// ---- "Listeye ekle"
const promoting = ref<AdminCustomBranch | null>(null)
const promoteNotice = ref<string | null>(null)

async function startPromote(item: AdminCustomBranch): Promise<void> {
  promoteNotice.value = null
  if (!tree.value) await loadTree()
  if (tree.value) promoting.value = item
}
async function promoted(moved: number): Promise<void> {
  promoting.value = null
  promoteNotice.value = t.adminCatalog.branches.promote.moved(moved)
  tree.value = null
  await Promise.all([loadCustom(), loadTree()])
}

watch(
  [view, type, page],
  () => {
    if (view.value === 'list') {
      if (!tree.value) void loadTree()
    } else void loadCustom()
  },
  { immediate: true },
)

const b = computed(() => t.adminCatalog.branches)
function count(n: AdminBranchNode): string {
  return b.value.courseCount(n.courseCount, n.publishedCount)
}
function name(n: AdminBranchNode): string {
  return n.nameTr
}

const customColumns = computed<DataColumn[]>(() => [
  { key: 'name', label: b.value.cols.name },
  { key: 'type', label: b.value.cols.type },
  { key: 'courseCount', label: b.value.cols.courses, align: 'end' },
  { key: 'publishedCount', label: b.value.cols.published, align: 'end' },
  { key: 'actions', label: b.value.promote.open },
])

/** The select filters, written once: FilterFields draws the groups, the chips and "clear" come from the same list. */
const filterFields = computed<FilterField[]>(() => [
  {
    key: 'type',
    id: 'br-type',
    name: b.value.type,
    value: type.value ?? '',
    test: 'filter-type',
    options: [...TYPES.map((s) => ({ value: s, label: t.courses.types[s] }))],
    set: (v) => setType(v),
  },
])
const chips = computed(() => fieldChips(filterFields.value, undefined))
function removeChip(key: string): void {
  filterFields.value.find((f) => f.key === key)?.set('')
}
function clearFilters(): void {
  void router.push(clearTarget(route.path, route.query, ['type']))
}
</script>

<template>
  <h1>{{ b.title }}</h1>
  <div class="chips seg-row" role="group" :aria-label="b.tabsLabel">
    <button type="button" class="chip" :aria-pressed="view === 'list'" data-test="tab-list" @click="show('list')">{{ b.tabList }}</button>
    <button type="button" class="chip" :aria-pressed="view === 'custom'" data-test="tab-custom" @click="show('custom')">{{ b.tabCustom }}</button>
  </div>

  <!-- The list -->
  <template v-if="view === 'list'">
    <SkeletonRows v-if="treeLoading && !tree" :rows="5" />
    <ErrorState v-else-if="treeError" :message="treeError" @retry="loadTree" />
    <div v-else-if="tree" class="tree" data-test="tree">
      <details v-for="ty in tree.types" :key="ty.type" class="surface node" :data-test="`type-${ty.type}`">
        <summary>
          <span class="label">{{ t.courses.types[ty.type] ?? ty.type }}</span>
          <span class="muted">{{ b.courseCount(ty.courseCount, ty.publishedCount) }}</span>
        </summary>
        <p v-if="ty.categories.length === 0" class="muted">{{ b.noCategories }}</p>
        <ul class="level">
          <li v-for="cat in ty.categories" :key="cat.id">
            <details class="node">
              <summary>
                <span class="label">{{ name(cat) }}</span>
                <span v-if="!cat.active" class="pill off">{{ b.inactive }}</span>
                <span class="muted">{{ count(cat) }}</span>
              </summary>
              <p v-if="cat.branches.length === 0" class="muted">{{ b.noBranches }}</p>
              <ul class="level">
                <li v-for="br in cat.branches" :key="br.id">
                  <details class="node">
                    <summary>
                      <span class="label">{{ name(br) }}</span>
                      <span v-if="!br.active" class="pill off">{{ b.inactive }}</span>
                      <span class="muted">{{ count(br) }}</span>
                    </summary>
                    <ul v-if="br.subBranches.length" class="level" :aria-label="b.subBranches">
                      <li v-for="sb in br.subBranches" :key="sb.id" class="leaf">
                        <span class="label">{{ name(sb) }}</span>
                        <span v-if="!sb.active" class="pill off">{{ b.inactive }}</span>
                        <span class="muted">{{ count(sb) }}</span>
                      </li>
                    </ul>
                  </details>
                </li>
              </ul>
            </details>
          </li>
        </ul>
      </details>
      <details v-if="tree.uncategorized.length" class="surface node" data-test="uncategorized">
        <summary><span class="label">{{ b.uncategorized }}</span></summary>
        <ul class="level">
          <li v-for="br in tree.uncategorized" :key="br.id" class="leaf">
            <span class="label">{{ name(br) }}</span>
            <span v-if="!br.active" class="pill off">{{ b.inactive }}</span>
            <span class="muted">{{ count(br) }}</span>
          </li>
        </ul>
      </details>
    </div>
  </template>

  <!-- "Diğer" names -->
  <template v-else>
    <h2>{{ b.customTitle }}</h2>
    <p class="muted">{{ b.customHint }}</p>
    <PageMessage kind="success" :message="promoteNotice" />
    <PageMessage kind="error" :message="promoting ? null : treeError" />
    <PromoteBranchForm v-if="promoting && tree" :item="promoting" :tree="tree" @done="promoted" @cancel="promoting = null" />
    <form class="filters" role="search" @submit.prevent>
    <FilterFields :fields="filterFields" />
  </form>
  <ActiveChips :chips="chips" @remove="removeChip" @clear="clearFilters" />
    <SkeletonRows v-if="customLoading && !custom" :rows="5" />
    <ErrorState v-else-if="customError" :message="customError" @retry="loadCustom" />
    <template v-else-if="custom">
      <EmptyState v-if="custom.items.length === 0" :title="b.customEmptyTitle" :text="b.customEmptyText" />
      <DataTable v-else :columns="customColumns" :rows="custom.items" :row-key="(r: AdminCustomBranch) => `${r.type}:${r.name}`" :caption="b.listLabel">
        <template #cell-type="{ row }">{{ t.courses.types[(row as AdminCustomBranch).type] ?? (row as AdminCustomBranch).type }}</template>
        <template #cell-actions="{ row }">
          <button type="button" class="btn secondary" data-test="promote" :aria-label="b.promote.openFor((row as AdminCustomBranch).name)" @click="startPromote(row as AdminCustomBranch)">{{ b.promote.open }}</button>
        </template>
      </DataTable>
      <PagerNav :total-pages="custom.totalPages" />
    </template>
  </template>
</template>

<style scoped>
h2 { margin-top: var(--s5); }
.seg-row { display: flex; gap: var(--s2); margin: var(--s4) 0; }
.filters { margin: var(--s4) 0; }
.tree { display: grid; gap: var(--s3); }
.node { padding: var(--s3) var(--s4); }
.node .node { padding: var(--s2) 0; }
summary { cursor: pointer; display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s3); }
.label { font-weight: var(--fw-label); }
.level { list-style: none; margin: var(--s2) 0 0; padding: 0 0 0 var(--s5); display: grid; gap: var(--s1); }
.leaf { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s3); padding: var(--s1) 0; }
.pill.off { color: var(--muted); background: var(--sunk); }
</style>
