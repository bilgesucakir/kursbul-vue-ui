<script setup lang="ts">
/**
 * The fields of a record: the amount (a line with the pre-filled amount and "Farklı tutar gir"; always an input in a correction),
 * the paid-on day and an optional note. The values live in `fields` (src/panel/useDuesFields.ts); the parent validates.
 */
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
    <template v-if="!fields.alwaysAmount && !fields.revealed">
      <p class="will" data-test="will-record">{{ prefill !== null ? t.dues.quick.willRecord(formatLira(prefill)) : t.dues.quick.willRecordNone }}</p>
      <p v-if="amountHint" class="muted">{{ amountHint }}</p>
      <p><button type="button" class="btn secondary small" data-test="different-amount" @click="fields.reveal()">{{ t.dues.actions.differentAmount }}</button></p>
    </template>
    <template v-else>
      <FormField :label="t.dues.quick.amount" :hint="t.dues.quick.amountHint" :error="fields.errors.amount" v-slot="f">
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
      </FormField>
      <p v-if="fields.different" class="muted" data-test="different-note">{{ t.dues.quick.differentNote }}</p>
      <p v-if="!fields.alwaysAmount"><button type="button" class="btn quiet small" data-test="same-amount" @click="fields.hide()">{{ t.dues.actions.sameAmount }}</button></p>
    </template>

    <FormField :label="t.dues.quick.paidOn" :error="fields.errors.paidOn" v-slot="f">
      <input
        :id="f.id"
        v-model="fields.paidOn"
        type="date"
        required
        :max="fields.today"
        :aria-describedby="f.describedby"
        :aria-invalid="f.invalid"
        data-test="paid-on"
      />
    </FormField>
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
.will { margin: 0 0 var(--s2); font-weight: 600; }
.dues-fields p { margin-top: 0; }
</style>
