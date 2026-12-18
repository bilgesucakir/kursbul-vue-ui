<script setup lang="ts">
/**
 * Düzenle on the account page (docs/admin-panel.md 3.3): name, phone, home place. The email and the birth date are not here
 * (the API refuses them). Sends `{note, changes}` with only the fields that changed; the note is required.
 * Nothing is sent when nothing changed or when the note is missing or over 500 characters.
 */
import { reactive, ref } from 'vue'
import { adminApi } from '@/api/admin'
import type { AdminAccountChanges, AdminAccountView } from '@/api/adminTypes'
import type { Account } from '@/api/types'
import AreaSelect from '@/components/panel/AreaSelect.vue'
import NoteField from '@/components/admin/NoteField.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { adminErrorMessage } from '@/admin/errors'
import { noteTooLong } from '@/admin/note'
import { changesOf } from '@/admin/records'
import { t } from '@/i18n'
import { checkName, normalizeName } from '@/validation'

const props = defineProps<{ account: Account }>()
const emit = defineEmits<{ saved: [view: AdminAccountView]; cancel: [] }>()

const form = reactive({
  firstName: props.account.firstName,
  lastName: props.account.lastName,
  phone: props.account.phone ?? '',
  cityId: props.account.homeCityId as number | null,
  districtId: props.account.homeDistrictId as number | null,
  neighborhoodId: props.account.homeNeighborhoodId as number | null,
})
const note = ref('')
const errors = ref<Record<string, string | null>>({})
const message = ref<string | null>(null)
const busy = ref(false)

function asChanges(f: { firstName: string; lastName: string; phone: string; cityId: number | null; districtId: number | null; neighborhoodId: number | null }): AdminAccountChanges {
  return {
    firstName: normalizeName(f.firstName),
    lastName: normalizeName(f.lastName),
    phone: f.phone.trim() || null,
    homeCityId: f.cityId,
    homeDistrictId: f.districtId,
    homeNeighborhoodId: f.neighborhoodId,
  }
}

async function submit(): Promise<void> {
  if (busy.value) return
  message.value = null
  const a = props.account
  errors.value = {
    firstName: checkName(form.firstName),
    lastName: checkName(form.lastName),
    phone: form.phone.trim().length > 30 ? t.validation.maxLength(30) : null,
    note: !note.value.trim() ? t.adminRecords.noteRequired : noteTooLong(note.value) ? t.admin.note.tooLong(500) : null,
  }
  if (Object.values(errors.value).some(Boolean)) return
  const changes = changesOf(
    asChanges({ firstName: a.firstName, lastName: a.lastName, phone: a.phone ?? '', cityId: a.homeCityId, districtId: a.homeDistrictId, neighborhoodId: a.homeNeighborhoodId }),
    asChanges(form),
  )
  if (Object.keys(changes).length === 0) {
    message.value = t.admin.errors.NO_CHANGES ?? ''
    return
  }
  busy.value = true
  try {
    emit('saved', await adminApi.editAccount(a.id, { note: note.value.trim(), changes }))
  } catch (e) {
    message.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="edit" novalidate :aria-label="t.adminRecords.account.editTitle" @submit.prevent="submit">
    <h2>{{ t.adminRecords.account.editTitle }}</h2>
    <div class="surface">
      <p class="muted">{{ t.adminRecords.account.editHint }}</p>
      <div class="field-row">
        <FormField :label="t.common.firstName" :error="errors.firstName" width="short" v-slot="f">
          <input :id="f.id" v-model="form.firstName" type="text" maxlength="100" data-test="edit-firstName" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="t.common.lastName" :error="errors.lastName" width="short" v-slot="f">
          <input :id="f.id" v-model="form.lastName" type="text" maxlength="100" data-test="edit-lastName" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </div>
      <FormField :label="t.account.profile.phone" optional width="short" :error="errors.phone" v-slot="f">
        <input :id="f.id" v-model="form.phone" type="tel" autocomplete="off" maxlength="30" data-test="edit-phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <h3 class="sub">{{ t.adminRecords.account.homePlace }}</h3>
      <AreaSelect
        v-model:city-id="form.cityId"
        v-model:district-id="form.districtId"
        v-model:neighborhood-id="form.neighborhoodId"
        with-neighborhood
        :city-label="t.provider.locations.city"
        :district-label="t.provider.locations.district"
        :neighborhood-label="t.provider.locations.neighborhood"
      />
      <NoteField v-model="note" :optional="false" />
      <p v-if="errors.note" class="field-error" role="alert" data-test="note-error">{{ errors.note }}</p>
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
.sub { font-size: var(--fs-text); color: var(--muted); margin: var(--s3) 0 var(--s2); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
