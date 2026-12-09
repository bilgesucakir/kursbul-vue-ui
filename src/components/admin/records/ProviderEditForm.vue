<script setup lang="ts">
/**
 * Düzenle on the provider page (docs/admin-panel.md 3.4). A compact form for the main fields of the kurum's own form: type, name,
 * about, working hours, activities, ages, contact, social links, staff experience and notes. It reuses the kurum form's state,
 * checks and request builder (src/panel/providerForm.ts) and the working hours picker. Not here: key people, the disability
 * answers, pictures and service areas (the kurum edits those itself).
 * Sends `{note, version, changes}` with only the fields that changed. The kurum's team sees the note.
 */
import { reactive, ref } from 'vue'
import { adminApi } from '@/api/admin'
import type { Provider } from '@/api/types'
import NoteField from '@/components/admin/NoteField.vue'
import WorkingHoursPicker from '@/components/panel/WorkingHoursPicker.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { adminErrorMessage } from '@/admin/errors'
import { noteTooLong } from '@/admin/note'
import { changesOf } from '@/admin/records'
import { t } from '@/i18n'
import { formToRequest, LIMITS, PROVIDER_TYPES, providerToForm, SOCIAL_KEYS, validateProvider } from '@/panel/providerForm'
import type { ProviderErrors } from '@/panel/providerForm'

const props = defineProps<{ provider: Provider }>()
const emit = defineEmits<{ saved: [provider: Provider]; cancel: [] }>()

const form = reactive(providerToForm(props.provider))
const note = ref('')
const errors = ref<ProviderErrors>({})
const noteError = ref<string | null>(null)
const message = ref<string | null>(null)
const busy = ref(false)

async function submit(): Promise<void> {
  if (busy.value) return
  message.value = null
  errors.value = validateProvider(form)
  noteError.value = !note.value.trim() ? t.adminRecords.noteRequired : noteTooLong(note.value) ? t.admin.note.tooLong(500) : null
  if (Object.keys(errors.value).length || noteError.value) return
  const before = formToRequest(providerToForm(props.provider), { includeAll: true })
  const changes = changesOf(before, formToRequest(form, { includeAll: true }))
  if (Object.keys(changes).length === 0) {
    message.value = t.admin.errors.NO_CHANGES ?? ''
    return
  }
  busy.value = true
  try {
    emit('saved', await adminApi.editProvider(props.provider.id, { note: note.value.trim(), version: props.provider.version, changes }))
  } catch (e) {
    message.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="surface edit" novalidate :aria-label="t.adminRecords.provider.editTitle" @submit.prevent="submit">
    <h2>{{ t.adminRecords.provider.editTitle }}</h2>
    <p class="muted">{{ t.adminRecords.provider.editHint }}</p>

    <FormField :label="t.provider.info.type" width="short" v-slot="f">
      <select :id="f.id" v-model="form.providerType">
        <option v-for="type in PROVIDER_TYPES" :key="type" :value="type">{{ t.provider.types[type] }}</option>
      </select>
    </FormField>
    <FormField :label="t.provider.info.name" :error="errors.name" v-slot="f">
      <input :id="f.id" v-model="form.name" type="text" :maxlength="LIMITS.name" data-test="edit-name" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="t.provider.info.description" :error="errors.description" optional v-slot="f">
      <textarea :id="f.id" v-model="form.description" rows="4" :maxlength="LIMITS.description" data-test="edit-description" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <WorkingHoursPicker :hours="form.hours" :errors="errors" :saved="provider.workingHours !== null" />
    <FormField :label="t.provider.info.workingHoursNote" :error="errors.workingHoursText" optional v-slot="f">
      <input :id="f.id" v-model="form.workingHoursText" type="text" :maxlength="LIMITS.workingHours" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="t.provider.info.activities" :error="errors.activitiesText" optional v-slot="f">
      <textarea :id="f.id" v-model="form.activitiesText" rows="2" :maxlength="LIMITS.activities" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <div class="field-row">
      <FormField :label="t.provider.info.ageMin" :error="errors.ageMin" optional width="num" v-slot="f">
        <input :id="f.id" v-model="form.ageMin" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="t.provider.info.ageMax" :error="errors.ageMax" optional width="num" v-slot="f">
        <input :id="f.id" v-model="form.ageMax" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
    </div>
    <FormField v-if="form.providerType === 'CLUB'" :label="t.provider.info.athletes" :error="errors.activeAthleteCount" optional width="short" v-slot="f">
      <input :id="f.id" v-model="form.activeAthleteCount" type="text" inputmode="numeric" maxlength="7" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>

    <h3 class="sub">{{ t.provider.info.contact }}</h3>
    <FormField :label="t.provider.info.phone" :error="errors.phone" width="short" v-slot="f">
      <input :id="f.id" v-model="form.phone" type="tel" autocomplete="off" :maxlength="LIMITS.phone" data-test="edit-phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="t.provider.info.email" :error="errors.email" v-slot="f">
      <input :id="f.id" v-model="form.email" type="email" autocomplete="off" :maxlength="LIMITS.email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="t.provider.info.website" :error="errors.website" optional v-slot="f">
      <input :id="f.id" v-model="form.website" type="text" inputmode="url" autocomplete="off" :maxlength="LIMITS.url" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField v-for="k in SOCIAL_KEYS" :key="k" :label="t.provider.info.socialKeys[k] ?? k" :error="errors[`social.${k}`]" optional v-slot="f">
      <input :id="f.id" v-model="form.social[k]" type="text" inputmode="url" autocomplete="off" :maxlength="LIMITS.url" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>

    <h3 class="sub">{{ t.provider.info.disability }}</h3>
    <FormField :label="t.provider.info.staffExperience" :error="errors.staffExperienceText" optional v-slot="f">
      <textarea :id="f.id" v-model="form.staffExperienceText" rows="3" :maxlength="LIMITS.staffExperience" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="t.provider.info.disabilityNotes" :error="errors.disabilityNotes" optional v-slot="f">
      <textarea :id="f.id" v-model="form.disabilityNotes" rows="3" :maxlength="LIMITS.disabilityNotes" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>

    <NoteField v-model="note" :optional="false" team />
    <p v-if="noteError" class="field-error" role="alert" data-test="note-error">{{ noteError }}</p>
    <PageMessage kind="error" :message="message" />
    <div class="btn-row">
      <button type="submit" class="btn" :disabled="busy" data-test="edit-save">{{ busy ? t.provider.saving : t.provider.save }}</button>
      <button type="button" class="btn quiet" :disabled="busy" @click="emit('cancel')">{{ t.provider.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.edit { padding: var(--s4); max-width: var(--w-form); margin-top: var(--s3); }
.sub { font-size: 1rem; color: var(--muted); margin: var(--s4) 0 var(--s2); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s1) 0 var(--s3); }
</style>
