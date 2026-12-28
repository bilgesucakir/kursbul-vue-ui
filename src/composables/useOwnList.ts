import { computed, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePage } from '@/composables/usePage'
import { LIST_SIZE } from '@/pageSize'
import { applyOwn, emptyOwnQuery, ownChoices, ownNarrowed } from '@/search/ownLists'
import type { OwnRow } from '@/search/ownLists'

/**
 * Search, filters, order and pages over rows that are all here already. The page number stays in the address (PagerNav); a change of the tools goes
 * back to page 1, and a page past the end shows the last one. `also` = a filter the page has itself (the application status).
 */
export function useOwnList<T>(rows: Ref<T[]>, row: (item: T) => OwnRow, also: (item: T) => boolean = () => true) {
  const route = useRoute()
  const router = useRouter()
  const asked = usePage()
  const query = ref(emptyOwnQuery())
  const choices = computed(() => ownChoices(rows.value.map(row)))
  const found = computed(() => applyOwn(rows.value.filter(also), query.value, row))
  const totalPages = computed(() => Math.max(1, Math.ceil(found.value.length / LIST_SIZE)))
  const page = computed(() => Math.min(asked.value, totalPages.value))
  const shown = computed(() => found.value.slice((page.value - 1) * LIST_SIZE, page.value * LIST_SIZE))
  const narrowed = computed(() => ownNarrowed(query.value))
  const clear = (): void => {
    query.value = emptyOwnQuery(query.value.sort)
  }
  const toPage = (n: number): void => void router.replace({ path: route.path, query: { ...route.query, page: n > 1 ? String(n) : undefined } })
  watch(query, () => {
    if (asked.value !== 1) toPage(1)
  })
  // A page past the end (a course was left): the address follows what is shown
  watch([asked, totalPages, () => rows.value.length], () => {
    if (rows.value.length > 0 && asked.value > totalPages.value) toPage(totalPages.value)
  })
  return { query, choices, found, shown, totalPages, narrowed, clear }
}
