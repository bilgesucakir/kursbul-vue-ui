<script setup lang="ts">
/**
 * The ticked list of a yoklama: a plain table, one short row per student: the tick (= came) and the name, and the note beside it (owner, 2026-12-27).
 * The box in the header ticks everybody and, unticked, clears everybody. The name is the label of its tick, at least 44px tall. The parent owns the rows.
 */
import { computed, useId } from 'vue'
import StatusText from '@/components/ui/StatusText.vue'
import { t } from '@/i18n'
import { NOTE_MAX } from '@/panel/attendanceForm'
import type { AttendanceRow } from '@/panel/attendanceForm'

const props = defineProps<{
  rows: AttendanceRow[]
  /** The lesson in words, under the title. */
  lesson: string
  /** Read only: no plan feature, or a person who may not write. */
  disabled?: boolean
  /** Messages by student id (a note that is too long). */
  errors?: Record<string, string>
}>()
const emit = defineEmits<{ toggle: [studentId: string, present: boolean]; note: [studentId: string, text: string]; all: [present: boolean] }>()

const uid = useId()
const came = computed(() => props.rows.filter((r) => r.present).length)
const all = computed(() => props.rows.length > 0 && came.value === props.rows.length)
const name = (r: AttendanceRow) => `${r.firstName} ${r.lastName}`
const errorId = (r: AttendanceRow) => `${uid}-${r.studentId}`
const checked = (e: Event) => (e.target as HTMLInputElement).checked
</script>

<template>
  <section :aria-labelledby="`${uid}-title`" class="roster">
    <h3 :id="`${uid}-title`">{{ t.attendance.form.rosterTitle }}</h3>
    <p class="muted lesson-line" data-test="chosen-lesson">{{ lesson }}</p>
    <p v-if="!disabled" :id="`${uid}-hint`" class="hint" data-test="note-hint">{{ t.attendance.form.tickHint }} {{ t.attendance.form.noteHint }}</p>

    <div class="table-frame">
      <table class="rows roster-table">
        <caption class="visually-hidden">{{ t.attendance.form.rosterLabel }}</caption>
        <thead>
          <tr>
            <th scope="col">
              <label v-if="!disabled" class="tick">
                <input type="checkbox" :checked="all" :indeterminate="came > 0 && !all" data-test="mark-all" @change="emit('all', checked($event))" />
                {{ t.attendance.form.markAll }}
              </label>
              <template v-else>{{ t.attendance.list.student }}</template>
            </th>
            <th scope="col">{{ t.attendance.form.note }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.studentId" :data-test="`row-${r.studentId}`">
            <td>
              <label class="tick">
                <input type="checkbox" :checked="r.present" :disabled="disabled" @change="emit('toggle', r.studentId, checked($event))" />
                <span class="name">{{ name(r) }}</span>
                <StatusText v-if="r.passive" kind="passive" />
              </label>
            </td>
            <td>
              <span v-if="disabled" class="muted">{{ r.note }}</span>
              <template v-else>
                <input
                  type="text"
                  class="note"
                  :value="r.note"
                  :maxlength="NOTE_MAX"
                  autocomplete="off"
                  :aria-label="t.attendance.form.noteFor(name(r))"
                  :aria-describedby="errors?.[r.studentId] ? errorId(r) : `${uid}-hint`"
                  :aria-invalid="errors?.[r.studentId] ? 'true' : undefined"
                  @input="emit('note', r.studentId, ($event.target as HTMLInputElement).value)"
                />
                <p v-if="errors?.[r.studentId]" :id="errorId(r)" class="problem" role="alert">{{ errors[r.studentId] }}</p>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.roster h3 { margin: 0; font-size: var(--fs-item); }
.lesson-line { margin: 0 0 var(--s2); }
.hint { margin: 0 0 var(--s3); color: var(--muted); font-size: var(--fs-small); }
.roster-table { table-layout: fixed; }
.roster-table :is(th, td) { white-space: normal; padding: var(--s1) var(--s3); }
.roster-table th:first-child { width: 45%; }
.tick { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s3); min-height: var(--target); cursor: pointer; }
th .tick { flex-wrap: nowrap; }
.tick input { flex: none; width: var(--size-check); height: var(--size-check); margin: 0; }
.name { flex: 1; min-width: 0; font-weight: var(--fw-label); overflow-wrap: anywhere; }
.note { width: 100%; }
/* the row under the pointer has the colour of a field */
.roster-table tr:hover .note { background-color: var(--field-hover); }
.problem { margin: var(--s1) 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
</style>
