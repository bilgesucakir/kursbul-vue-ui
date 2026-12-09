<script setup lang="ts">
/** Önceki 1 2 3 Sonraki. The current page is the `page` query parameter (page 1 has no parameter). */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { usePage } from '@/composables/usePage'
import { t } from '@/i18n'

const props = defineProps<{ totalPages: number }>()

const route = useRoute()
const page = usePage()

function to(n: number) {
  const query = { ...route.query }
  if (n <= 1) delete query.page
  else query.page = String(n)
  return { path: route.path, query }
}

/** 1 … 4 5 6 … 20: the first, the last and the neighbours of the current page. */
const items = computed<(number | null)[]>(() => {
  const total = props.totalPages
  const shown = new Set<number>([1, total, page.value - 1, page.value, page.value + 1])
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
  <nav v-if="totalPages > 1" :aria-label="t.pager.label" class="pager">
    <RouterLink v-if="page > 1" :to="to(page - 1)" rel="prev">{{ t.pager.prev }}</RouterLink>
    <span v-else class="off" aria-disabled="true">{{ t.pager.prev }}</span>
    <template v-for="(n, i) in items" :key="n ?? `gap-${i}`">
      <span v-if="n === null" class="gap" aria-hidden="true">…</span>
      <RouterLink
        v-else
        :to="to(n)"
        :aria-current="n === page ? 'page' : undefined"
        :aria-label="t.pager.page(n)"
      >{{ n }}</RouterLink>
    </template>
    <RouterLink v-if="page < totalPages" :to="to(page + 1)" rel="next">{{ t.pager.next }}</RouterLink>
    <span v-else class="off" aria-disabled="true">{{ t.pager.next }}</span>
  </nav>
</template>

<style scoped>
.pager { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1); padding: var(--s5) 0; }
.pager a, .pager .off, .pager .gap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--target);
  min-height: var(--target);
  padding-inline: var(--s3);
  border-radius: var(--radius);
}
.pager a { text-decoration: none; color: var(--ink); background: var(--surface); font-weight: var(--fw-label); }
.pager a:hover { background: var(--primary-soft); color: var(--primary-text); text-decoration: none; }
.pager a[aria-current='page'] { background: var(--primary); color: var(--on-primary); font-weight: 700; }
.pager .off, .pager .gap { color: var(--faint); }
</style>
