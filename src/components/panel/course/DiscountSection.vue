<script setup lang="ts">
/**
 * İndirim (docs/tabs/panel-courses.md 3a, API doc 16): none, a percent (1-99) or an amount below the price,
 * an optional last day, and the price people will see with the old one struck through. Not for free courses.
 */
import { computed, useId } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import { formatLira, todayIso } from '@/format'
import { t } from '@/i18n'
import { discountEnded, pricePreview } from '@/panel/courseForm'
import type { CourseErrors, CourseForm, DiscountChoice } from '@/panel/courseForm'

const props = defineProps<{ form: CourseForm; errors: CourseErrors }>()

const group = useId()
const CHOICES: DiscountChoice[] = ['NONE', 'PERCENT', 'AMOUNT']

const preview = computed(() => pricePreview(props.form))
const unit = computed(() => (props.form.billingPeriod ? t.courses.perUnit[props.form.billingPeriod] : ''))
const ended = computed(() => discountEnded(props.form.discountEndsAt, todayIso()))

function choose(c: DiscountChoice): void {
  props.form.discountChoice = c
  if (c === 'NONE') {
    props.form.discountValue = ''
    props.form.discountEndsAt = ''
  }
}
</script>

<template>
  <p v-if="form.free === 'yes'" class="muted">{{ t.courses.discountFree }}</p>
  <p v-else-if="form.free === ''" class="muted">{{ t.courses.discountNeedsPrice }}</p>
  <template v-else>
    <p class="muted">{{ t.courses.discountIntro }}</p>
    <fieldset class="choices">
      <legend class="visually-hidden">{{ t.courses.section.discount }}</legend>
      <label v-for="c in CHOICES" :key="c" class="check">
        <input type="radio" :name="group" :value="c" :checked="form.discountChoice === c" @change="choose(c)" />
        <span>{{ t.courses.discountChoices[c] }}</span>
      </label>
    </fieldset>

    <template v-if="form.discountChoice !== 'NONE'">
      <div class="pair">
        <FormField :label="form.discountChoice === 'PERCENT' ? t.courses.discountPercent : t.courses.discountAmount" :error="errors.discountValue" v-slot="f">
          <input
            :id="f.id"
            v-model="form.discountValue"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            :aria-describedby="f.describedby"
            :aria-invalid="f.invalid"
          />
        </FormField>
        <FormField :label="t.courses.discountEnds" optional :hint="t.courses.discountEndsHint" v-slot="f">
          <input :id="f.id" v-model="form.discountEndsAt" type="date" :aria-describedby="f.describedby" />
        </FormField>
      </div>
      <p v-if="ended" class="alert warning" role="note">{{ t.courses.discountEnded }}</p>
      <p v-if="preview" class="preview" aria-live="polite">
        <span class="preview-label">{{ t.courses.preview }}:</span>
        <span class="visually-hidden">{{ t.courses.oldPrice }}</span>
        <s class="old">{{ formatLira(preview.old) }}</s>
        <span class="visually-hidden">{{ t.courses.newPrice }}</span>
        <strong class="now">{{ formatLira(preview.now) }}</strong>
        <span v-if="unit" class="unit">{{ unit }}</span>
      </p>
    </template>
  </template>
</template>

<style scoped>
.choices { border: 0; padding: 0; margin: 0 0 var(--s3); min-width: 0; display: flex; flex-wrap: wrap; gap: 0 var(--s5); }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); }
.preview { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s2); margin: 0 0 var(--s4); padding: var(--s3) var(--s4); background: var(--sunk); border-radius: var(--radius); }
.preview-label { font-weight: 600; }
.old { color: var(--muted); }
.now { font-size: var(--fs-item); }
.unit { color: var(--muted); }
@media (max-width: 599px) { .pair { grid-template-columns: minmax(0, 1fr); } }
</style>
