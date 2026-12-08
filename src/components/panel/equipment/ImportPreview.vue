<script setup lang="ts">
/**
 * The preview after the check of an upload (API doc 34 section 4, doc 29 section 6): the rows one by one (Yeni, Var: 30 → 50 with an
 * Ekle / Atla choice, or the API's own message for an error), merged rows named, and under them the summary in plain words, which
 * follows the choices, with "Bu değişiklikleri onaylıyor musunuz?" and [Evet, içe aktar] [Hayır, vazgeç]. Nothing is saved here: the
 * parent confirms or cancels. The numbers and words come from src/panel/equipmentImport.ts.
 */
import { computed } from 'vue'
import type { EquipmentImportCheck } from '@/api/types'
import { t } from '@/i18n'
import { mergedNote, planImport, rowStatusText, summarySections } from '@/panel/equipmentImport'
import ChoiceGroup from './ChoiceGroup.vue'

const props = defineProps<{
  check: EquipmentImportCheck
  /** The lines the person switched to Atla. */
  skipped: ReadonlySet<number>
  busy: boolean
}>()
const emit = defineEmits<{ toggle: [line: number, skip: boolean]; confirm: []; cancel: []; another: [] }>()

const plan = computed(() => planImport(props.check, props.skipped))
const sections = computed(() => summarySections(plan.value))
const choices = computed(() => [
  { value: 'add', label: t.equipment.import.add },
  { value: 'skip', label: t.equipment.import.skip },
])
const rowName = (name: string | null, line: number) => name ?? `#${line}`
</script>

<template>
  <section aria-labelledby="imp-preview" data-test="preview">
    <h2 id="imp-preview">{{ t.equipment.import.previewTitle }}</h2>
    <p class="muted">{{ t.equipment.import.previewIntro }}</p>

    <table class="rows" data-test="preview-rows">
      <caption class="visually-hidden">{{ t.equipment.import.previewLabel }}</caption>
      <thead>
        <tr>
          <th scope="col" class="num">{{ t.equipment.import.cols.line }}</th>
          <th scope="col">{{ t.equipment.import.cols.name }}</th>
          <th scope="col" class="num">{{ t.equipment.import.cols.quantity }}</th>
          <th scope="col">{{ t.equipment.import.cols.status }}</th>
          <th scope="col">{{ t.equipment.import.cols.action }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in check.rows" :key="r.line" :class="{ error: r.status === 'ERROR', skipped: skipped.has(r.line) }" :data-test="`row-${r.line}`">
          <td class="num" :data-label="t.equipment.import.cols.line">{{ r.line }}</td>
          <td class="name" :data-label="t.equipment.import.cols.name">{{ r.name ?? '' }}</td>
          <td class="num" :data-label="t.equipment.import.cols.quantity">{{ r.quantity ?? '' }}</td>
          <td class="status" :data-label="t.equipment.import.cols.status">
            <span v-if="r.status === 'ERROR'" class="error-text" data-test="row-error">{{ rowStatusText(r, skipped) }}</span>
            <span v-else data-test="row-status">{{ rowStatusText(r, skipped) }}</span>
            <span v-if="mergedNote(r)" class="merged" data-test="row-merged">{{ mergedNote(r) }}</span>
          </td>
          <td class="action" :data-label="t.equipment.import.cols.action">
            <ChoiceGroup
              v-if="r.status === 'EXISTS'"
              :model-value="skipped.has(r.line) ? 'skip' : 'add'"
              :legend="t.equipment.import.rowFor(rowName(r.name, r.line))"
              :options="choices"
              hide-legend
              inline
              @update:model-value="(v: string) => emit('toggle', r.line, v === 'skip')"
            />
          </td>
        </tr>
      </tbody>
    </table>

    <section aria-labelledby="imp-summary" class="summary" data-test="summary">
      <h2 id="imp-summary">{{ t.equipment.import.summaryTitle }}</h2>
      <p class="found" data-test="found">{{ t.equipment.import.found(plan.fileRows) }}</p>
      <div v-for="s in sections" :key="s.kind" class="section" :data-test="`section-${s.kind}`">
        <p class="heading">{{ s.heading }}</p>
        <p v-if="s.inline" class="inline">{{ s.items.join(', ') }}</p>
        <ul v-else class="items">
          <li v-for="(item, i) in s.items" :key="i">{{ item }}</li>
        </ul>
      </div>

      <template v-if="plan.canConfirm">
        <p class="question" data-test="question">{{ t.equipment.import.question }}</p>
        <div class="btn-row">
          <button type="button" class="btn" :disabled="busy" data-test="confirm" @click="emit('confirm')">{{ busy ? t.equipment.import.importing : t.equipment.import.yes }}</button>
          <button type="button" class="btn secondary" :disabled="busy" data-test="cancel" @click="emit('cancel')">{{ t.equipment.import.no }}</button>
        </div>
      </template>
      <template v-else>
        <p class="question" data-test="nothing">{{ t.equipment.import.nothing }} {{ t.equipment.import.fixFile }}</p>
        <div class="btn-row">
          <button type="button" class="btn" data-test="another" @click="emit('another')">{{ t.equipment.import.another }}</button>
        </div>
      </template>
      <p class="muted manual">
        {{ t.equipment.import.manualPrefix }}
        <RouterLink to="/panel/equipment/new" data-test="manual">{{ t.equipment.import.manual }}</RouterLink>
      </p>
    </section>
  </section>
</template>

<style scoped>
.rows { width: 100%; border-collapse: collapse; margin-bottom: var(--s5); }
.rows th { text-align: start; font-size: var(--fs-small); font-weight: 400; color: var(--muted); background: var(--sunk); padding: var(--s2) var(--s3); }
.rows td { padding: var(--s2) var(--s3); border-bottom: 1px solid var(--line); vertical-align: top; }
.rows tr.skipped .name, .rows tr.skipped .num { color: var(--muted); }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.name { min-width: 0; overflow-wrap: anywhere; }
.status { overflow-wrap: anywhere; }
.merged { display: block; margin-top: var(--s1); color: var(--muted); font-size: var(--fs-small); }
.error-text { color: var(--error); font-weight: 600; }
.action :deep(.choice) { margin: 0; }
.summary { max-width: var(--w-text); }
.found { font-weight: 700; }
.section { margin-bottom: var(--s3); }
.heading { margin: 0 0 var(--s1); font-weight: 600; }
.inline { margin: 0; }
.items { margin: 0; padding-inline-start: var(--s5); }
.question { margin: var(--s4) 0 var(--s3); font-weight: 700; }
.manual { margin-top: var(--s5); }
@media (max-width: 699px) {
  .rows thead { display: none; }
  .rows, .rows tbody, .rows tr, .rows td { display: block; }
  .rows tr { border-bottom: 1px solid var(--line); padding: var(--s2) 0; }
  .rows td { border: 0; padding: var(--s1) 0; }
  .rows td.num { text-align: start; }
  .rows td[data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: var(--fs-small); }
}
</style>
