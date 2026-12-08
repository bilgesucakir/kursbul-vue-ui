<script setup lang="ts">
/**
 * The branch filter: a closed section that loads the branches (doc 14) of the chosen course types, or of all five when none is chosen,
 * with a search box and checkboxes. The branches are read only when the section is opened.
 */
import { computed, ref, watch } from 'vue'
import { referenceApi } from '@/api/reference'
import type { Branch, CourseType } from '@/api/types'
import FormField from '@/components/ui/FormField.vue'
import { branchName, filterByName, sortByName } from '@/account/interests'
import { lang, t } from '@/i18n'
import { COURSE_TYPES } from '@/search/filters'

const props = defineProps<{ types: CourseType[] | undefined; modelValue: number[] | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [ids: number[] | undefined] }>()

const MAX_SHOWN = 40
const open = ref((props.modelValue?.length ?? 0) > 0)
const state = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const branches = ref<Branch[]>([])
const query = ref('')
let token = 0

const selected = computed(() => props.modelValue ?? [])

async function load(): Promise<void> {
  const mine = ++token
  state.value = 'loading'
  try {
    const wanted: CourseType[] = props.types?.length ? props.types : [...COURSE_TYPES]
    const lists = await Promise.all(wanted.map((type) => referenceApi.branches(type)))
    if (mine !== token) return
    branches.value = lists.flat()
    state.value = 'ready'
  } catch {
    if (mine !== token) return
    state.value = 'error'
  }
}

function onToggle(e: Event): void {
  open.value = (e.target as HTMLDetailsElement).open
  if (open.value && state.value === 'idle') void load()
}

// Choosing other types changes which branches exist.
watch(
  () => props.types?.join(','),
  () => {
    if (open.value) void load()
  },
)
if (open.value) void load()

const shown = computed(() => {
  const all = sortByName(branches.value, lang.value)
  const matches = filterByName(all, query.value, lang.value)
  const chosen = all.filter((b) => selected.value.includes(b.id))
  const rest = matches.filter((b) => !selected.value.includes(b.id)).slice(0, MAX_SHOWN)
  return [...chosen, ...rest]
})

function tick(id: number, on: boolean): void {
  const set = new Set(selected.value)
  if (on) set.add(id)
  else set.delete(id)
  const list = [...set].sort((a, b) => a - b)
  emit('update:modelValue', list.length ? list : undefined)
}
</script>

<template>
  <details class="branch" :open="open" @toggle="onToggle">
    <summary>
      {{ t.search.group.branch }}
      <span v-if="selected.length" class="count">{{ t.search.branchSelected(selected.length) }}</span>
    </summary>
    <div class="body">
      <p v-if="state === 'loading'" class="muted" role="status">{{ t.search.branchLoading }}</p>
      <p v-else-if="state === 'error'" class="muted" role="alert">{{ t.search.branchFailed }}</p>
      <template v-else-if="state === 'ready'">
        <FormField :label="t.search.branchSearch" v-slot="f">
          <input :id="f.id" v-model="query" type="search" autocomplete="off" maxlength="60" />
        </FormField>
        <p v-if="shown.length === 0" class="muted">{{ t.search.branchNone }}</p>
        <ul v-else class="list">
          <li v-for="b in shown" :key="b.id">
            <label class="check pick">
              <input type="checkbox" :checked="selected.includes(b.id)" @change="tick(b.id, ($event.target as HTMLInputElement).checked)" />
              <span>{{ branchName(b, lang) }}</span>
            </label>
          </li>
        </ul>
      </template>
    </div>
  </details>
</template>

<style scoped>
.branch { margin: 0 0 var(--s4); }
summary { cursor: pointer; font-weight: 700; min-height: var(--target); display: flex; align-items: center; gap: var(--s2); }
.count { font-weight: 400; color: var(--muted); }
.body { padding-top: var(--s2); }
.list { list-style: none; margin: 0; padding: 0; max-height: 16rem; overflow: auto; }
.pick { align-items: center; min-height: var(--target); margin-bottom: 0; }
.pick input { margin-top: 0; }
</style>
