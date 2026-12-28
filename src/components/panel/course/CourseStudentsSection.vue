<script setup lang="ts">
/**
 * "Bu kursun öğrencileri" on the Üyeler tab: the students with an open enrolment in this course (API doc 30, `courseId` filter), in the shared list
 * layout (ListTools, table, pager; owner, 2026-12-27). The age is in brackets after the name. The filters are kept here, not in the address: the tab
 * has other lists too.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { studentApi } from '@/api/students'
import type { StudentSort, StudentSource, StudentStatus, StudentSummary } from '@/api/types'
import ErrorState from '@/components/ui/ErrorState.vue'
import ListTools from '@/components/ui/ListTools.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import SortSelect from '@/components/ui/SortSelect.vue'
import StatusText from '@/components/ui/StatusText.vue'
import type { FilterField } from '@/components/ui/filterFields'
import { vStack } from '@/components/ui/stack'
import { errorMessage, t } from '@/i18n'
import { LIST_SIZE } from '@/pageSize'
import { STUDENT_SOURCES } from '@/panel/studentForm'

const props = defineProps<{ providerId: string; courseId: string; reloadKey?: number }>()

const SORTS: StudentSort[] = ['NAME_ASC', 'NAME_DESC', 'AGE_ASC', 'AGE_DESC']
const STATUSES: StudentStatus[] = ['ACTIVE', 'PASSIVE']
const none = { q: '', status: '' as StudentStatus | '', source: '' as StudentSource | '' }
const filters = reactive({ ...none })
const sort = ref<StudentSort>('NAME_ASC')
const page = ref(1)

const items = ref<StudentSummary[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const filtered = computed(() => !!(filters.q || filters.status || filters.source))
let token = 0

async function load(): Promise<void> {
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await studentApi.list(props.providerId, {
      courseId: props.courseId, q: filters.q || undefined, status: filters.status || undefined, source: filters.source || undefined,
      sort: sort.value, page: page.value - 1, size: LIST_SIZE,
    })
    if (mine !== token) return
    items.value = res.items
    totalPages.value = res.totalPages
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(load)
watch(() => [props.providerId, props.courseId, props.reloadKey], load)

function go(next: Partial<typeof none>): void {
  Object.assign(filters, next)
  page.value = 1
  void load()
}
function setSort(v: string): void {
  sort.value = v as StudentSort
  page.value = 1
  void load()
}
function setPage(n: number): void {
  page.value = n
  void load()
}
const fields = computed<FilterField[]>(() => [
  {
    key: 'status', id: 'cs-status', name: t.students.list.statusLabel, value: filters.status, test: 'cs-status',
    options: STATUSES.map((s) => ({ value: s, label: t.students.list.statuses[s]! })), set: (v) => go({ status: v as StudentStatus | '' }),
  },
  {
    key: 'source', id: 'cs-source', name: t.students.list.sourceLabel, value: filters.source, test: 'cs-source', allLabel: t.students.list.allSources,
    options: STUDENT_SOURCES.map((s) => ({ value: s, label: t.students.list.sources[s]! })), set: (v) => go({ source: v as StudentSource | '' }),
  },
])
const sortOptions = computed(() => SORTS.map((s) => ({ value: s, label: t.students.list.sorts[s]! })))
</script>

<template>
  <section aria-labelledby="course-students">
    <h2 id="course-students" class="hdot tone-ok">{{ t.students.course.studentsTitle }}</h2>
    <!-- nothing in the list, nothing to filter (owner 2026-12-27) -->
    <ListTools
      v-if="state !== 'ready' || items.length || filtered"
      id="cs"
      :fields="fields"
      :search="{ value: filters.q, label: t.students.list.searchLabel, placeholder: t.students.list.searchPlaceholder, button: t.students.list.search }"
      @search="(q) => go({ q })"
      @clear="go(none)"
    >
      <template #sort><SortSelect id="cs-sort" :label="t.students.list.sortLabel" :value="sort" :options="sortOptions" data-test="cs-sort" @change="setSort" /></template>
    </ListTools>
    <SkeletonRows v-if="state === 'loading'" :rows="3" />
    <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
    <p v-else-if="items.length === 0" class="surface muted">{{ filtered ? t.students.list.emptyFilterTitle : t.students.course.studentsNone }}</p>
    <template v-else>
      <div class="table-frame">
        <table v-stack class="rows" data-test="course-students">
          <caption class="visually-hidden">{{ t.students.course.studentsLabel }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.students.list.cols.name }}</th>
              <th scope="col">{{ t.students.list.cols.source }}</th>
              <th scope="col">{{ t.students.list.cols.status }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in items" :key="s.id">
              <td><RouterLink :to="`/panel/students/${encodeURIComponent(s.id)}`" class="link name">{{ s.firstName }} {{ s.lastName }}</RouterLink> ({{ s.age }})</td>
              <td>{{ t.students.list.sources[s.source] }}</td>
              <td><StatusText :kind="s.status === 'ACTIVE' ? 'active' : 'passive'" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <PagerNav :total-pages="totalPages" :page="page" @update:page="setPage" />
    </template>
  </section>
</template>

<style scoped>
section { margin-bottom: var(--s4); }
section h2 { margin-bottom: var(--s3); }
.name { font-weight: var(--fw-label); overflow-wrap: anywhere; }
.table-frame { margin-bottom: var(--s3); }
</style>
