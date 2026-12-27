<script setup lang="ts">
/**
 * The aidat history on the student page (API doc 33): the student's records across all courses of the kurum, newest period first,
 * paged, cancelled ones too. Each row says the course, the period in words, the amount, the paid-on day and the status, and links
 * to the record. A read: open on every plan. The page of the list is the `page` query parameter, like the other lists.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { duesApi } from '@/api/dues'
import type { DuesRecord } from '@/api/types'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { usePage } from '@/composables/usePage'
import { formatDay, formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import { periodWords } from '@/panel/duesPeriod'

const SIZE = 10

const props = defineProps<{ providerId: string; studentId: string }>()
const page = usePage()

const items = ref<DuesRecord[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  if (!props.providerId || !props.studentId) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await duesApi.history(props.providerId, props.studentId, { page: page.value - 1, size: SIZE })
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
watch([() => props.providerId, () => props.studentId, page], load)

const words = (r: DuesRecord) => periodWords(r.billingPeriod, r.periodStart, r.periodLabel, r.periodEnd)
const to = (r: DuesRecord) => `/panel/courses/${encodeURIComponent(r.courseId)}/dues/${encodeURIComponent(r.id)}`
const empty = computed(() => items.value.length === 0 && state.value === 'ready')
</script>

<template>
  <section aria-labelledby="stu-dues" class="block" data-test="dues-history">
    <h2 id="stu-dues">{{ t.dues.history.title }}</h2>
    <div class="surface">
      <p class="muted">{{ t.dues.history.intro }}</p>
      <SkeletonRows v-if="state === 'loading'" :rows="2" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <p v-else-if="empty" class="muted" data-test="dues-empty">{{ t.dues.history.empty }}</p>
      <template v-else>
        <ul class="rows" :aria-label="t.dues.history.label">
          <li v-for="r in items" :key="r.id" :class="{ cancelled: r.status === 'CANCELLED' }" :data-test="`history-${r.id}`">
            <div class="line">
              <span :class="['tdot', r.status === 'CANCELLED' ? 'tone-bad' : 'tone-ok']" aria-hidden="true"></span><RouterLink :to="to(r)" class="what" :aria-label="t.dues.history.open(r.courseName, words(r))">{{ r.courseName }}</RouterLink>
              <span class="period">{{ words(r) }}</span>
            </div>
            <p class="meta">
              <span class="amount">{{ formatLira(r.amount) }}</span>
              <span class="muted">{{ t.dues.history.paidOn(formatDay(r.paidOn)) }}</span>
              <StatusText :kind="r.status === 'CANCELLED' ? 'cancelled' : 'paid'" />
            </p>
          </li>
        </ul>
        <PagerNav :total-pages="totalPages" />
      </template>
    </div>
  </section>
</template>

<style scoped>
.block { margin-bottom: var(--s4); }
.block { --accent: var(--d3-type-music); }
.block h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s3); font-size: var(--fs-item); }
.block h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); } /* a small dot in the section's type colour */
.rows { margin: 0 0 var(--s3); }
.rows li.cancelled .what, .rows li.cancelled .period, .rows li.cancelled .amount { color: var(--muted); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); }
.what { font-weight: var(--fw-label); overflow-wrap: anywhere; }
.period { font-weight: var(--fw-label); }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); margin: var(--s1) 0 0; }
.amount { font-weight: var(--fw-label); font-variant-numeric: tabular-nums; }
</style>
