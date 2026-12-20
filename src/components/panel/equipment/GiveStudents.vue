<script setup lang="ts">
/**
 * The "Öğrenciler" part of Ver: search the students of the kurum (the students list API, applied with the Ara button or Enter so a
 * request is not sent for every key), add them as rows with a quantity each (default 1), remove a row. A student is in the list once.
 * The sum and the checks against what is in storage are the page's (src/panel/equipmentForm.ts).
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { ref, useId } from 'vue'
import { studentApi } from '@/api/students'
import type { StudentSummary } from '@/api/types'
import { errorMessage, t } from '@/i18n'
import { addStudentRow, MAX_STUDENTS, removeStudentRow, studentFullName } from '@/panel/equipmentForm'
import type { GiveRow } from '@/panel/equipmentForm'

const props = defineProps<{
  providerId: string
  rows: GiveRow[]
  /** An error per student id (the quantity of that row). */
  rowErrors: Record<string, string>
  error?: string | null
}>()
const emit = defineEmits<{ 'update:rows': [rows: GiveRow[]]; failed: [message: string] }>()

const id = useId()
const term = ref('')
const results = ref<StudentSummary[]>([])
const searched = ref(false)
const searching = ref(false)
let token = 0

async function search(): Promise<void> {
  if (searching.value || !props.providerId) return
  const mine = ++token
  searching.value = true
  try {
    const res = await studentApi.list(props.providerId, { q: term.value.trim() || undefined, size: 10, sort: 'NAME_ASC' })
    if (mine !== token) return
    results.value = res.items
    searched.value = true
  } catch (e) {
    emit('failed', errorMessage(e))
  } finally {
    searching.value = false
  }
}

const name = (s: StudentSummary) => studentFullName(s.firstName, s.lastName) || t.equipment.unnamedStudent
const inList = (sid: string) => props.rows.some((r) => r.studentId === sid)
const add = (s: StudentSummary) => emit('update:rows', addStudentRow(props.rows, { id: s.id, name: name(s) }))
const remove = (sid: string) => emit('update:rows', removeStudentRow(props.rows, sid))
function setQuantity(sid: string, value: string): void {
  emit('update:rows', props.rows.map((r) => (r.studentId === sid ? { ...r, quantity: value } : r)))
}
const courseNames = (s: StudentSummary) => s.openCourses.map((c) => c.name).join(', ')
</script>

<template>
  <div class="students" data-test="students">
    <form class="search" role="search" novalidate @submit.prevent="search">
      <div class="field">
        <label :for="`${id}-q`">{{ t.equipment.give.studentSearch }}</label>
        <input :id="`${id}-q`" v-model="term" type="search" maxlength="100" autocomplete="off" data-test="student-q" />
      </div>
      <button type="submit" class="btn" :disabled="searching" data-test="student-search"><AppIcon name="search" />{{ searching ? t.equipment.give.searching : t.equipment.give.search }}</button>
    </form>

    <template v-if="searched">
      <p v-if="results.length === 0" class="muted" data-test="search-none">{{ t.equipment.give.searchNone }}</p>
      <ul v-else class="results" :aria-label="t.equipment.give.resultsLabel" data-test="results">
        <li v-for="s in results" :key="s.id">
          <span class="who">
            <span class="student-name">{{ name(s) }}</span>
            <span v-if="courseNames(s)" class="muted">{{ courseNames(s) }}</span>
          </span>
          <span v-if="inList(s.id)" class="muted in-list">{{ t.equipment.give.inList }}</span>
          <button v-else type="button" class="btn secondary" :disabled="rows.length >= MAX_STUDENTS" :aria-label="t.equipment.give.addStudentFor(name(s))" data-test="add-student" @click="add(s)"><AppIcon name="plus" />{{ t.equipment.give.addStudent }}</button>
        </li>
      </ul>
    </template>

    <h3 class="chosen-title">{{ t.equipment.give.chosenTitle }}</h3>
    <p v-if="rows.length === 0" class="muted" data-test="chosen-none">{{ t.equipment.give.chosenNone }}</p>
    <ul v-else class="chosen" :aria-label="t.equipment.give.chosenLabel" data-test="chosen">
      <li v-for="r in rows" :key="r.studentId" :data-test="`row-${r.studentId}`">
        <span class="student-name">{{ r.name }}</span>
        <span class="qty">
          <label :for="`${id}-qty-${r.studentId}`" class="visually-hidden">{{ t.equipment.give.rowQuantityFor(r.name) }}</label>
          <input
            :id="`${id}-qty-${r.studentId}`"
            :value="r.quantity"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="rowErrors[r.studentId] ? 'true' : undefined"
            :aria-describedby="rowErrors[r.studentId] ? `${id}-err-${r.studentId}` : undefined"
            data-test="row-quantity"
            @input="setQuantity(r.studentId, ($event.target as HTMLInputElement).value)"
          />
        </span>
        <button type="button" class="btn quiet rm" :aria-label="t.equipment.give.removeFor(r.name)" data-test="remove-student" @click="remove(r.studentId)"><AppIcon name="x-circle" />{{ t.equipment.give.remove }}</button>
        <p v-if="rowErrors[r.studentId]" :id="`${id}-err-${r.studentId}`" class="row-error">{{ rowErrors[r.studentId] }}</p>
      </li>
    </ul>
    <p v-if="error" class="row-error" data-test="who-error">{{ error }}</p>
  </div>
</template>

<style scoped>
.search { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s2) var(--s3); margin-bottom: var(--s4); }
.search .field { margin: 0; }
.search label { display: block; font-weight: var(--fw-label); margin-bottom: var(--s1); }
.search input { width: min(100%, var(--w-field)); }
.results, .chosen { list-style: none; margin: 0 0 var(--s4); padding: 0; }
.results li, .chosen li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); min-height: var(--target); padding: var(--s2) var(--s3); border-radius: var(--radius); }
.results li:hover, .chosen li:hover { background: var(--field); }
.who { flex: 1 1 var(--w-col-s); min-width: 0; display: grid; gap: var(--s1); }
.student-name { flex: 1 1 var(--w-col-s); min-width: 0; font-weight: var(--fw-label); overflow-wrap: anywhere; }
.in-list { padding-inline: var(--s3); }
.qty input { width: var(--w-field-num); text-align: end; }
.chosen-title { font-size: var(--fs-item); margin-top: var(--s5); }
.row-error { flex-basis: 100%; margin: 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
</style>
