<script setup lang="ts">
/**
 * Excel'den yükle (`/panel/equipment/import`, docs/tabs/panel-equipment.md, API doc 34 section 4 and doc 29 section 6). Three steps on one page:
 *   1. upload: the columns, the limits, the template and the file. The browser only checks the extension and the 1 MB size; the file is never
 *      read or parsed here, it is sent as it is to `/equipment/import/check` (which saves nothing);
 *   2. preview: the rows one by one and the summary in words; Ekle / Atla per existing row; "Evet, içe aktar" saves, "Hayır, vazgeç" goes back;
 *   3. done: what was saved.
 * If the stock changed between the check and the confirm (409 EQUIPMENT_STOCK_CHANGED) the preview is replaced by the fresh check of the answer
 * and the person confirms again; nothing of the old choices is carried over.
 */
import { vStack } from '@/components/ui/stack'
import { computed, ref } from 'vue'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import type { TemplateFormat } from '@/api/equipment'
import type { EquipmentImportCheck, EquipmentImportResult } from '@/api/types'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import ImportPreview from '@/components/panel/equipment/ImportPreview.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import FilePicker from '@/components/ui/FilePicker.vue'
import FormField from '@/components/ui/FormField.vue'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, lang, t } from '@/i18n'
import { checkFromError, equipmentErrorMessage } from '@/panel/equipmentErrors'
import { fileProblem } from '@/panel/equipmentForm'
import { confirmRequest, importResultText, initialSkips, withSkip } from '@/panel/equipmentImport'
import { useEquipmentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const pid = useProviderId()
const plan = useEquipmentPlan()
const { notice, show, clear, focusTitle } = useNotice()

const step = ref<'upload' | 'preview' | 'done'>('upload')
const check = ref<EquipmentImportCheck | null>(null)
const skipped = ref<ReadonlySet<number>>(new Set())
const result = ref<EquipmentImportResult | null>(null)

const blocked = computed(() => plan.planBlocked.value)

// ---- the template ----

const templateBusy = ref<TemplateFormat | null>(null)
async function downloadTemplate(format: TemplateFormat): Promise<void> {
  const id = pid.value
  if (!id || templateBusy.value) return
  clear()
  templateBusy.value = format
  try {
    const name = await equipmentApi.downloadTemplate(id, format, lang.value)
    show('success', t.equipment.import.templateDone(name))
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    templateBusy.value = null
  }
  await focusTitle()
}

// ---- 1. the file ----

const file = ref<File | null>(null)
const fileError = ref('')
/** Changing the key makes a new, empty file input (a chosen file cannot be cleared from code otherwise). */
const inputKey = ref(0)
const checking = ref(false)

function problemText(f: File): string {
  const p = fileProblem(f)
  return p === 'type' ? t.equipment.import.fileBadType : p === 'size' ? t.equipment.import.fileTooBig : ''
}

function onFile(e: Event): void {
  const f = (e.target as HTMLInputElement).files?.[0] ?? null
  file.value = f
  fileError.value = f ? problemText(f) : ''
}

async function runCheck(): Promise<void> {
  const id = pid.value
  if (!id || checking.value || blocked.value) return
  clear()
  const f = file.value
  if (!f) {
    fileError.value = t.equipment.import.fileRequired
    return
  }
  fileError.value = problemText(f)
  if (fileError.value) return
  checking.value = true
  try {
    const res = await equipmentApi.importCheck(id, f, lang.value)
    check.value = res
    skipped.value = initialSkips(res)
    step.value = 'preview'
  } catch (e) {
    show('error', e instanceof ApiError && e.status === 429 ? t.equipment.import.rateLimited : equipmentErrorMessage(e))
  } finally {
    checking.value = false
  }
  await focusTitle()
}

// ---- 2. the preview ----

const confirming = ref(false)

function toggle(line: number, skip: boolean): void {
  skipped.value = withSkip(skipped.value, line, skip)
}

function backToUpload(): void {
  check.value = null
  skipped.value = new Set()
  file.value = null
  fileError.value = ''
  inputKey.value++
  step.value = 'upload'
}

/** "Hayır, vazgeç": nothing was saved; back to the upload step. */
async function cancel(): Promise<void> {
  clear()
  backToUpload()
  show('info', t.equipment.import.cancelled)
  await focusTitle()
}

async function another(): Promise<void> {
  clear()
  backToUpload()
  await focusTitle()
}

async function confirm(): Promise<void> {
  const id = pid.value
  const current = check.value
  if (!id || !current || confirming.value || blocked.value) return
  clear()
  confirming.value = true
  try {
    result.value = await equipmentApi.importConfirm(id, confirmRequest(current, skipped.value), lang.value)
    check.value = null
    step.value = 'done'
  } catch (e) {
    const fresh = checkFromError(e)
    if (fresh) {
      // The stock changed while the person looked: show the fresh check, keep nothing of the old rows or choices.
      check.value = fresh
      skipped.value = initialSkips(fresh)
      show('warning', t.equipment.import.stockChanged)
    } else if (e instanceof ApiError && e.code === 'EQUIPMENT_STOCK_CHANGED') {
      backToUpload()
      show('warning', t.equipment.import.stockChanged)
    } else {
      show('error', equipmentErrorMessage(e))
    }
  } finally {
    confirming.value = false
  }
  await focusTitle()
}

const doneText = computed(() => (result.value ? importResultText(result.value) : ''))
</script>

<template>
  <header class="head"><h1>{{ t.equipment.import.title }}</h1></header>
  <NoticeBar :notice="notice" />

  <template v-if="step === 'upload'">
    <p class="muted intro">{{ t.equipment.import.intro }}</p>
    <EquipmentPlanNotice v-if="blocked" />

    <section aria-labelledby="imp-columns" class="block" data-test="columns">
      <h2 id="imp-columns">{{ t.equipment.import.columnsTitle }}</h2>
      <div class="table-frame">
      <table v-stack class="rows cols">
        <caption class="visually-hidden">{{ t.equipment.import.columnsLabel }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.equipment.import.colHeads.column }}</th>
            <th scope="col">{{ t.equipment.import.colHeads.required }}</th>
            <th scope="col">{{ t.equipment.import.colHeads.format }}</th>
            <th scope="col">{{ t.equipment.import.colHeads.example }}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" :data-label="t.equipment.import.colHeads.column">{{ t.equipment.import.colName.column }}</th>
            <td :data-label="t.equipment.import.colHeads.required">{{ t.equipment.import.required }}</td>
            <td :data-label="t.equipment.import.colHeads.format">{{ t.equipment.import.colName.format }}</td>
            <td :data-label="t.equipment.import.colHeads.example">{{ t.equipment.import.colName.example }}</td>
          </tr>
          <tr>
            <th scope="row" :data-label="t.equipment.import.colHeads.column">{{ t.equipment.import.colQuantity.column }}</th>
            <td :data-label="t.equipment.import.colHeads.required">{{ t.equipment.import.required }}</td>
            <td :data-label="t.equipment.import.colHeads.format">{{ t.equipment.import.colQuantity.format }}</td>
            <td :data-label="t.equipment.import.colHeads.example">{{ t.equipment.import.colQuantity.example }}</td>
          </tr>
          <tr>
            <th scope="row" :data-label="t.equipment.import.colHeads.column">{{ t.equipment.import.colNote.column }}</th>
            <td :data-label="t.equipment.import.colHeads.required">{{ t.equipment.import.optional }}</td>
            <td :data-label="t.equipment.import.colHeads.format">{{ t.equipment.import.colNote.format }}</td>
            <td :data-label="t.equipment.import.colHeads.example">{{ t.equipment.import.colNote.example }}</td>
          </tr>
        </tbody>
      </table>
      </div>
      <ul class="rules" data-test="rules">
        <li v-for="r in t.equipment.import.rules" :key="r">{{ r }}</li>
      </ul>
    </section>

    <section aria-labelledby="imp-template" class="block">
      <h2 id="imp-template">{{ t.equipment.import.templateTitle }}</h2>
      <div class="btn-row">
        <button type="button" class="btn excel" :disabled="templateBusy !== null" data-test="template-xlsx" @click="downloadTemplate('xlsx')">
          <AppIcon name="download" />{{ templateBusy === 'xlsx' ? t.equipment.import.templateBusy : t.equipment.import.templateXlsx }}
        </button>
        <button type="button" class="btn excel" :disabled="templateBusy !== null" data-test="template-csv" @click="downloadTemplate('csv')">
          <AppIcon name="download" />{{ templateBusy === 'csv' ? t.equipment.import.templateBusy : t.equipment.import.templateCsv }}
        </button>
      </div>
      <p class="muted manual">
        {{ t.equipment.import.manualPrefix }}
        <RouterLink to="/panel/equipment/new" data-test="manual">{{ t.equipment.import.manual }}</RouterLink>
      </p>
    </section>

    <section v-if="!blocked" aria-labelledby="imp-file" class="block">
      <h2 id="imp-file">{{ t.equipment.import.fileTitle }}</h2>
      <form class="form surface" novalidate @submit.prevent="runCheck">
        <FormField :label="t.equipment.import.fileLabel" :hint="t.equipment.import.fileHint" :error="fileError" v-slot="f">
          <FilePicker
            :id="f.id"
            :key="inputKey"
            accept=".xlsx,.csv"
            :file-name="file?.name"
            :aria-describedby="f.describedby"
            :aria-invalid="f.invalid"
            data-test="file"
            @change="onFile"
          />
        </FormField>
        <button type="submit" class="btn excel" :disabled="checking" data-test="check"><AppIcon name="upload" />{{ checking ? t.equipment.import.checking : t.equipment.import.check }}</button>
      </form>
    </section>
  </template>

  <ImportPreview
    v-else-if="step === 'preview' && check"
    :check="check"
    :skipped="skipped"
    :busy="confirming"
    @toggle="toggle"
    @confirm="confirm"
    @cancel="cancel"
    @another="another"
  />

  <section v-else-if="step === 'done'" aria-labelledby="imp-done" data-test="done">
    <h2 id="imp-done">{{ t.equipment.import.doneTitle }}</h2>
    <p class="alert ok" role="status" data-test="done-text">{{ doneText }}</p>
    <div class="btn-row">
      <RouterLink to="/panel/equipment" class="btn" data-test="to-list">{{ t.equipment.import.goToList }}</RouterLink>
      <button type="button" class="btn secondary" @click="another"><AppIcon name="upload" />{{ t.equipment.import.another }}</button>
    </div>
  </section>
</template>

<style scoped>
.head { margin-bottom: var(--s3); }
.head h1 { margin: 0; }
.intro { margin: 0 0 var(--s4); max-width: var(--w-text); }
.block { margin-bottom: var(--s4); }
.block h2 { display: flex; align-items: center; gap: var(--s2); font-size: var(--fs-item); }
.block h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--d3-type-education); }
.form { max-width: var(--w-form); }
.table-frame { margin-bottom: var(--s3); }
.cols tbody th { text-align: start; font-size: inherit; color: inherit; font-weight: var(--fw-label); padding: var(--s3); white-space: nowrap; }
.cols td { vertical-align: top; }
.rules { margin: var(--s3) 0 0; padding-inline-start: var(--s5); max-width: var(--w-text); }
.rules li { margin-bottom: var(--s1); }
.manual { margin: var(--s3) 0 0; }
@media (max-width: 599px) {
  .cols thead { display: none; }
  .cols, .cols tbody, .cols tr, .cols th, .cols td { display: block; }
  .cols tr { padding: var(--s2) 0; }
  .cols th, .cols td, .cols tbody th { padding: var(--s1) var(--s3); white-space: normal; }
  .cols [data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: var(--fs-small); font-weight: var(--fw-regular); }
}
</style>
