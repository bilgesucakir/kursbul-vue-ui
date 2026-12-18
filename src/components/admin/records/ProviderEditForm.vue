<script setup lang="ts">
/**
 * Düzenle on the provider page (docs/admin-panel.md 3.4). A compact form for the main fields of the kurum's own form: type, name,
 * about, working hours, activities, ages, contact, social links, staff experience and notes. It reuses the kurum form's state,
 * checks and request builder (src/panel/providerForm.ts) and the working hours picker, plus key people (clubs and schools only)
 * and the structured disability answers. Not here: pictures and service areas (the kurum edits those itself).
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
import {
  allowsKeyPeople,
  DISABILITY_APPROACHES,
  DISABILITY_TYPES,
  emptyKeyPerson,
  formToRequest,
  LIMITS,
  PROVIDER_TYPES,
  providerToForm,
  SOCIAL_KEYS,
  validateProvider,
} from '@/panel/providerForm'
import type { ProviderErrors } from '@/panel/providerForm'

const props = defineProps<{ provider: Provider }>()
const emit = defineEmits<{ saved: [provider: Provider]; cancel: [] }>()

const form = reactive(providerToForm(props.provider))
const note = ref('')
const errors = ref<ProviderErrors>({})
const noteError = ref<string | null>(null)
const message = ref<string | null>(null)
const busy = ref(false)

function toggleType(type: (typeof DISABILITY_TYPES)[number], on: boolean): void {
  form.disabilityTypes = on ? [...form.disabilityTypes, type] : form.disabilityTypes.filter((x) => x !== type)
}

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
  <form class="edit" novalidate :aria-label="t.adminRecords.provider.editTitle" @submit.prevent="submit">
    <h2>{{ t.adminRecords.provider.editTitle }}</h2>
    <div class="surface">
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
      <fieldset class="age-range">
        <legend>{{ t.provider.info.ageRange }}</legend>
        <div class="age-range-row">
        <FormField :label="t.provider.info.ageMin" :error="errors.ageMin" v-slot="f">
          <input :id="f.id" v-model="form.ageMin" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <span class="age-dash" aria-hidden="true">–</span>
        <FormField :label="t.provider.info.ageMax" :error="errors.ageMax" v-slot="f">
          <input :id="f.id" v-model="form.ageMax" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        </div>
      </fieldset>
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

      <template v-if="allowsKeyPeople(form.providerType)">
        <h3 class="sub">{{ t.provider.info.keyPeople }}</h3>
        <fieldset v-for="(k, i) in form.keyPeople" :key="k.key" class="person" data-test="key-person">
          <legend>{{ t.provider.info.keyPerson(i + 1) }}</legend>
          <FormField :label="t.provider.info.keyPersonName" :error="errors[`keyPeople.${i}.name`]" v-slot="f">
            <input :id="f.id" v-model="k.name" type="text" :maxlength="LIMITS.keyPersonName" data-test="kp-name" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.keyPersonTitle" :error="errors[`keyPeople.${i}.title`]" optional v-slot="f">
            <input :id="f.id" v-model="k.title" type="text" :maxlength="LIMITS.keyPersonTitle" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.phone" :error="errors[`keyPeople.${i}.phone`]" optional width="short" v-slot="f">
            <input :id="f.id" v-model="k.phone" type="tel" autocomplete="off" :maxlength="LIMITS.phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.email" :error="errors[`keyPeople.${i}.email`]" optional v-slot="f">
            <input :id="f.id" v-model="k.email" type="email" autocomplete="off" :maxlength="LIMITS.email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <button type="button" class="btn quiet" @click="form.keyPeople.splice(i, 1)">{{ t.provider.info.keyPersonRemove(i + 1) }}</button>
        </fieldset>
        <p v-if="errors.keyPeople" class="field-error" role="alert">{{ errors.keyPeople }}</p>
        <button type="button" class="btn secondary" data-test="kp-add" :disabled="form.keyPeople.length >= LIMITS.keyPeople" @click="form.keyPeople.push(emptyKeyPerson())">
          {{ t.provider.info.keyPeopleAdd }}
        </button>
      </template>

      <h3 class="sub">{{ t.provider.info.disability }}</h3>
      <FormField :label="t.provider.info.works" optional width="short" v-slot="f">
        <select :id="f.id" v-model="form.worksWithDisabilities" data-test="edit-works">
          <option value="">{{ t.provider.choose }}</option>
          <option value="yes">{{ t.provider.yes }}</option>
          <option value="no">{{ t.provider.no }}</option>
        </select>
      </FormField>
      <template v-if="form.worksWithDisabilities === 'yes'">
        <FormField :label="t.provider.info.approach" :error="errors.disabilityApproach" width="short" v-slot="f">
          <select :id="f.id" v-model="form.disabilityApproach" data-test="edit-approach" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="a in DISABILITY_APPROACHES" :key="a" :value="a">{{ t.provider.info.approaches[a] }}</option>
          </select>
        </FormField>
        <fieldset class="types" tabindex="-1" :aria-invalid="errors.disabilityTypes ? 'true' : undefined">
          <legend>{{ t.provider.info.disabilityTypes }}</legend>
          <label v-for="type in DISABILITY_TYPES" :key="type" class="check">
            <input type="checkbox" :data-test="`type-${type}`" :checked="form.disabilityTypes.includes(type)" @change="toggleType(type, ($event.target as HTMLInputElement).checked)" />
            <span>{{ t.provider.info.disabilityTypeLabels[type] }}</span>
          </label>
          <p v-if="errors.disabilityTypes" class="field-error" role="alert">{{ errors.disabilityTypes }}</p>
        </fieldset>
        <FormField v-if="form.disabilityTypes.includes('OTHER')" :label="t.provider.info.disabilityOther" :error="errors.disabilityOtherText" v-slot="f">
          <input :id="f.id" v-model="form.disabilityOtherText" type="text" :maxlength="LIMITS.disabilityOther" data-test="edit-other" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </template>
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
    </div>
  </form>
</template>

<style scoped>
.edit { max-width: var(--w-form); margin-top: var(--s4); }
.edit > .surface { padding: var(--s4); }
.sub { font-size: var(--fs-text); color: var(--muted); margin: var(--s4) 0 var(--s2); }
.person { border: 0; background: var(--inset-bg); border-radius: var(--card-radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s3); min-width: 0; }
.types { border: 0; padding: 0; margin: 0 0 var(--s3); min-width: 0; }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
