<script setup lang="ts">
/**
 * Pattern "Filter bar" (DESIGN.md 5), the "Daha fazla filtre" part: a toggle that shows the secondary filters (each a FilterGroup / FilterSelect)
 * under the main search line. It starts open when one of them is already set, so a set filter is never hidden.
 * Used by: the admin lists, Aidat, Devam ve ders (kurs and öğrenci).
 */
import { ref } from 'vue'
import { t } from '@/i18n'

const props = defineProps<{ id: string; active?: boolean }>()
const open = ref(!!props.active)
</script>

<template>
  <button type="button" class="btn secondary more-toggle" :aria-expanded="open" :aria-controls="id" data-test="more-toggle" @click="open = !open">{{ t.filterUi.more }}</button>
  <div v-show="open" :id="id" class="more-filters" role="group" :aria-label="t.filterUi.groups"><slot /></div>
</template>

<style scoped>
.more-filters { flex: 1 0 100%; }
</style>
