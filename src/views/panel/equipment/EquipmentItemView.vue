<script setup lang="ts">
/**
 * One item (`/panel/equipment/:itemId`, docs/tabs/panel-equipment.md, API doc 34): the three numbers, Ver, Adet artır and Sayımı düzelt,
 * the name and note (edited with the version: 409 STALE_VERSION loads the latest), Öğrencilerde (the open loans with Geri al), Geçmiş
 * (every stock change and loan in words, newest first, paged) and Sil (only an item that was never given to a student). Everything is
 * readable on every plan; the buttons that write need the plan feature EQUIPMENT.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { vStack } from '@/components/ui/stack'
import BackLink from '@/components/ui/BackLink.vue'
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentHistoryEntry, EquipmentItem, EquipmentLoan } from '@/api/types'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { fieldForItemErrorCode, studentFullName, totalPagesOf, validateNameNote } from '@/panel/equipmentForm'
import { equipmentErrorMessage } from '@/panel/equipmentErrors'
import { equipmentFlashText, setEquipmentFlash, takeEquipmentFlash } from '@/panel/equipmentFlash'
import { describeHistory } from '@/panel/equipmentHistory'
import { canManageStudents } from '@/panel/permissions'
import { useEquipmentItem } from '@/panel/useEquipmentItem'
import { useEquipmentPlan } from '@/panel/studentPlan'

const OPEN_SIZE = 100
const HISTORY_SIZE = 20

const route = useRoute()
const router = useRouter()
const { pid, itemId, item, status, loadError, load } = useEquipmentItem()
const plan = useEquipmentPlan()
const page = usePage()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()
const flash = takeEquipmentFlash()
if (flash) show('success', equipmentFlashText(flash))

const canWrite = computed(() => plan.canWrite.value)
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))
const me = computed(() => route.path)
const itemPath = computed(() => `/panel/equipment/${encodeURIComponent(itemId.value)}`)

// ---- name and note ----

const form = reactive({ name: '', note: '' })
const baseline = ref('')
const errors = ref<{ name?: string; note?: string }>({})
const attempted = ref(false)
const busy = ref<null | 'save' | 'delete'>(null)
const dirty = computed(() => JSON.stringify(form) !== baseline.value)

function fill(i: EquipmentItem): void {
  form.name = i.name
  form.note = i.note ?? ''
  baseline.value = JSON.stringify(form)
  errors.value = {}
  attempted.value = false
}
watch(item, (i) => {
  if (i && !dirty.value) fill(i)
})
watch(
  () => item.value?.id,
  () => {
    if (item.value) fill(item.value)
  },
)
watch(form, () => {
  if (attempted.value) errors.value = validateNameNote(form)
})

async function save(): Promise<void> {
  const id = pid.value
  const current = item.value
  if (!id || !current || busy.value || !canWrite.value) return
  clear()
  attempted.value = true
  errors.value = validateNameNote(form)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = 'save'
  try {
    const note = form.note.trim()
    const saved = await equipmentApi.update(id, current.id, { version: current.version, name: form.name.trim(), note: note || null })
    item.value = saved
    fill(saved)
    show('success', t.equipment.item.saved)
    await focusTitle()
  } catch (e) {
    const code = e instanceof ApiError ? e.code : ''
    const field = fieldForItemErrorCode(code)
    if (code === 'STALE_VERSION') {
      await load(true)
      if (item.value) fill(item.value)
      show('error', t.equipment.item.stale)
      await focusTitle()
    } else if (field) {
      errors.value = { [field]: equipmentErrorMessage(e) }
      show('error', t.validation.fixFields)
      await focusFirstError(document.getElementById('main'))
    } else {
      show('error', equipmentErrorMessage(e))
      await focusTitle()
    }
  } finally {
    busy.value = null
  }
}

function discard(): void {
  if (item.value) fill(item.value)
}

// ---- Öğrencilerde: the open loans ----

const loans = ref<EquipmentLoan[]>([])
const loansTotal = ref(0)
const loansState = ref<'loading' | 'ready' | 'error'>('loading')
const loansError = ref<string | null>(null)

async function loadLoans(): Promise<void> {
  const id = pid.value
  if (!id || !itemId.value) return
  loansState.value = 'loading'
  try {
    const res = await equipmentApi.loans(id, itemId.value, { status: 'OPEN', size: OPEN_SIZE })
    loans.value = res.items
    loansTotal.value = res.totalElements
    loansState.value = 'ready'
    // "Geri al" in the list opens the page at this section
    if (route.hash === '#open') {
      await nextTick()
      const h = document.getElementById('item-open')
      h?.scrollIntoView?.({ block: 'start' })
      h?.focus?.()
    }
  } catch (e) {
    loansError.value = errorMessage(e)
    loansState.value = 'error'
  }
}

// ---- Geçmiş ----

const history = ref<EquipmentHistoryEntry[]>([])
const historyPages = ref(0)
const historyState = ref<'loading' | 'ready' | 'error'>('loading')
const historyError = ref<string | null>(null)
let historyToken = 0

async function loadHistory(): Promise<void> {
  const id = pid.value
  if (!id || !itemId.value) return
  const mine = ++historyToken
  historyState.value = 'loading'
  try {
    const res = await equipmentApi.history(id, itemId.value, { page: page.value - 1, size: HISTORY_SIZE })
    if (mine !== historyToken) return
    history.value = res.items
    historyPages.value = totalPagesOf(res)
    historyState.value = 'ready'
  } catch (e) {
    if (mine !== historyToken) return
    historyError.value = errorMessage(e)
    historyState.value = 'error'
  }
}
const lines = computed(() => history.value.map((e) => ({ id: `${e.type}-${e.id}`, ...describeHistory(e) })))

onMounted(() => {
  void loadLoans()
  void loadHistory()
})
watch([pid, itemId], () => {
  void loadLoans()
  void loadHistory()
})
watch(page, () => void loadHistory())

const student = (l: EquipmentLoan) => studentFullName(l.firstName, l.lastName) || t.equipment.unnamedStudent
const returnTo = (l: EquipmentLoan) => ({ path: `${itemPath.value}/loans/${encodeURIComponent(l.id)}/return`, query: { from: me.value } })
const actionTo = (suffix: string) => ({ path: `${itemPath.value}/${suffix}`, query: { from: me.value } })

// ---- Sil ----

const deleteOpen = ref(false)
/** Set when the API said 409 EQUIPMENT_HAS_LOANS: the button goes away and the reason stays. */
const hasLoans = ref(false)
/** An item that was ever given to a student can never be deleted (API doc 34): pieces out now, a LOAN in the loaded history, or the 409. */
const everGiven = computed(() => hasLoans.value || (item.value?.outQuantity ?? 0) > 0 || history.value.some((e) => e.type === 'LOAN'))
const canDelete = computed(() => canWrite.value && !everGiven.value)

async function confirmDelete(): Promise<void> {
  const id = pid.value
  const current = item.value
  if (!id || !current) return
  busy.value = 'delete'
  clear()
  try {
    await equipmentApi.remove(id, current.id)
    setEquipmentFlash({ kind: 'deleted', name: current.name })
    deleteOpen.value = false
    await router.push('/panel/equipment')
    return
  } catch (e) {
    if (e instanceof ApiError && e.code === 'EQUIPMENT_HAS_LOANS') hasLoans.value = true
    show('error', equipmentErrorMessage(e))
  } finally {
    busy.value = null
    deleteOpen.value = false
  }
  await focusTitle()
}
</script>

<template>
  <SkeletonRows v-if="status === 'loading'" :rows="4" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load()" />
  <EmptyState v-else-if="status === 'missing'" :level="1" :title="t.equipment.notFoundTitle" :text="t.equipment.notFoundText">
    <RouterLink to="/panel/equipment" class="btn">{{ t.equipment.backToList }}</RouterLink>
  </EmptyState>

  <template v-else-if="item">
    <header class="head">
      <BackLink to="/panel/equipment" :label="t.equipment.backToList" />
      <h1>{{ item.name }}</h1>
    </header>

    <NoticeBar :notice="notice" />
    <EquipmentPlanNotice v-if="showPlanNotice" />

    <dl class="numbers surface" data-test="numbers">
      <div><dt>{{ t.equipment.numbers.total }}</dt><dd data-test="total">{{ item.totalQuantity }}</dd></div>
      <div><dt>{{ t.equipment.numbers.out }}</dt><dd data-test="out">{{ item.outQuantity }}</dd></div>
      <div><dt>{{ t.equipment.numbers.available }}</dt><dd data-test="available">{{ item.availableQuantity }}</dd></div>
    </dl>

    <div v-if="canWrite" class="btn-row actions">
      <RouterLink v-if="item.availableQuantity > 0" :to="actionTo('give')" class="btn" data-test="give"><AppIcon name="apply" />{{ t.equipment.list.give }}</RouterLink>
      <span v-else class="muted none" data-test="none-in-storage">{{ t.equipment.list.noneInStorage }}</span>
      <RouterLink :to="actionTo('increase')" class="btn secondary" data-test="increase"><AppIcon name="plus" />{{ t.equipment.list.increase }}</RouterLink>
      <RouterLink :to="actionTo('adjust')" class="btn secondary" data-test="adjust">{{ t.equipment.adjust.title }}</RouterLink>
    </div>

    <section aria-labelledby="item-edit" class="block">
      <h2 id="item-edit">{{ t.equipment.item.editTitle }}</h2>
      <form class="form surface" novalidate @submit.prevent="save">
        <FormField :label="t.equipment.form.name" :error="errors.name" v-slot="f">
          <input :id="f.id" v-model="form.name" type="text" maxlength="200" autocomplete="off" :disabled="!canWrite" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="name" />
        </FormField>
        <FormField :label="t.equipment.form.note" optional :error="errors.note" v-slot="f">
          <textarea :id="f.id" v-model="form.note" rows="2" :disabled="!canWrite" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="note" />
        </FormField>
        <div v-if="canWrite" class="btn-row">
          <button type="submit" class="btn secondary" :disabled="busy !== null || !dirty" data-test="save"><AppIcon name="check" />{{ busy === 'save' ? t.equipment.working : t.equipment.save }}</button>
          <button v-if="dirty" type="button" class="btn quiet" :disabled="busy !== null" @click="discard">{{ t.equipment.cancel }}</button>
        </div>
      </form>
    </section>

    <section aria-labelledby="item-open" class="block" data-test="open-loans">
      <h2 id="item-open" tabindex="-1">{{ t.equipment.item.openTitle }}</h2>
      <SkeletonRows v-if="loansState === 'loading'" :rows="2" />
      <ErrorState v-else-if="loansState === 'error'" :message="loansError" @retry="loadLoans" />
      <p v-else-if="loans.length === 0" class="muted" data-test="open-none">{{ t.equipment.item.openNone }}</p>
      <template v-else>
        <div class="table-frame">
        <table v-stack class="rows">
          <caption class="visually-hidden">{{ t.equipment.item.openLabel }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.equipment.item.openCols.student }}</th>
              <th scope="col" class="num">{{ t.equipment.item.openCols.quantity }}</th>
              <th scope="col">{{ t.equipment.item.openCols.givenOn }}</th>
              <th scope="col">{{ t.equipment.item.openCols.expected }}</th>
              <th v-if="canWrite" scope="col">{{ t.equipment.item.openCols.action }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in loans" :key="l.id" :data-test="`loan-${l.id}`">
              <td class="name"><RouterLink :to="`/panel/students/${encodeURIComponent(l.studentId)}`" class="link">{{ student(l) }}</RouterLink></td>
              <td class="num" :data-label="t.equipment.item.openCols.quantity">{{ l.outstandingQuantity }}</td>
              <td :data-label="t.equipment.item.openCols.givenOn">{{ formatDay(l.givenOn) }}</td>
              <td :data-label="t.equipment.item.openCols.expected">
                <template v-if="l.expectedBackOn">{{ formatDay(l.expectedBackOn) }}</template>
                <span v-else class="muted">{{ t.equipment.item.noExpected }}</span>
                <StatusText v-if="l.overdue" kind="overdue" class="overdue" />
              </td>
              <td v-if="canWrite">
                <RouterLink :to="returnTo(l)" class="btn secondary" :aria-label="t.equipment.student.takeBackFor(student(l))" data-test="take-back"><AppIcon name="leave" />{{ t.equipment.list.takeBack }}</RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
        </div>
        <p v-if="loansTotal > loans.length" class="muted">{{ t.equipment.item.openMore }}</p>
      </template>
    </section>

    <section aria-labelledby="item-history" class="block" data-test="history">
      <h2 id="item-history">{{ t.equipment.item.historyTitle }}</h2>
      <SkeletonRows v-if="historyState === 'loading'" :rows="3" />
      <ErrorState v-else-if="historyState === 'error'" :message="historyError" @retry="loadHistory" />
      <p v-else-if="lines.length === 0" class="muted" data-test="history-none">{{ t.equipment.item.historyNone }}</p>
      <template v-else>
        <div class="table-frame">
        <table v-stack class="rows">
          <caption class="visually-hidden">{{ t.equipment.item.historyLabel }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.equipment.item.historyCols.date }}</th>
              <th scope="col">{{ t.equipment.item.historyCols.what }}</th>
              <th scope="col">{{ t.equipment.item.historyCols.by }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in lines" :key="l.id" data-test="history-row">
              <td :data-label="t.equipment.item.historyCols.date">{{ l.date }}</td>
              <td :data-label="t.equipment.item.historyCols.what" class="what">{{ l.text }}</td>
              <td :data-label="t.equipment.item.historyCols.by">{{ l.by }}</td>
            </tr>
          </tbody>
        </table>
        </div>
        <PagerNav :total-pages="historyPages" />
      </template>
    </section>

    <section v-if="canWrite" aria-labelledby="item-remove" class="block">
      <h2 id="item-remove">{{ t.equipment.item.removeTitle }}</h2>
      <p v-if="everGiven" class="hint" data-test="has-loans">{{ t.equipment.item.removeHasLoans }}</p>
      <button v-if="canDelete" type="button" class="btn danger" :disabled="busy !== null" data-test="delete" @click="deleteOpen = true"><AppIcon name="x-circle" />{{ t.equipment.item.remove }}</button>
    </section>

    <ConfirmDialog
      :open="deleteOpen"
      :title="t.equipment.item.dialogTitle(item.name)"
      :text="t.equipment.item.dialogText"
      :busy="busy === 'delete'"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--s3); }
.head h1 { margin: 0; overflow-wrap: anywhere; }
/* The three numbers on one white card, each with a small dot: stock blue, out orange, in storage green */
.numbers { display: flex; flex-wrap: wrap; gap: var(--s3) var(--s7); margin: 0 0 var(--s4); padding: var(--s4); border-radius: var(--d3-radius-card); }
.numbers div { display: grid; gap: var(--s1); }
.numbers dt { display: flex; align-items: center; gap: var(--s2); color: var(--muted); font-size: var(--fs-small); }
.numbers dt::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); }
.numbers div:nth-child(1) { --accent: var(--d3-type-education); }
.numbers div:nth-child(2) { --accent: var(--d3-type-crafts); }
.numbers div:nth-child(3) { --accent: var(--d3-type-sports); }
.numbers dd { margin: 0; font-size: var(--fs-title); font-weight: var(--fw-strong); font-variant-numeric: tabular-nums; }
.actions { margin-bottom: var(--s4); }
.none { display: inline-flex; align-items: center; min-height: var(--target); }
.block { margin-bottom: var(--s4); }
.block h2 { display: flex; align-items: center; gap: var(--s2); font-size: var(--fs-item); }
.block h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--d3-type-education); }
.block h2:focus { outline: none; }
.form { max-width: var(--w-form); }
.hint { margin: 0 0 var(--s3); color: var(--muted); }
.block[aria-labelledby='item-remove'] h2::before { background: var(--d3-type-art); } /* Sil: coral */
.table-frame { margin-bottom: var(--s3); }
.rows td { vertical-align: top; }
.rows th.num { text-align: end; }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.name, .what { min-width: 0; overflow-wrap: anywhere; }
.rows td:not(.what):not(.name) { white-space: nowrap; }
.link { font-weight: var(--fw-label); }
.overdue { display: inline-flex; margin-inline-start: var(--s2); }
@media (max-width: 599px) {
  .rows thead { display: none; }
  .rows, .rows tbody, .rows tr, .rows td { display: block; }
  .rows tr { padding: var(--s3) 0; }
  .rows td, .rows td:not(.what):not(.name) { padding: var(--s1) var(--s3); white-space: normal; }
  .rows td.num { text-align: start; }
  .rows td[data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: var(--fs-small); }
}
</style>
