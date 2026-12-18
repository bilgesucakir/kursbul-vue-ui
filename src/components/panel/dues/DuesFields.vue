<script setup lang="ts">
/**
 * The fields of a record: the amount (a line with the pre-filled amount and "Farklı tutar gir"; always an input in a correction),
 * the paid-on day and an optional note. The values live in `fields` (src/panel/useDuesFields.ts); the parent validates.
 */
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import { formatLira } from '@/format'
import { t } from '@/i18n'
import type { DuesFields } from '@/panel/useDuesFields'

defineProps<{
  fields: DuesFields
  /** The amount the student is pre-filled with; null when it is not known. */
  prefill: number | null
  /** Replaces the line under the amount (for several periods). */
  amountHint?: string
}>()
</script>

<template>
  <div class="dues-fields">
    <div class="row">
      <template v-if="!fields.alwaysAmount && !fields.revealed">
        <div class="will-box">
          <p class="will" data-test="will-record">{{ prefill !== null ? t.dues.quick.willRecord(formatLira(prefill)) : t.dues.quick.willRecordNone }}</p>
          <p v-if="amountHint" class="muted">{{ amountHint }}</p>
          <button type="button" class="btn secondary" data-test="different-amount" @click="fields.reveal()">{{ t.dues.actions.differentAmount }}</button>
        </div>
      </template>
      <FormField v-else :label="t.dues.quick.amount" :error="fields.errors.amount" width="money" v-slot="f">
        <div class="unit">
          <input
            :id="f.id"
            v-model="fields.amount"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            :aria-describedby="f.describedby"
            :aria-invalid="f.invalid"
            data-test="amount"
          />
          <span aria-hidden="true">TL</span>
        </div>
      </FormField>
      <FormField :label="t.dues.quick.paidOn" :error="fields.errors.paidOn" width="date" v-slot="f">
        <DateField v-model="fields.paidOn" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" :max="fields.today" data-test="paid-on" />
      </FormField>
    </div>
    <template v-if="fields.alwaysAmount || fields.revealed">
      <p v-if="fields.different" class="muted" data-test="different-note">{{ t.dues.quick.differentNote }}</p>
      <p v-if="!fields.alwaysAmount"><button type="button" class="btn quiet" data-test="same-amount" @click="fields.hide()">{{ t.dues.actions.sameAmount }}</button></p>
    </template>
    <FormField :label="t.dues.quick.note" optional :hint="t.dues.quick.noteHint" :error="fields.errors.note" v-slot="f">
      <input
        :id="f.id"
        v-model="fields.note"
        type="text"
        autocomplete="off"
        :aria-describedby="f.describedby"
        :aria-invalid="f.invalid"
        data-test="note"
      />
    </FormField>
  </div>
</template>

<style scoped>
.row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s2) var(--s4); margin-bottom: var(--s4); }
.row > .form-field { margin-bottom: 0; }
.will-box { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); min-height: var(--target); }
.will-box p { margin: 0; }
.will { font-weight: var(--fw-label); }
.dues-fields > p { margin-top: 0; }
.unit { position: relative; width: min(100%, var(--w-field-money)); }
.unit input { width: 100%; padding-inline-end: var(--w-unit); }
.unit span { position: absolute; inset-block: 0; inset-inline-end: var(--s3); display: flex; align-items: center; color: var(--muted); pointer-events: none; }
</style>
