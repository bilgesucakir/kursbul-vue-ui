<script setup lang="ts">
/**
 * One student in the payment table of a course (owner, 2026-12-27): a <tbody> with one line, the name and price first and then a cell per period column.
 * A paid period says "Ödendi" and links to its payment, an unpaid one is ticked to enter it. As soon as something is ticked a second line opens with the
 * amount (the student's price, can be changed), the day it was paid (today, can be changed) and a note. Nothing is sent from here: the tab saves all students together.
 */
import { computed } from 'vue'
import type { BillingPeriod, DuesStudent, DuesStudentPeriod } from '@/api/types'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { formatDay, formatLira } from '@/format'
import { t } from '@/i18n'
import { columnKey, isFuture, periodKey } from '@/panel/duesEntry'
import type { DuesDraft } from '@/panel/duesEntry'
import { periodWords } from '@/panel/duesPeriod'

const props = defineProps<{
  student: DuesStudent
  billing: BillingPeriod
  today: string
  /** The columns on screen, oldest first. */
  columns: string[]
  /** `/panel/courses/{id}/dues` */
  base: string
  draft: DuesDraft | undefined
  canWrite: boolean
  highlighted?: boolean
}>()
const emit = defineEmits<{ toggle: [key: string, on: boolean]; amount: [value: string]; paidOn: [value: string]; note: [value: string] }>()

const name = computed(() => `${props.student.firstName} ${props.student.lastName}`)
const picked = (p: DuesStudentPeriod) => props.draft?.periods.includes(periodKey(p)) === true
const cells = computed(() => props.columns.map((key) => ({ key, periods: props.student.periods.filter((p) => columnKey(props.billing, p) === key) })))
const words = (p: DuesStudentPeriod) => periodWords(props.billing, p.start, p.paid?.periodLabel)
const state = (p: DuesStudentPeriod) => (isFuture(p, props.today) ? t.dues.entry.coming : t.dues.entry.unpaid)
const open = computed(() => (props.draft?.periods.length ?? 0) > 0)
</script>

<template>
  <tbody :class="['student', { highlighted, picked: open }]" :data-test="`student-${student.studentId}`">
    <tr>
      <th scope="row" class="who">
        <RouterLink :to="`/panel/students/${encodeURIComponent(student.studentId)}`" class="link name">{{ name }}</RouterLink>
        <StatusText v-if="student.passive" kind="passive" />
        <span v-if="student.amount !== null" class="muted price">{{ formatLira(student.amount) }}<template v-if="student.personalAmount !== null"> ({{ t.dues.entry.personalPrice }})</template></span>
      </th>
      <td v-for="c in cells" :key="c.key">
        <span v-if="c.periods.length === 0" class="muted" :title="t.dues.entry.noPeriod" data-test="none">–</span>
        <template v-for="p in c.periods" :key="periodKey(p)">
          <RouterLink
            v-if="p.paid"
            :to="`${base}/${encodeURIComponent(p.paid.duesId)}`"
            class="cell paid"
            :aria-label="t.dues.entry.periodPaid(words(p), formatDay(p.paid.paidOn))"
            :title="t.dues.entry.periodPaid(words(p), formatDay(p.paid.paidOn))"
            data-test="paid"
          >{{ t.dues.entry.paid }}</RouterLink>
          <label v-else-if="canWrite" :class="['cell', { still: !isFuture(p, today), on: picked(p) }]" :title="words(p)">
            <input type="checkbox" :checked="picked(p)" :aria-label="t.dues.entry.periodUnpaid(words(p))" data-test="period" @change="emit('toggle', periodKey(p), ($event.target as HTMLInputElement).checked)" />
            {{ picked(p) ? t.dues.entry.picked : state(p) }}
          </label>
          <span v-else :class="['cell', { still: !isFuture(p, today) }]" :title="words(p)" data-test="unpaid-text">{{ state(p) }}</span>
          <span v-if="billing === 'YEARLY'" class="muted span">{{ words(p) }}</span>
        </template>
      </td>
    </tr>
    <tr v-if="open && draft" class="edit">
      <td :colspan="columns.length + 1">
        <div class="fields">
          <FormField class="amount" :label="draft.periods.length > 1 ? t.dues.entry.amountEach : t.dues.entry.amount" :error="draft.amountError" v-slot="f">
            <input :id="f.id" :value="draft.amount" type="text" inputmode="decimal" autocomplete="off" :aria-invalid="f.invalid" :aria-describedby="f.describedby" data-test="amount" @input="emit('amount', ($event.target as HTMLInputElement).value)" />
          </FormField>
          <FormField class="day" :label="t.dues.entry.paidOn" :error="draft.paidOnError" v-slot="f">
            <DateField :model-value="draft.paidOn" :id="f.id" :max="today" :invalid="!!f.invalid" :describedby="f.describedby" data-test="paid-on" @update:model-value="emit('paidOn', $event)" />
          </FormField>
          <FormField class="note" :label="draft.periods.length > 1 ? t.dues.entry.noteEach : t.dues.entry.note" optional :error="draft.noteError" v-slot="f">
            <input :id="f.id" :value="draft.note" type="text" autocomplete="off" :placeholder="t.dues.entry.noteHint" :aria-invalid="f.invalid" :aria-describedby="f.describedby" data-test="note" @input="emit('note', ($event.target as HTMLInputElement).value)" />
          </FormField>
        </div>
        <p v-if="draft.error" class="problem" role="alert" data-test="row-error">{{ draft.error }}</p>
      </td>
    </tr>
  </tbody>
</template>

<style scoped>
.who { white-space: normal; text-align: start; font-size: inherit; color: var(--ink); }
.name { font-weight: var(--fw-label); overflow-wrap: anywhere; }
.price, .span { display: block; font-size: var(--fs-small); font-weight: var(--fw-regular); }
/* A cell of the table: words with a tick or a box, not a chip */
.cell { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--chip-h); font-size: var(--fs-chip); font-weight: var(--fw-label); color: var(--muted); white-space: nowrap; text-decoration: none; }
label.cell { cursor: pointer; }
.cell input { flex: none; width: var(--size-check); height: var(--size-check); margin: 0; }
.cell.still { color: var(--error); }
.cell.paid { color: var(--success); }
.cell.paid:hover { text-decoration: underline; }
.cell.on { color: var(--primary-text); }
.student.picked > tr > :is(th, td) { background: var(--field); }
/* the line and its fields are one block */
.student.picked > tr:first-child > th { border-radius: var(--radius) 0 0; }
.student.picked > tr:first-child > td:last-child { border-radius: 0 var(--radius) 0 0; }
.student.picked > .edit > td { border-radius: 0 0 var(--radius) var(--radius); }
/* the student the link came for: the whole row in a soft tint, no coloured edge */
.student.highlighted:not(.picked) > tr:first-child > :is(th, td) { background: var(--primary-soft); }
.fields { display: grid; grid-template-columns: var(--w-col-s) var(--w-field-date) minmax(0, 1fr); gap: var(--s3); }
.fields :deep(.form-field) { margin-bottom: 0; }
.fields input, .fields :deep(.picker) { width: 100%; background-color: var(--surface); } /* the picked row has the colour of a field */
.problem { margin: var(--s2) 0 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
@media (max-width: 599px) {
  .fields { grid-template-columns: minmax(0, 1fr); }
  .student td::before { line-height: var(--chip-h); } /* the month on the same line as Ödendi / Ödenmedi */
  .student.picked > tr { background: var(--field) !important; }
}
</style>
