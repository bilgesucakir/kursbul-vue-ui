<script setup lang="ts">
/**
 * Geri al (`/panel/equipment/:itemId/loans/:loanId/return`, API doc 34): takes back some or all of what a student still holds. The quantity
 * (1 to what is outstanding, default all) and the condition (Sağlam, Hasarlı or Kayıp, no default) are asked; Kayıp lowers the total,
 * Hasarlı does not. There is no "get one loan" route, so the loan is found in the loans of the item. After saving, back to the page named in
 * `from` (the item or the student page, only an address inside the panel counts).
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentLoan } from '@/api/types'
import ChoiceGroup from '@/components/panel/equipment/ChoiceGroup.vue'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { turkishNow } from '@/panel/attendanceTime'
import { CONDITIONS, safeFromPath, studentFullName, toReturnRequest, validateReturn } from '@/panel/equipmentForm'
import type { ReturnErrors, ReturnForm } from '@/panel/equipmentForm'
import { equipmentErrorMessage } from '@/panel/equipmentErrors'
import { setEquipmentFlash } from '@/panel/equipmentFlash'
import { useEquipmentItem } from '@/panel/useEquipmentItem'
import { useEquipmentPlan } from '@/panel/studentPlan'

const route = useRoute()
const router = useRouter()
const { pid, itemId, item, status, loadError, load } = useEquipmentItem()
const plan = useEquipmentPlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const loanId = computed(() => (typeof route.params.loanId === 'string' ? route.params.loanId : ''))
const today = turkishNow().date

const loan = ref<EquipmentLoan | null>(null)
const loanState = ref<'loading' | 'ready' | 'error' | 'missing'>('loading')
const loanError = ref<string | null>(null)

/** The loans of the item are read page by page (at most 100 a page) until this one is found. */
async function findLoan(id: string): Promise<EquipmentLoan | null> {
  for (let p = 0; p < 50; p++) {
    const res = await equipmentApi.loans(id, itemId.value, { status: 'ALL', page: p, size: 100 })
    const hit = res.items.find((l) => l.id === loanId.value)
    if (hit) return hit
    if (res.items.length === 0 || (p + 1) * Math.max(res.size, 1) >= res.totalElements) return null
  }
  return null
}

const form = reactive<ReturnForm>({ quantity: '', condition: '', returnedOn: today })
const errors = ref<ReturnErrors>({})
const attempted = ref(false)
const busy = ref(false)

async function loadLoan(): Promise<void> {
  const id = pid.value
  if (!id || !itemId.value || !loanId.value) return
  loanState.value = 'loading'
  try {
    const found = await findLoan(id)
    loan.value = found
    if (!found) {
      loanState.value = 'missing'
      return
    }
    // the quantity starts as everything that is still out
    form.quantity = found.outstandingQuantity > 0 ? String(found.outstandingQuantity) : ''
    loanState.value = 'ready'
  } catch (e) {
    loanError.value = errorMessage(e)
    loanState.value = 'error'
  }
}
onMounted(() => void loadLoan())
watch([pid, itemId, loanId], () => void loadLoan())
watch(form, () => {
  if (attempted.value && loan.value) errors.value = validateReturn(form, loan.value.outstandingQuantity, today)
})

const back = computed(() => safeFromPath(route.query.from, `/panel/equipment/${encodeURIComponent(itemId.value)}`))
const studentName = computed(() => (loan.value ? studentFullName(loan.value.firstName, loan.value.lastName) || t.equipment.unnamedStudent : ''))
const returnable = computed(() => !!loan.value && loan.value.returnable && loan.value.outstandingQuantity > 0)
const conditions = computed(() =>
  CONDITIONS.map((c) => ({
    value: c,
    label: t.equipment.conditions[c] ?? c,
  })),
)
const conditionHint = computed(() =>
  form.condition === 'SAGLAM' ? t.equipment.ret.saglamHint : form.condition === 'HASARLI' ? t.equipment.ret.hasarliHint : form.condition === 'KAYIP' ? t.equipment.ret.kayipHint : '',
)

async function save(): Promise<void> {
  const id = pid.value
  const current = loan.value
  if (!id || !current || busy.value || plan.planBlocked.value) return
  clear()
  attempted.value = true
  errors.value = validateReturn(form, current.outstandingQuantity, today)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = true
  try {
    const req = toReturnRequest(form)
    const res = await equipmentApi.returnLoan(id, current.itemId, current.id, req)
    setEquipmentFlash({ kind: 'returned', name: res.item.name, quantity: req.quantity })
    await router.push(back.value)
    return
  } catch (e) {
    const code = e instanceof ApiError ? e.code : ''
    // somebody else may have taken it back meanwhile: show how it stands now
    if (code === 'EQUIPMENT_RETURN_TOO_MANY' || code === 'EQUIPMENT_LOAN_ALREADY_RETURNED') await loadLoan()
    show('error', equipmentErrorMessage(e))
    await focusTitle()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <SkeletonRows v-if="status === 'loading' || loanState === 'loading'" :rows="3" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load()" />
  <ErrorState v-else-if="loanState === 'error'" :message="loanError" @retry="loadLoan" />
  <EmptyState v-else-if="status === 'missing'" :level="1" :title="t.equipment.notFoundTitle" :text="t.equipment.notFoundText">
    <RouterLink to="/panel/equipment" class="btn">{{ t.equipment.backToList }}</RouterLink>
  </EmptyState>
  <EmptyState v-else-if="loanState === 'missing' || !loan" :level="1" :title="t.equipment.ret.title" :text="t.equipment.ret.loanNotFound">
    <RouterLink :to="back" class="btn">{{ t.equipment.backToItem }}</RouterLink>
  </EmptyState>
  <template v-else-if="item">
    <header class="head"><h1>{{ t.equipment.ret.title }}</h1></header>
    <NoticeBar :notice="notice" />
    <EquipmentPlanNotice v-if="plan.planBlocked.value" />

    <dl class="facts" data-test="facts">
      <dt>{{ t.equipment.ret.student }}</dt>
      <dd><RouterLink :to="`/panel/students/${encodeURIComponent(loan.studentId)}`">{{ studentName }}</RouterLink></dd>
      <dt>{{ t.equipment.ret.item }}</dt>
      <dd><RouterLink :to="`/panel/equipment/${encodeURIComponent(item.id)}`">{{ item.name }}</RouterLink></dd>
      <dt>{{ t.equipment.ret.outstanding }}</dt>
      <dd data-test="outstanding">{{ t.equipment.quantityUnit(loan.outstandingQuantity) }}</dd>
      <dt>{{ t.equipment.ret.given }}</dt>
      <dd>{{ formatDay(loan.givenOn) }}</dd>
      <template v-if="loan.expectedBackOn">
        <dt>{{ t.equipment.ret.expected }}</dt>
        <dd>{{ formatDay(loan.expectedBackOn) }}</dd>
      </template>
    </dl>

    <template v-if="!plan.planBlocked.value">
      <div v-if="!loan.returnable" class="alert info" role="note" data-test="give-away">
        <strong>{{ t.equipment.ret.giveAwayTitle }}</strong> {{ t.equipment.ret.giveAwayText }}
      </div>
      <div v-else-if="loan.outstandingQuantity === 0" class="alert info" role="note" data-test="closed">
        <strong>{{ t.equipment.ret.closedTitle }}</strong> {{ t.equipment.ret.closedText }}
      </div>
      <form v-if="returnable" class="form surface" novalidate @submit.prevent="save">
        <FormField :label="t.equipment.ret.quantity" :error="errors.quantity" width="num" v-slot="f">
          <input :id="f.id" v-model="form.quantity" type="text" inputmode="numeric" autocomplete="off" required :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="quantity" />
        </FormField>
        <ChoiceGroup v-model="form.condition" :legend="t.equipment.ret.conditionLegend" :options="conditions" :error="errors.condition" data-test="condition" />
        <p v-if="conditionHint" class="muted condition-hint" aria-live="polite">{{ conditionHint }}</p>
        <FormField :label="t.equipment.ret.returnedOn" :error="errors.returnedOn" width="date" v-slot="f">
          <DateField v-model="form.returnedOn" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" :max="today" data-test="returned-on" />
        </FormField>
        <div class="btn-row">
          <button type="submit" class="btn" :disabled="busy" data-test="save">{{ busy ? t.equipment.working : t.equipment.ret.save }}</button>
          <RouterLink :to="back" class="btn quiet">{{ t.equipment.cancel }}</RouterLink>
        </div>
      </form>
      <p v-else class="back-link"><RouterLink :to="back">{{ t.equipment.backToItem }}</RouterLink></p>
    </template>
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--s3); }
.head h1 { margin: 0; }
.facts { display: grid; grid-template-columns: minmax(8rem, max-content) minmax(0, 1fr); gap: var(--s2) var(--s5); margin: 0 0 var(--s4); padding: var(--s4) var(--s5); background: var(--surface); border-radius: var(--radius-card); max-width: var(--w-form); }
.condition-hint { margin: 0 0 var(--s4); }
.facts dt { color: var(--muted); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.form { max-width: var(--w-form); }
@media (max-width: 599px) {
  .facts { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .facts dd { margin-bottom: var(--s2); }
}
</style>
