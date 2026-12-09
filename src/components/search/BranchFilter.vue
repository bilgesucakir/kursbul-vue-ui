<script setup lang="ts">
/**
 * The branch filter: chips of the branches (doc 14) of the chosen course types, or of all five when none is chosen. The first few
 * (and every chosen one) are shown; "+ N branş" opens the rest with a search box. Chosen branches always stay visible.
 */
import { computed, ref, watch } from 'vue'
import { referenceApi } from '@/api/reference'
import type { Branch, CourseType } from '@/api/types'
import { branchName, filterByName, sortByName } from '@/account/interests'
import { lang, t } from '@/i18n'
import { COURSE_TYPES } from '@/search/filters'

const props = defineProps<{ types: CourseType[] | undefined; modelValue: number[] | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [ids: number[] | undefined] }>()

const FEW = 8
const MAX_SHOWN = 40
const expanded = ref(false)
const state = ref<'loading' | 'ready' | 'error'>('loading')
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

// Choosing other types changes which branches exist.
watch(() => props.types?.join(','), () => void load())
void load()

const all = computed(() => sortByName(branches.value, lang.value))
const shown = computed(() => {
  const chosen = all.value.filter((b) => selected.value.includes(b.id))
  const pool = expanded.value ? filterByName(all.value, query.value, lang.value) : all.value
  const rest = pool.filter((b) => !selected.value.includes(b.id)).slice(0, expanded.value ? MAX_SHOWN : Math.max(0, FEW - chosen.length))
  return [...chosen, ...rest]
})
const hiddenCount = computed(() => Math.max(0, all.value.length - shown.value.length))

function tick(id: number, on: boolean): void {
  const set = new Set(selected.value)
  if (on) set.add(id)
  else set.delete(id)
  const list = [...set].sort((a, b) => a - b)
  emit('update:modelValue', list.length ? list : undefined)
}
</script>

<template>
  <fieldset v-if="state !== 'ready' || all.length > 0" class="branch">
    <legend>{{ t.search.group.branch }}</legend>
    <p v-if="state === 'loading'" class="muted" role="status">{{ t.search.branchLoading }}</p>
    <p v-else-if="state === 'error'" class="muted" role="alert">{{ t.search.branchFailed }}</p>
    <template v-else>
      <input v-if="expanded" v-model="query" type="search" class="find" autocomplete="off" maxlength="60" :aria-label="t.search.branchSearch" :placeholder="t.search.branchSearch" />
      <p v-if="shown.length === 0" class="muted">{{ t.search.branchNone }}</p>
      <div v-else class="chips">
        <label v-for="b in shown" :key="b.id" class="chip">
          <input type="checkbox" :checked="selected.includes(b.id)" @change="tick(b.id, ($event.target as HTMLInputElement).checked)" />
          <span>{{ branchName(b, lang) }}</span>
        </label>
        <button v-if="!expanded && hiddenCount > 0" type="button" class="btn quiet small" @click="expanded = true">{{ t.search.branchMore(hiddenCount) }}</button>
        <button v-else-if="expanded" type="button" class="btn quiet small" @click="((expanded = false), (query = ''))">{{ t.search.branchLess }}</button>
      </div>
    </template>
  </fieldset>
</template>

<style scoped>
.branch { border: 0; padding: 0; margin: 0; min-width: 0; }
.branch legend { padding: 0; font-weight: var(--fw-label); margin-bottom: var(--s2); }
.chip { position: relative; }
.find { width: 100%; margin-bottom: var(--s2); }
</style>
