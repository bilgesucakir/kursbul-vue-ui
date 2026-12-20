<script setup lang="ts">
/**
 * Sayımı düzelt (`/panel/equipment/:itemId/adjust`, API doc 34): lowers the total because pieces were lost (Kayboldu) or are unusable
 * (Hasarlı, kullanılamaz), or corrects it after a count (Sayım düzeltmesi, up or down). For the first two the person types how many fewer;
 * for the count correction they type the correct total itself. The new total is shown while typing and can never be below the pieces
 * with students (EQUIPMENT_BELOW_OUT) or below 0.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentAdjustReason } from '@/api/types'
import ChoiceGroup from '@/components/panel/equipment/ChoiceGroup.vue'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { t } from '@/i18n'
import { ADJUST_REASONS, checkAdjust, safeFromPath } from '@/panel/equipmentForm'
import type { AdjustForm } from '@/panel/equipmentForm'
import { equipmentErrorMessage } from '@/panel/equipmentErrors'
import { setEquipmentFlash } from '@/panel/equipmentFlash'
import { useEquipmentItem } from '@/panel/useEquipmentItem'
import { useEquipmentPlan } from '@/panel/studentPlan'

const route = useRoute()
const router = useRouter()
const { pid, itemId, item, status, loadError, load } = useEquipmentItem()
const plan = useEquipmentPlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const form = reactive<AdjustForm>({ reason: '', amount: '', note: '' })
const attempted = ref(false)
const busy = ref(false)
const serverError = ref<{ amount?: string }>({})

const check = computed(() => checkAdjust(form, item.value?.totalQuantity ?? 0, item.value?.outQuantity ?? 0))
const errors = computed(() => (attempted.value ? { ...check.value.errors, ...serverError.value } : {}))
watch(form, () => (serverError.value = {}), { deep: true })

const back = computed(() => safeFromPath(route.query.from, `/panel/equipment/${encodeURIComponent(itemId.value)}`))
const correction = computed(() => form.reason === 'COUNT_CORRECTION')
const options = computed(() =>
  ADJUST_REASONS.map((r) => ({
    value: r,
    label: t.equipment.reasons[r] ?? r,
    hint: r === 'COUNT_CORRECTION' ? t.equipment.adjust.correctionHint : t.equipment.adjust.lowerHint,
  })),
)
const amountLabel = computed(() => (correction.value ? t.equipment.adjust.correctTotal : t.equipment.adjust.lowerAmount))
const amountHint = computed(() => (correction.value && item.value ? t.equipment.adjust.correctTotalHint(item.value.outQuantity) : undefined))
/** The preview only for a number that is usable, so the line is not a second error message. */
const preview = computed(() => (check.value.newTotal !== null && form.reason && !check.value.errors.amount ? check.value.newTotal : null))

async function save(): Promise<void> {
  const id = pid.value
  const current = item.value
  if (!id || !current || busy.value || plan.planBlocked.value) return
  clear()
  attempted.value = true
  const c = check.value
  if (Object.keys(c.errors).length || c.delta === null || !form.reason) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = true
  try {
    const note = form.note.trim()
    const res = await equipmentApi.adjust(id, current.id, { delta: c.delta, reason: form.reason as EquipmentAdjustReason, ...(note ? { note } : {}) })
    setEquipmentFlash({ kind: 'adjusted', name: res.item.name, from: res.oldTotal, to: res.newTotal })
    await router.push(back.value)
    return
  } catch (e) {
    const code = e instanceof ApiError ? e.code : ''
    if (code === 'EQUIPMENT_BELOW_OUT' || code === 'EQUIPMENT_TOTAL_TOO_LARGE' || code === 'EQUIPMENT_DELTA_INVALID') {
      // somebody may have given or taken back meanwhile: show the fresh numbers and say it under the field
      serverError.value = { amount: equipmentErrorMessage(e) }
      await load(true)
      show('error', t.validation.fixFields)
      await focusFirstError(document.getElementById('main'))
    } else {
      show('error', equipmentErrorMessage(e))
      await focusTitle()
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <SkeletonRows v-if="status === 'loading'" :rows="3" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load()" />
  <EmptyState v-else-if="status === 'missing'" :level="1" :title="t.equipment.notFoundTitle" :text="t.equipment.notFoundText">
    <RouterLink to="/panel/equipment" class="btn">{{ t.equipment.backToList }}</RouterLink>
  </EmptyState>
  <template v-else-if="item">
    <header class="head"><h1>{{ t.equipment.adjust.title }}</h1></header>
    <NoticeBar :notice="notice" />
    <EquipmentPlanNotice v-if="plan.planBlocked.value" />
    <form v-else class="form surface" novalidate @submit.prevent="save">
      <p class="current" data-test="current">{{ t.equipment.adjust.current(item.name, item.totalQuantity, item.outQuantity) }}</p>
      <ChoiceGroup v-model="form.reason" :legend="t.equipment.adjust.reasonLegend" :options="options" :error="errors.reason" />
      <template v-if="form.reason">
        <FormField :label="amountLabel" :hint="amountHint" :error="errors.amount" width="num" v-slot="f">
          <input :id="f.id" v-model="form.amount" type="text" inputmode="numeric" autocomplete="off" required :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="amount" />
        </FormField>
        <p class="total" aria-live="polite" data-test="new-total"><template v-if="preview !== null">{{ t.equipment.adjust.newTotal(preview) }}</template></p>
      </template>
      <FormField :label="t.equipment.form.note" optional :hint="t.equipment.form.noteHint" :error="errors.note" v-slot="f">
        <textarea :id="f.id" v-model="form.note" rows="2" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="note" />
      </FormField>
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="busy" data-test="save"><AppIcon name="check" />{{ busy ? t.equipment.working : t.equipment.adjust.save }}</button>
        <RouterLink :to="back" class="btn quiet">{{ t.equipment.cancel }}</RouterLink>
      </div>
    </form>
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--s3); }
.head h1 { margin: 0; }
.form { max-width: var(--w-form); }
.current { margin: 0 0 var(--s4); font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; }
.total { margin: calc(-1 * var(--s2)) 0 var(--s4); min-height: 1.5em; font-weight: var(--fw-strong); }
</style>
