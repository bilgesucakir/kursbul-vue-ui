<script setup lang="ts">
/**
 * Genel bakış (`/panel`, docs/tabs/panel-overview.md): what is waiting for an answer, in words, one link per line.
 * Three groups (Bekleyenler, Kurslar, Kurum), each shown only when it has a line, each loading on its own. No numbers
 * as cards, no charts. The API has no overview call yet, so each line comes from the list it belongs to.
 * Quiet Design 3.0: a white card per group with a type-colour dot and a small count, compact rows, one soft button each.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { providerApplicationApi } from '@/api/applications'
import { providerChatApi } from '@/api/chat'
import { courseApi } from '@/api/courses'
import { providerApi } from '@/api/providers'
import PageHeader from '@/components/panel/PageHeader.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'
import {
  THREAD_PAGE,
  applicationsLine,
  courseLines,
  locationLines,
  membershipLines,
  messagesLine,
  tryoutsLine,
} from '@/panel/overview'
import type { OverviewLine } from '@/panel/overview'
import { currentProvider } from '@/panel/currentProvider'
import { useProviderId } from '@/panel/useProviderId'

type State = 'loading' | 'ready' | 'error'
interface Source {
  state: State
  lines: OverviewLine[]
}

const pid = useProviderId()
usePageTitle(() => t.panelHome.title)

const names = ['applications', 'tryouts', 'messages', 'courses', 'locations', 'membership'] as const
type Name = (typeof names)[number]
const sources = ref<Record<Name, Source>>(Object.fromEntries(names.map((n) => [n, { state: 'loading', lines: [] }])) as unknown as Record<Name, Source>)
let token = 0

const loaders: Record<Name, (id: string) => Promise<OverviewLine[]>> = {
  applications: async (id) => applicationsLine((await providerApplicationApi.list(id, { unseen: true, size: 1 })).totalElements),
  tryouts: async (id) => tryoutsLine((await providerApplicationApi.list(id, { status: 'TRYOUT_PENDING', size: 1 })).totalElements),
  messages: async (id) => {
    const page = await providerChatApi.list(id, 'NEWEST', 0, THREAD_PAGE)
    return messagesLine(page.items, page.totalElements)
  },
  courses: async (id) => courseLines((await courseApi.list(id, { size: 100 })).items),
  locations: async (id) => locationLines(await providerApi.locations(id)),
  membership: async (id) => membershipLines(await providerApi.membership(id)),
}

async function loadOne(name: Name): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = token
  sources.value[name] = { state: 'loading', lines: [] }
  try {
    const lines = await loaders[name](id)
    if (mine === token) sources.value[name] = { state: 'ready', lines }
  } catch {
    if (mine === token) sources.value[name] = { state: 'error', lines: [] }
  }
}

function loadAll(): void {
  token++
  for (const n of names) void loadOne(n)
}
onMounted(loadAll)
watch(pid, loadAll)

const GROUPS: { key: 'waiting' | 'courses' | 'provider'; members: Name[] }[] = [
  { key: 'waiting', members: ['applications', 'tryouts', 'messages'] },
  { key: 'courses', members: ['courses'] },
  { key: 'provider', members: ['locations', 'membership'] },
]

const groups = computed(() =>
  GROUPS.map((g) => {
    const list = g.members.map((m) => ({ name: m, ...sources.value[m] }))
    return {
      key: g.key,
      loading: list.some((s) => s.state === 'loading'),
      failed: list.filter((s) => s.state === 'error').map((s) => s.name),
      lines: list.flatMap((s) => s.lines),
    }
  }),
)
const visible = computed(() => groups.value.filter((g) => g.loading || g.failed.length > 0 || g.lines.length > 0))
const allDone = computed(() => groups.value.every((g) => !g.loading))
const nothing = computed(() => allDone.value && groups.value.every((g) => g.lines.length === 0 && g.failed.length === 0))
const providerName = computed(() => currentProvider.current.value?.name ?? '')
</script>

<template>
  <div class="home">
    <PageHeader :title="t.panelHome.title" :lead="providerName" />
    <div v-if="nothing" class="nothing surface" role="status" data-test="nothing">
      <p class="nothing-title">{{ t.panelHome.nothing }}</p>
      <p class="muted" data-test="nothing-hint">{{ t.panelHome.nothingHint }}</p>
    </div>

    <section v-for="g in visible" :key="g.key" :class="['group', 'surface', `g-${g.key}`]" :aria-labelledby="`home-${g.key}`" :data-test="`group-${g.key}`">
      <h2 :id="`home-${g.key}`">
        <span class="dot" aria-hidden="true"></span>
        {{ t.panelHome.groups[g.key] }}
        <span v-if="g.lines.length" class="group-count" data-test="group-count">{{ g.lines.length }}</span>
      </h2>
      <ul v-if="g.lines.length" class="lines">
        <li v-for="l in g.lines" :key="l.key" data-test="line">
          <span class="fact">{{ l.text }}</span>
          <RouterLink :to="l.to" class="action btn secondary" :aria-label="t.panelHome.linkLabel(l.action, l.text)">{{ l.action }}</RouterLink>
        </li>
      </ul>
      <p v-if="g.failed.length" class="muted" data-test="group-failed">{{ t.panelHome.loadFailed }}</p>
      <SkeletonRows v-if="g.loading" :rows="1" />
    </section>
  </div>
</template>

<style scoped>
/* Quiet Design 3.0: one white card per group, a small dot in the group's type colour before its title, compact rows with a soft button at the right */
.home { width: 100%; } /* the whole panel content width, like the other panel pages (owner, 2026-12-27) */
.group { margin-bottom: var(--s4); padding: var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); }
.g-waiting { --accent: var(--d3-type-music); }
.g-courses { --accent: var(--d3-type-education); }
.g-provider { --accent: var(--d3-type-crafts); }
.group h2 { display: flex; align-items: center; gap: var(--s2); margin: 0 0 var(--s2); font-size: var(--fs-item); }
.dot { flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); }
.group-count { display: inline-grid; place-items: center; min-width: var(--d3-size-panel-count); height: var(--d3-size-panel-count); padding: 0 var(--s2); border-radius: var(--radius-pill); background: var(--accent); color: var(--d3-on-type); font-size: var(--fs-small); font-weight: var(--fw-strong); }
.lines { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s0); }
/* The text always at the left, the button always at the right on the same row: a long text wraps to more lines, the button never drops under it (owner 2026-12-23) */
.lines li { display: flex; align-items: center; justify-content: space-between; gap: var(--s4); padding: var(--s2) var(--s3); border-radius: var(--radius); }
.lines li:hover { background: var(--field); } /* the row under the pointer is a little stronger */
.fact { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.action { flex: none; }
.nothing { padding: var(--s4); border-radius: var(--d3-radius-card); background: var(--surface); }
.nothing-title { margin: 0 0 var(--s1); font-weight: var(--fw-label); }
.nothing p { margin-top: 0; }
</style>
