<script setup lang="ts">
/** Program ve ücret tab (docs/tabs/panel-courses.md section 2): period, weekly schedule, capacity, price, İndirim, equipment, other fees. */
import DiscountSection from '@/components/panel/course/DiscountSection.vue'
import ScheduleEditor from '@/components/panel/course/ScheduleEditor.vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'
import { useCourseEditor } from '@/panel/courseEditor'
import { BILLING_PERIODS, changeFree, emptyFee, LIMITS, PERIOD_TYPES } from '@/panel/courseForm'
import type { Tri } from '@/panel/courseForm'

const { form, errors, readOnly, save } = useCourseEditor()

function removeFee(i: number): void {
  form.otherFees.splice(i, 1)
}
function setHasFees(v: Tri): void {
  form.hasOtherFees = v
  if (v === 'yes' && form.otherFees.length === 0) form.otherFees.push(emptyFee())
  if (v === 'no') form.otherFees = []
}
function setEquipment(v: Tri): void {
  form.equipmentNeeded = v
  if (v === 'no') {
    form.equipmentProvided = false
    form.equipmentBuy = false
    form.equipmentRent = false
    form.equipmentDescription = ''
    form.equipmentCostNote = ''
  }
}
</script>

<template>
  <form id="course-form" class="course-form" novalidate @submit.prevent="save">
    <fieldset class="bare" :disabled="readOnly">
      <section aria-labelledby="sec-period">
        <h2 id="sec-period">{{ t.courses.section.period }}</h2>
        <FormField :label="t.courses.periodType" :error="errors.periodType" v-slot="f">
          <select :id="f.id" v-model="form.periodType" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="p in PERIOD_TYPES" :key="p" :value="p">{{ t.courses.periods[p] }}</option>
          </select>
        </FormField>
        <div v-if="form.periodType && form.periodType !== 'ALL_YEAR'" class="pair">
          <FormField :label="t.courses.startDate" :error="errors.dates" v-slot="f">
            <input :id="f.id" v-model="form.startDate" type="date" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.courses.endDate" v-slot="f">
            <input :id="f.id" v-model="form.endDate" type="date" :aria-invalid="errors.dates ? 'true' : undefined" />
          </FormField>
        </div>
        <p v-else-if="errors.dates" class="field-error" role="alert">{{ errors.dates }}</p>
      </section>

      <section aria-labelledby="sec-schedule">
        <h2 id="sec-schedule">{{ t.courses.section.schedule }}</h2>
        <ScheduleEditor :form="form" :errors="errors" />
        <FormField class="capacity" :label="t.courses.capacity" :hint="t.courses.capacityHint" :error="errors.capacity" optional v-slot="f">
          <input :id="f.id" v-model="form.capacity" type="text" inputmode="numeric" maxlength="6" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </section>

      <section aria-labelledby="sec-price">
        <h2 id="sec-price">{{ t.courses.section.price }}</h2>
        <fieldset class="choices" tabindex="-1" :aria-invalid="errors.free ? 'true' : undefined">
          <legend>{{ t.courses.isFree }}</legend>
          <label class="check">
            <input type="radio" name="course-free" value="yes" :checked="form.free === 'yes'" @change="changeFree(form, 'yes')" />
            <span>{{ t.courses.freeYes }}</span>
          </label>
          <label class="check">
            <input type="radio" name="course-free" value="no" :checked="form.free === 'no'" @change="changeFree(form, 'no')" />
            <span>{{ t.courses.freeNo }}</span>
          </label>
        </fieldset>
        <p v-if="errors.free" class="field-error" role="alert">{{ errors.free }}</p>
        <div v-if="form.free === 'no'" class="pair">
          <FormField :label="t.courses.price" :error="errors.price" v-slot="f">
            <input :id="f.id" v-model="form.priceAmount" type="text" inputmode="decimal" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.courses.billing" :error="errors.billingPeriod" v-slot="f">
            <select :id="f.id" v-model="form.billingPeriod" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="b in BILLING_PERIODS" :key="b" :value="b">{{ t.courses.billings[b] }}</option>
            </select>
          </FormField>
        </div>
        <p v-else-if="errors.price" class="field-error" role="alert">{{ errors.price }}</p>
        <FormField :label="t.courses.priceNotes" :hint="t.courses.priceNotesHint" :error="errors.priceNotes" optional v-slot="f">
          <input :id="f.id" v-model="form.priceNotes" type="text" :maxlength="LIMITS.priceNotes" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </section>

      <section aria-labelledby="sec-discount">
        <h2 id="sec-discount">{{ t.courses.section.discount }}</h2>
        <DiscountSection :form="form" :errors="errors" />
      </section>

      <section aria-labelledby="sec-equipment">
        <h2 id="sec-equipment">{{ t.courses.section.equipment }}</h2>
        <fieldset class="choices" tabindex="-1" :aria-invalid="errors.equipment && form.equipmentNeeded === '' ? 'true' : undefined">
          <legend>{{ t.courses.equipmentNeeded }}</legend>
          <label class="check">
            <input type="radio" name="course-equipment" value="no" :checked="form.equipmentNeeded === 'no'" @change="setEquipment('no')" />
            <span>{{ t.courses.equipmentNo }}</span>
          </label>
          <label class="check">
            <input type="radio" name="course-equipment" value="yes" :checked="form.equipmentNeeded === 'yes'" @change="setEquipment('yes')" />
            <span>{{ t.courses.equipmentYes }}</span>
          </label>
        </fieldset>
        <template v-if="form.equipmentNeeded === 'yes'">
          <fieldset class="group" tabindex="-1" :aria-invalid="errors.equipment ? 'true' : undefined">
            <legend>{{ t.courses.equipmentHow }}</legend>
            <label class="check"><input v-model="form.equipmentProvided" type="checkbox" /><span>{{ t.courses.equipmentProvided }}</span></label>
            <label class="check"><input v-model="form.equipmentBuy" type="checkbox" /><span>{{ t.courses.equipmentBuy }}</span></label>
            <label class="check"><input v-model="form.equipmentRent" type="checkbox" /><span>{{ t.courses.equipmentRent }}</span></label>
          </fieldset>
          <FormField
            v-if="form.equipmentBuy || form.equipmentRent"
            :label="t.courses.equipmentDescription"
            :hint="t.courses.equipmentDescriptionHint"
            :error="errors.equipmentDescription"
            v-slot="f"
          >
            <input :id="f.id" v-model="form.equipmentDescription" type="text" :maxlength="LIMITS.equipmentDescription" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.courses.equipmentCostNote" :hint="t.courses.equipmentCostHint" :error="errors.equipmentCostNote" optional v-slot="f">
            <input :id="f.id" v-model="form.equipmentCostNote" type="text" :maxlength="LIMITS.equipmentCostNote" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </template>
        <p v-if="errors.equipment" class="field-error" role="alert">{{ errors.equipment }}</p>
      </section>

      <section aria-labelledby="sec-fees">
        <h2 id="sec-fees">{{ t.courses.section.fees }}</h2>
        <fieldset class="choices" tabindex="-1" :aria-invalid="errors.otherFees && form.hasOtherFees === '' ? 'true' : undefined">
          <legend>{{ t.courses.hasOtherFees }}</legend>
          <label class="check">
            <input type="radio" name="course-fees" value="no" :checked="form.hasOtherFees === 'no'" @change="setHasFees('no')" />
            <span>{{ t.courses.feesNo }}</span>
          </label>
          <label class="check">
            <input type="radio" name="course-fees" value="yes" :checked="form.hasOtherFees === 'yes'" @change="setHasFees('yes')" />
            <span>{{ t.courses.feesYes }}</span>
          </label>
        </fieldset>
        <template v-if="form.hasOtherFees === 'yes'">
          <p class="muted">{{ t.courses.feesIntro }}</p>
          <div v-for="(fee, i) in form.otherFees" :key="fee.key" class="fee-row">
            <FormField :label="t.courses.feeName(i + 1)" v-slot="f">
              <input :id="f.id" v-model="fee.name" type="text" :maxlength="LIMITS.otherFeeName" />
            </FormField>
            <button type="button" class="btn quiet small" @click="removeFee(i)">{{ t.courses.removeFee(i + 1) }}</button>
          </div>
          <button type="button" class="btn secondary" :disabled="form.otherFees.length >= LIMITS.otherFees" @click="form.otherFees.push(emptyFee())">
            {{ t.courses.addFee }}
          </button>
        </template>
        <p v-if="errors.otherFees" class="field-error" role="alert">{{ errors.otherFees }}</p>
      </section>
    </fieldset>
  </form>
</template>

<style scoped>
.course-form { max-width: var(--w-form); }
.course-form section { margin-bottom: var(--s6); }
.bare { border: 0; padding: 0; margin: 0; min-width: 0; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); }
.choices { border: 0; padding: 0; margin: 0 0 var(--s3); min-width: 0; }
.choices legend { font-weight: 600; padding: 0; margin-bottom: var(--s2); }
.group { border: 1px solid var(--line); border-radius: var(--radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s4); min-width: 0; }
.group legend { font-weight: 600; padding-inline: var(--s1); }
.capacity { margin-top: var(--s4); }
.fee-row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0 var(--s3); }
.fee-row :deep(.form-field) { flex: 1 1 14rem; min-width: 0; }
.fee-row .btn { margin-bottom: var(--s4); }
.field-error { color: var(--error); font-weight: 600; font-size: var(--fs-small); margin: var(--s1) 0 var(--s3); }
@media (max-width: 599px) { .pair { grid-template-columns: minmax(0, 1fr); } }
</style>
