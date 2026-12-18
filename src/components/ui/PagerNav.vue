<script setup lang="ts">
/**
 * < 1 2 3 >. Always shown when there is at least one page: one page reads "< 1 >" with both arrows disabled.
 * Two modes: by default the current page is the `page` query parameter (page 1 has no parameter, links);
 * with the `page` prop set (1-based) it is local: buttons and `update:page`, no router (lists inside a page).
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { usePage } from '@/composables/usePage'
import { t } from '@/i18n'
import AppIcon from '@/components/ui/AppIcon.vue'

const props = defineProps<{ totalPages: number; page?: number }>()
const emit = defineEmits<{ 'update:page': [page: number] }>()

const route = useRoute()
const queryPage = usePage()

const local = computed(() => props.page !== undefined)
const current = computed(() => (props.page !== undefined ? props.page : queryPage.value))

function to(n: number) {
  const query = { ...route.query }
  if (n <= 1) delete query.page
  else query.page = String(n)
  return { path: route.path, query }
}

/** 1 … 4 5 6 … 20: the first, the last and the neighbours of the current page. */
const items = computed<(number | null)[]>(() => {
  const total = props.totalPages
  const shown = new Set<number>([1, total, current.value - 1, current.value, current.value + 1])
  const list: (number | null)[] = []
  let last = 0
  for (const n of [...shown].filter((x) => x >= 1 && x <= total).sort((a, b) => a - b)) {
    if (n - last > 1) list.push(null)
    list.push(n)
    last = n
  }
  return list
})
</script>

<template>
  <nav v-if="totalPages >= 1" :aria-label="t.pager.label" class="pager">
    <template v-if="local">
      <button v-if="current > 1" type="button" class="arrow" :aria-label="t.pager.prev" data-test="pager-prev" @click="emit('update:page', current - 1)">
        <AppIcon name="chevron-left" />
      </button>
      <span v-else class="off arrow" aria-disabled="true" :aria-label="t.pager.prev"><AppIcon name="chevron-left" /></span>
      <template v-for="(n, i) in items" :key="n ?? `gap-${i}`">
        <span v-if="n === null" class="gap" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          :aria-current="n === current ? 'page' : undefined"
          :aria-label="t.pager.page(n)"
          @click="emit('update:page', n)"
        >{{ n }}</button>
      </template>
      <button v-if="current < totalPages" type="button" class="arrow" :aria-label="t.pager.next" data-test="pager-next" @click="emit('update:page', current + 1)">
        <AppIcon name="chevron-right" />
      </button>
      <span v-else class="off arrow" aria-disabled="true" :aria-label="t.pager.next"><AppIcon name="chevron-right" /></span>
    </template>
    <template v-else>
      <RouterLink v-if="current > 1" :to="to(current - 1)" rel="prev" class="arrow" :aria-current="undefined" :aria-label="t.pager.prev"><AppIcon name="chevron-left" /></RouterLink>
      <span v-else class="off arrow" aria-disabled="true" :aria-label="t.pager.prev"><AppIcon name="chevron-left" /></span>
      <template v-for="(n, i) in items" :key="n ?? `gap-${i}`">
        <span v-if="n === null" class="gap" aria-hidden="true">…</span>
        <RouterLink
          v-else
          :to="to(n)"
          :aria-current="n === current ? 'page' : undefined"
          :aria-label="t.pager.page(n)"
        >{{ n }}</RouterLink>
      </template>
      <RouterLink v-if="current < totalPages" :to="to(current + 1)" rel="next" class="arrow" :aria-current="undefined" :aria-label="t.pager.next"><AppIcon name="chevron-right" /></RouterLink>
      <span v-else class="off arrow" aria-disabled="true" :aria-label="t.pager.next"><AppIcon name="chevron-right" /></span>
    </template>
  </nav>
</template>

<style scoped>
/* Space only above (the list-to-pager gap); what follows brings its own section gap */
.pager { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--s1); padding: var(--gap-block) 0 0; }
.pager a, .pager button, .pager .off, .pager .gap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--target);
  min-height: var(--target);
  padding-inline: var(--s3);
  border-radius: var(--radius);
  border: 0;
  font: inherit;
}
.pager a, .pager button { text-decoration: none; color: var(--ink); background: var(--surface); font-weight: var(--fw-label); cursor: pointer; }
.pager a:hover, .pager button:hover { background: var(--primary-soft); color: var(--primary-text); text-decoration: none; }
.pager [aria-current='page'] { background: var(--primary); color: var(--on-primary); font-weight: var(--fw-strong); }
.pager .off, .pager .gap { color: var(--faint); }
/* The arrows have no box (owner, 2026-12-18): a usable arrow is bright, a disabled one grey. Both keep their width, so the numbers stay in the middle */
.pager .arrow, .pager .arrow:hover { background: none; }
.pager a.arrow, .pager button.arrow { color: var(--ink); }
.pager a.arrow:hover, .pager button.arrow:hover { color: var(--primary-text); }
.pager .off.arrow { color: var(--faint); cursor: default; }
</style>
