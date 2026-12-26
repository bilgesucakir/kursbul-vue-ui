<script setup lang="ts">
/**
 * Başvuruları Excel'e aktar (API doc 24): one file holds every application of one course, so the general list asks for the course
 * first (it starts with the one the list is filtered by) and a course's own tab does not. No dates; the KVKK tick is required.
 */
import { ref } from 'vue'
import { providerApplicationApi } from '@/api/applications'
import ExportForm from '@/components/panel/ExportForm.vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'

const props = defineProps<{ providerId: string; courseId?: string; courses: { id: string; name: string }[]; chosen?: string }>()
const emit = defineEmits<{ notice: [kind: 'success' | 'error', text: string] }>()

const picked = ref(props.chosen ?? '')
const run = () => providerApplicationApi.exportCourse(props.providerId, props.courseId ?? picked.value)
</script>

<template>
  <ExportForm no-dates :texts="t.panelApps.export" :run="run" :blocked="!courseId && !picked" @notice="(kind, text) => emit('notice', kind, text)">
    <FormField v-if="!courseId" :label="t.panelApps.export.course" width="short" v-slot="f">
      <select :id="f.id" v-model="picked" data-test="export-course">
        <option value="" disabled>{{ t.panelApps.export.chooseCourse }}</option>
        <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </FormField>
  </ExportForm>
</template>
