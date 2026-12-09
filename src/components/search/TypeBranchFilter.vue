<script setup lang="ts">
/**
 * Course type and branch in one list: the five course types, each with its branches under it (doc 14).
 * A type chip picks the whole type; branch chips pick only those branches. The search API ANDs `types` with `branchIds`,
 * so "all of Spor plus Resim" cannot be asked for. Therefore:
 *  - picking branches of a type turns that type's own chip off (the type stays in `types` only so the sports filters and the
 *    AND keep working: types = the whole types + the types of the chosen branches);
 *  - picking a whole type drops every chosen branch (a whole type next to single branches would hide the whole type).
 * A type opens to show its branches; it starts open when some of its branches are chosen.
 */
import { computed, ref, useId } from 'vue'
import { referenceApi } from '@/api/reference'
import type { Branch, CourseType } from '@/api/types'
import { branchName, filterByName, sortByName } from '@/account/interests'
import AppIcon from '@/components/ui/AppIcon.vue'
import { lang, t } from '@/i18n'
import { COURSE_TYPES } from '@/search/filters'

const props = defineProps<{ types: CourseType[] | undefined; branchIds: number[] | undefined }>()
const emit = defineEmits<{ change: [types: CourseType[], branchIds: number[]] }>()

/** Branches shown per type before "+ N branş". */
const FEW = 8
const baseId = useId()
const state = ref<'loading' | 'ready' | 'error'>('loading')
const byType = ref<Partial<Record<CourseType, Branch[]>>>({})
const open = ref<Set<CourseType>>(new Set())
const expanded = ref<Set<CourseType>>(new Set())
const query = ref<Partial<Record<CourseType, string>>>({})

const chosen = computed(() => new Set(props.branchIds ?? []))
const typeOfBranch = computed(() => {
  const m = new Map<number, CourseType>()
  for (const type of COURSE_TYPES) for (const b of byType.value[type] ?? []) m.set(b.id, type)
  return m
})
/** Types that have at least one chosen branch. */
const partial = computed(() => {
  const s = new Set<CourseType>()
  for (const id of chosen.value) {
    const type = typeOfBranch.value.get(id)
    if (type) s.add(type)
  }
  return s
})
/** Types picked as a whole: in `types` with none of their branches chosen. */
const whole = computed(() => new Set((props.types ?? []).filter((type) => !partial.value.has(type))))

async function load(): Promise<void> {
  state.value = 'loading'
  try {
    const lists = await Promise.all(COURSE_TYPES.map((type) => referenceApi.branches(type)))
    const next: Partial<Record<CourseType, Branch[]>> = {}
    COURSE_TYPES.forEach((type, i) => (next[type] = lists[i]))
    byType.value = next
    // A type with chosen branches starts open.
    for (const type of COURSE_TYPES) if ((next[type] ?? []).some((b) => chosen.value.has(b.id))) open.value.add(type)
    state.value = 'ready'
  } catch {
    state.value = 'error'
  }
}
void load()

function branchesOf(type: CourseType): Branch[] {
  const all = sortByName(byType.value[type] ?? [], lang.value)
  const picked = all.filter((b) => chosen.value.has(b.id))
  if (!expanded.value.has(type)) {
    // Featured first, then by name; chosen ones always stay visible.
    const rest = all.filter((b) => !chosen.value.has(b.id)).sort((p, q) => Number(q.featured) - Number(p.featured))
    return [...picked, ...rest.slice(0, Math.max(0, FEW - picked.length))]
  }
  const pool = filterByName(all, query.value[type] ?? '', lang.value)
  return [...picked, ...pool.filter((b) => !chosen.value.has(b.id))]
}
const hiddenCount = (type: CourseType): number => Math.max(0, (byType.value[type]?.length ?? 0) - branchesOf(type).length)

function toggleSet(s: Set<CourseType>, type: CourseType): Set<CourseType> {
  const next = new Set(s)
  if (next.has(type)) next.delete(type)
  else next.add(type)
  return next
}

/** The whole type on or off. On drops every chosen branch (see above). */
function pickType(type: CourseType): void {
  const types = new Set(whole.value)
  if (types.has(type)) types.delete(type)
  else types.add(type)
  emit('change', COURSE_TYPES.filter((x) => types.has(x)), [])
}

/** One branch on or off; `types` becomes the whole types plus the types of the chosen branches. */
function pickBranch(type: CourseType, id: number, on: boolean): void {
  const ids = new Set(chosen.value)
  if (on) ids.add(id)
  else ids.delete(id)
  const types = new Set(whole.value)
  types.delete(type)
  for (const b of ids) {
    const bt = typeOfBranch.value.get(b)
    if (bt) types.add(bt)
  }
  emit('change', COURSE_TYPES.filter((x) => types.has(x)), [...ids].sort((a, b) => a - b))
}

function countOf(type: CourseType): number {
  return (byType.value[type] ?? []).filter((b) => chosen.value.has(b.id)).length
}
</script>

<template>
  <fieldset class="tb">
    <legend>{{ t.search.group.typeBranch }}</legend>
    <p v-if="state === 'loading'" class="muted" role="status">{{ t.search.branchLoading }}</p>
    <p v-else-if="state === 'error'" class="muted" role="alert">{{ t.search.branchFailed }}</p>
    <ul class="types">
      <li v-for="type in COURSE_TYPES" :key="type" class="type">
        <div class="type-row">
          <button
            type="button"
            class="chip"
            :aria-pressed="whole.has(type) ? 'true' : 'false'"
            :data-test="`type-${type}`"
            @click="pickType(type)"
          >
            {{ t.courses.types[type] ?? type }}<template v-if="countOf(type) > 0"> ({{ countOf(type) }})</template>
          </button>
          <button
            v-if="state === 'ready' && (byType[type]?.length ?? 0) > 0"
            type="button"
            class="btn quiet small toggle"
            :aria-expanded="open.has(type) ? 'true' : 'false'"
            :aria-controls="`${baseId}-${type}`"
            :data-test="`open-${type}`"
            @click="open = toggleSet(open, type)"
          >
            {{ t.search.branchCount(byType[type]?.length ?? 0) }}
            <AppIcon name="chevron-down" :size="16" :class="{ flip: open.has(type) }" />
          </button>
        </div>
        <div v-if="state === 'ready' && open.has(type)" :id="`${baseId}-${type}`" class="branches">
          <input
            v-if="expanded.has(type)"
            v-model="query[type]"
            type="search"
            class="find"
            autocomplete="off"
            maxlength="60"
            :aria-label="t.search.branchSearch"
            :placeholder="t.search.branchSearch"
          />
          <p v-if="branchesOf(type).length === 0" class="muted">{{ t.search.branchNone }}</p>
          <div class="chips">
            <label v-for="b in branchesOf(type)" :key="b.id" class="chip">
              <input
                type="checkbox"
                :checked="chosen.has(b.id)"
                :data-test="`branch-${b.id}`"
                @change="pickBranch(type, b.id, ($event.target as HTMLInputElement).checked)"
              />
              <span>{{ branchName(b, lang) }}</span>
            </label>
            <button v-if="!expanded.has(type) && hiddenCount(type) > 0" type="button" class="btn quiet small" @click="expanded = toggleSet(expanded, type)">
              {{ t.search.branchMore(hiddenCount(type)) }}
            </button>
            <button v-else-if="expanded.has(type)" type="button" class="btn quiet small" @click="((expanded = toggleSet(expanded, type)), (query[type] = ''))">
              {{ t.search.branchLess }}
            </button>
          </div>
        </div>
      </li>
    </ul>
  </fieldset>
</template>

<style scoped>
.tb { border: 0; padding: 0; margin: 0; min-width: 0; }
.tb legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.types { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
.type-row { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); }
.toggle { display: inline-flex; align-items: center; gap: 4px; color: var(--muted); flex-shrink: 0; }
.branches { padding: var(--s2) 0 var(--s2) var(--s4); }
.chip { position: relative; }
.find { width: 100%; margin-bottom: var(--s2); }
.flip { transform: rotate(180deg); }
</style>
