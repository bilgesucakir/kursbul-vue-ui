<script setup lang="ts">
/**
 * Pattern "List search" (DESIGN.md): the search box of a list, one full-width row of its own with a magnifier button. It searches while the person
 * types (after a short pause) and at once with Enter or the button, so no list needs a "Göster" button (owner, 2026-12-27).
 * `value` is what the address holds; the slot sits after the button (the phone's filter funnel). Used by: Kurslar, Öğrenciler, Aidat.
 */
import { onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from '@/components/ui/AppIcon.vue'

const PAUSE_MS = 350

const props = defineProps<{ id: string; value: string; label: string; placeholder: string; button: string }>()
const emit = defineEmits<{ search: [value: string] }>()

const draft = ref(props.value)
let timer: ReturnType<typeof setTimeout> | undefined
// Only when the address says something else than the box: a space typed at the end must not be taken away
watch(
  () => props.value,
  (v) => {
    if (v !== draft.value.trim()) draft.value = v
  },
)
function run(): void {
  clearTimeout(timer)
  const next = draft.value.trim()
  if (next !== props.value) emit('search', next)
}
function onInput(): void {
  clearTimeout(timer)
  timer = setTimeout(run, PAUSE_MS)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <form class="list-search" role="search" novalidate @submit.prevent="run">
    <label class="visually-hidden" :for="id">{{ label }}</label>
    <input :id="id" v-model="draft" type="search" maxlength="100" autocomplete="off" :placeholder="placeholder" data-test="q" @input="onInput" />
    <button type="submit" class="btn icon-only" :aria-label="button" :title="button" data-test="search"><AppIcon name="search" /></button>
    <slot />
  </form>
</template>

<style scoped>
.list-search { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.list-search input { flex: 1 1 auto; width: 100%; min-width: 0; max-width: none; }
.icon-only { flex: none; width: var(--field-h); padding: 0; justify-content: center; }
</style>
