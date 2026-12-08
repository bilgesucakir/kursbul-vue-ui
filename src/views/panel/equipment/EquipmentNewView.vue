<script setup lang="ts">
/**
 * Malzeme ekle (`/panel/equipment/new`, API doc 34): a new item type with Malzeme tipi, Adet and an optional Not. If the name exists
 * (409 EQUIPMENT_ALREADY_EXISTS, the API matches names ignoring case the Turkish way) the page does not make a second type: it says what
 * exists and offers Adet artır with the typed quantity and note carried over in the address.
 */
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { equipmentApi } from '@/api/equipment'
import EquipmentPlanNotice from '@/components/panel/equipment/EquipmentPlanNotice.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import FormField from '@/components/ui/FormField.vue'
import { useNotice } from '@/composables/useNotice'
import { t } from '@/i18n'
import { emptyItemForm, fieldForItemErrorCode, toCreateRequest, validateItem } from '@/panel/equipmentForm'
import type { ItemErrors } from '@/panel/equipmentForm'
import { equipmentErrorMessage, existingFromError } from '@/panel/equipmentErrors'
import { setEquipmentFlash } from '@/panel/equipmentFlash'
import { useEquipmentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const router = useRouter()
const pid = useProviderId()
const plan = useEquipmentPlan()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

const form = reactive(emptyItemForm())
const errors = ref<ItemErrors>({})
const attempted = ref(false)
const busy = ref(false)
const existing = ref<{ id: string; name: string; totalQuantity: number } | null>(null)

watch(form, () => {
  if (attempted.value) errors.value = validateItem(form)
})
// A different name is no longer "the one that exists".
watch(() => form.name, () => (existing.value = null))

const blocked = computed(() => plan.planBlocked.value)

async function save(): Promise<void> {
  const id = pid.value
  if (!id || busy.value || blocked.value) return
  clear()
  existing.value = null
  attempted.value = true
  errors.value = validateItem(form)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(document.getElementById('main'))
    return
  }
  busy.value = true
  try {
    const req = toCreateRequest(form)
    const item = await equipmentApi.create(id, req)
    setEquipmentFlash({ kind: 'created', name: item.name, quantity: item.totalQuantity })
    await router.push('/panel/equipment')
    return
  } catch (e) {
    const found = existingFromError(e)
    if (found) {
      existing.value = found
      await focusTitle()
    } else {
      const field = e instanceof ApiError ? fieldForItemErrorCode(e.code) : null
      if (field) {
        errors.value = { [field]: equipmentErrorMessage(e) }
        show('error', t.validation.fixFields)
        await focusFirstError(document.getElementById('main'))
      } else {
        show('error', equipmentErrorMessage(e))
        await focusTitle()
      }
    }
  } finally {
    busy.value = false
  }
}

/** To Adet artır of the existing item, with what was typed carried over so the form there is already filled. */
const increaseTo = computed(() => ({
  path: `/panel/equipment/${encodeURIComponent(existing.value?.id ?? '')}/increase`,
  query: { from: '/panel/equipment', ...(form.quantity.trim() ? { quantity: form.quantity.trim() } : {}), ...(form.note.trim() ? { note: form.note.trim() } : {}) },
}))
</script>

<template>
  <header class="head"><h1>{{ t.equipment.add.title }}</h1></header>
  <NoticeBar :notice="notice" />
  <EquipmentPlanNotice v-if="blocked" />
  <template v-else>
    <p class="muted intro">{{ t.equipment.add.intro }}</p>

    <div v-if="existing" class="alert info" role="status" data-test="exists">
      <p>{{ t.equipment.add.exists(existing.name, existing.totalQuantity) }}</p>
      <RouterLink :to="increaseTo" class="btn" data-test="exists-increase">{{ t.equipment.add.increase }}</RouterLink>
    </div>

    <form class="form" novalidate @submit.prevent="save">
      <FormField :label="t.equipment.form.name" :hint="t.equipment.form.nameHint" :error="errors.name" v-slot="f">
        <input :id="f.id" v-model="form.name" type="text" maxlength="200" autocomplete="off" required :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="name" />
      </FormField>
      <FormField :label="t.equipment.form.quantity" :hint="t.equipment.form.quantityHint" :error="errors.quantity" v-slot="f">
        <input :id="f.id" v-model="form.quantity" type="text" inputmode="numeric" autocomplete="off" required :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="quantity" />
      </FormField>
      <FormField :label="t.equipment.form.note" optional :hint="t.equipment.form.noteHint" :error="errors.note" v-slot="f">
        <textarea :id="f.id" v-model="form.note" rows="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="note" />
      </FormField>
      <div class="btn-row">
        <button type="submit" :class="['btn', { secondary: existing }]" :disabled="busy" data-test="save">{{ busy ? t.equipment.working : t.equipment.save }}</button>
        <RouterLink to="/panel/equipment" class="btn quiet">{{ t.equipment.cancel }}</RouterLink>
      </div>
    </form>

    <p class="muted many">
      {{ t.equipment.add.manyPrefix }}
      <RouterLink to="/panel/equipment/import" data-test="to-import">{{ t.equipment.add.upload }}</RouterLink>
    </p>
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--s3); }
.head h1 { margin: 0; }
.intro { margin: 0 0 var(--s4); }
.form { max-width: var(--w-form); }
.alert p { margin: 0 0 var(--s3); }
.many { margin-top: var(--s5); }
</style>
