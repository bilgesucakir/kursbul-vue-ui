<script setup lang="ts">
/**
 * The ticked list of a yoklama: one big row per student (a label around the checkbox, at least 44px tall, so a thumb hits it on a phone),
 * tick = came. Every row has an optional Not field (also a present student's note can be written, edited and kept). The parent owns the rows; this part only says what changed.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, useId } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { t } from '@/i18n'
import { NOTE_MAX } from '@/panel/attendanceForm'
import type { AttendanceRow } from '@/panel/attendanceForm'

const props = defineProps<{
  rows: AttendanceRow[]
  /** Read only: no plan feature, or a person who may not write. */
  disabled?: boolean
  /** Messages by student id (a note that is too long). */
  errors?: Record<string, string>
}>()
const emit = defineEmits<{ toggle: [studentId: string, present: boolean]; note: [studentId: string, text: string]; all: [present: boolean] }>()

const hintId = useId()
const anyRows = computed(() => props.rows.length > 0)
const name = (r: AttendanceRow) => `${r.firstName} ${r.lastName}`
const describedby = (own: string | undefined) => [own, anyRows.value && !props.disabled ? hintId : ''].filter(Boolean).join(' ') || undefined
</script>

<template>
  <section aria-labelledby="att-roster-title" class="roster">
    <div class="head">
      <h2 id="att-roster-title" class="hdot tone-ok">{{ t.attendance.form.rosterTitle }}</h2>
      <div v-if="!disabled" class="btn-row">
        <button type="button" class="btn secondary" data-test="mark-all" @click="emit('all', true)"><AppIcon name="check-double" />{{ t.attendance.form.markAll }}</button>
        <button type="button" class="btn secondary" data-test="mark-none" @click="emit('all', false)"><AppIcon name="x-circle" />{{ t.attendance.form.markNone }}</button>
      </div>
    </div>
    <div class="surface">
      <p v-if="!disabled" class="hint">{{ t.attendance.form.tickHint }}</p>
      <p v-if="!disabled && anyRows" :id="hintId" class="hint" data-test="note-hint">{{ t.attendance.form.noteHint }}</p>

      <ul :aria-label="t.attendance.form.rosterLabel" class="rows plain">
        <li v-for="r in rows" :key="r.studentId" :class="{ 'tbar tone-ok': r.present }" :data-test="`row-${r.studentId}`">
          <label class="tick">
            <input
              type="checkbox"
              :checked="r.present"
              :disabled="disabled"
              @change="emit('toggle', r.studentId, ($event.target as HTMLInputElement).checked)"
            />
            <span class="name">{{ name(r) }}</span>
            <StatusText v-if="r.passive" kind="passive" class="passive" />
          </label>
          <div v-if="!disabled || r.note" class="note">
            <p v-if="disabled" class="muted">{{ t.attendance.form.note }}: {{ r.note }}</p>
            <FormField v-else :label="t.attendance.form.noteFor(name(r))" :error="errors?.[r.studentId]" v-slot="f">
              <input
                :id="f.id"
                type="text"
                :value="r.note"
                :maxlength="NOTE_MAX"
                autocomplete="off"
                :aria-describedby="describedby(f.describedby)"
                :aria-invalid="f.invalid"
                @input="emit('note', r.studentId, ($event.target as HTMLInputElement).value)"
              />
            </FormField>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); margin-bottom: var(--s2); }
.head h2 { margin: 0; }
.hint { margin: 0 0 var(--s2); color: var(--muted); font-size: var(--fs-small); }
.rows { list-style: none; margin: var(--s3) 0 0; padding: 0; display: grid; gap: var(--s1); }
.rows li { padding: 0 var(--s3); border-radius: var(--radius); }
.rows li:hover { background: var(--sunk); }
.tick { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s3); min-height: var(--target); padding: var(--s2) 0; cursor: pointer; }
.tick input { flex: none; width: var(--icon); height: var(--icon); margin: 0; }
.name { font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; min-width: 0; }
.passive { font-weight: var(--fw-regular); }
.note { padding-inline-start: calc(var(--icon) + var(--s3)); }
.note :deep(.form-field) { margin-bottom: var(--s3); }
.note p { margin: 0 0 var(--s3); }
</style>
