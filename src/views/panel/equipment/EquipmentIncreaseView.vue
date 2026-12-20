<script setup lang="ts">
/**
 * Adet artır (`/panel/equipment/:itemId/increase`, API doc 34): "Forma: 30 adet. Kaç adet eklensin?" with the new total shown while the
 * person types. The saved reason is Satın alındı (the API sets it). The quantity and the note can come ready-filled in the address (from
 * "Bu malzeme zaten var"). After saving, back to the page named in `from` (the list or the item) with "Forma: 30 → 50".
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { t } from '@/i18n'
import { increaseNewTotal, noteFromQuery, quantityFromQuery, safeFromPath, validateIncrease } from '@/panel/equipmentForm'
import type { IncreaseErrors } from '@/panel/equipmentForm'
import { equipmentErrorMessage } from '@/panel/equipmentErrors'
import { setEquipmentFlash } from '@/panel/equipmentFlash'
import { useEquipmentItem } from '@/panel/useEquipmentItem'
import { useEquipmentPlan } from '@/panel/studentPlan'

const route = useRoute()
const router = useRouter()
const { pid, itemId, item, status, loadError, load } = useEquipmentItem()
const plan = useEquipmentPlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const form = reactive({ quantity: quantityFromQuery(route.query.quantity), note: noteFromQuery(route.query.note) })
const errors = ref<IncreaseErrors>({})
const attempted = ref(false)
const busy = ref(false)

watch(form, () => {
  if (attempted.value) errors.value = validateIncrease(form, item.value?.totalQuantity ?? 0)
})

const back = computed(() => safeFromPath(route.query.from, `/panel/equipment/${encodeURIComponent(itemId.value)}`))
const newTotal = computed(() => (item.value ? increaseNewTotal(item.value.totalQuantity, form.quantity) : null))

async function save(): Promise<void> {
  const id = pid.value
  const current = item.value
  if (!id || !current || busy.value || plan.planBlocked.value) return
  clear()
  attempted.value = true
  errors.value = validateIncrease(form, current.totalQuantity)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = true
  try {
    const note = form.note.trim()
    const res = await equipmentApi.increase(id, current.id, { quantity: Number(form.quantity.trim()), ...(note ? { note } : {}) })
    setEquipmentFlash({ kind: 'increased', name: res.item.name, from: res.oldTotal, to: res.newTotal })
    await router.push(back.value)
    return
  } catch (e) {
    if (e instanceof ApiError && e.code === 'EQUIPMENT_TOTAL_TOO_LARGE') {
      errors.value = { quantity: equipmentErrorMessage(e) }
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
    <header class="head"><h1>{{ t.equipment.increase.title }}</h1></header>
    <NoticeBar :notice="notice" />
    <EquipmentPlanNotice v-if="plan.planBlocked.value" />
    <form v-else class="form surface" novalidate @submit.prevent="save">
      <p class="question" data-test="question">{{ t.equipment.increase.question(item.name, item.totalQuantity) }}</p>
      <FormField :label="t.equipment.increase.quantity" :error="errors.quantity" width="num" v-slot="f">
        <input :id="f.id" v-model="form.quantity" type="text" inputmode="numeric" autocomplete="off" required :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="quantity" />
      </FormField>
      <p class="total" aria-live="polite" data-test="new-total"><template v-if="newTotal !== null">{{ t.equipment.increase.newTotal(newTotal) }}</template></p>
      <FormField :label="t.equipment.form.note" optional :hint="t.equipment.form.noteHint" :error="errors.note" v-slot="f">
        <textarea :id="f.id" v-model="form.note" rows="2" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="note" />
      </FormField>
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="busy" data-test="save"><AppIcon name="plus" />{{ busy ? t.equipment.working : t.equipment.increase.save }}</button>
        <RouterLink :to="back" class="btn quiet">{{ t.equipment.cancel }}</RouterLink>
      </div>
    </form>
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--s3); }
.head h1 { margin: 0; }
.form { max-width: var(--w-form); }
.question { margin: 0 0 var(--s4); font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; }
.total { margin: calc(-1 * var(--s2)) 0 var(--s4); min-height: 1.5em; font-weight: var(--fw-strong); }
</style>
