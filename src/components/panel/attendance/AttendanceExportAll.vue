<script setup lang="ts">
/**
 * Yoklamayı Excel'e aktar for the whole kurum (API doc 32 section 5): the shared export form with an optional course (without
 * one the file holds every course). Same KVKK tick, range checks and download as the course export; the token only travels in the
 * Authorization header (src/api/download.ts). The result is said in the page message at the top (the parent shows it).
 */
import { ref } from 'vue'
import { attendanceApi } from '@/api/attendance'
import ExportForm from '@/components/panel/ExportForm.vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'

const props = defineProps<{ providerId: string; courses: { id: string; name: string }[] }>()
const emit = defineEmits<{ notice: [kind: 'success' | 'error', text: string] }>()

const courseId = ref('')
const texts = { ...t.attendance.export, title: t.attendance.exportAll.title }
const run = (from: string, to: string | undefined) =>
  attendanceApi.exportAll(props.providerId, { from, to, courseId: courseId.value || undefined })
</script>

<template>
  <ExportForm :texts="texts" :run="run" @notice="(kind, text) => emit('notice', kind, text)">
    <FormField :label="t.attendance.exportAll.course" optional width="short" v-slot="f">
      <select :id="f.id" v-model="courseId" data-test="export-course">
        <option value="">{{ t.attendance.exportAll.allCourses }}</option>
        <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </FormField>
  </ExportForm>
</template>
