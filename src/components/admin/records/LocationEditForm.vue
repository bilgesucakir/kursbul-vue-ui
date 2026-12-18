<script setup lang="ts">
/**
 * Düzenle for one location of a provider (docs/admin-panel.md 3.4). Name, address, mahalle, "Tam adresi göster", "Ana konum",
 * the five accessibility answers and the other-measures text, with the kurum form's own state and checks (src/panel/locationForm.ts).
 * The map pin (set, move or clear; latitude and longitude go together) uses the kurum's own pin picker. Transit stops are a separate
 * editor (AdminTransitStops.vue). Sends `{note, version, changes}` with only what changed.
 */
import { computed, defineAsyncComponent, h, reactive, ref } from 'vue'
import { adminApi } from '@/api/admin'
import type { ProviderLocation } from '@/api/types'
import NoteField from '@/components/admin/NoteField.vue'
import AreaSelect from '@/components/panel/AreaSelect.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { adminErrorMessage } from '@/admin/errors'
import { noteTooLong } from '@/admin/note'
import { changesOf } from '@/admin/records'
import { t } from '@/i18n'
import { ACCESSIBILITY_FEATURES, formToLocationRequest, hasPin, locationToForm, LOCATION_LIMITS, validateLocation } from '@/panel/locationForm'
import type { LocationErrors } from '@/panel/locationForm'

// The map code is a separate chunk, loaded only when this form opens.
const MapPicker = defineAsyncComponent({
  loader: () => import('@/components/map/MapPicker.vue'),
  errorComponent: { render: () => h('p', { class: 'muted' }, t.provider.locations.mapLoadFailed) },
})

const props = defineProps<{ providerId: string; location: ProviderLocation }>()
const emit = defineEmits<{ saved: [location: ProviderLocation]; cancel: [] }>()

const form = reactive(locationToForm(props.location))
const note = ref('')
const errors = ref<LocationErrors>({})
const noteError = ref<string | null>(null)
const message = ref<string | null>(null)
const busy = ref(false)

const pin = computed({
  get: () => (hasPin(form) ? { lat: form.latitude as number, lng: form.longitude as number } : null),
  set: (v) => {
    form.latitude = v?.lat ?? null
    form.longitude = v?.lng ?? null
    if (!v) form.showExactAddress = false
  },
})

async function submit(): Promise<void> {
  if (busy.value) return
  message.value = null
  errors.value = validateLocation(form)
  noteError.value = !note.value.trim() ? t.adminRecords.noteRequired : noteTooLong(note.value) ? t.admin.note.tooLong(500) : null
  if (Object.keys(errors.value).length || noteError.value) return
  const changes = changesOf(formToLocationRequest(locationToForm(props.location)), formToLocationRequest(form))
  if (Object.keys(changes).length === 0) {
    message.value = t.admin.errors.NO_CHANGES ?? ''
    return
  }
  busy.value = true
  try {
    emit('saved', await adminApi.editLocation(props.providerId, props.location.id, { note: note.value.trim(), version: props.location.version, changes }))
  } catch (e) {
    message.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="edit" novalidate :aria-label="t.adminRecords.provider.editLocationTitle" @submit.prevent="submit">
    <h3>{{ t.adminRecords.provider.editLocationTitle }}</h3>
    <div class="surface">
      <FormField :label="t.provider.locations.name" :error="errors.label" optional v-slot="f">
        <input :id="f.id" v-model="form.label" type="text" :maxlength="LOCATION_LIMITS.label" data-test="loc-label" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <AreaSelect
        v-model:city-id="form.cityId"
        v-model:district-id="form.districtId"
        v-model:neighborhood-id="form.neighborhoodId"
        with-neighborhood
        :district-error="errors.districtId"
        :neighborhood-error="errors.neighborhoodId"
        :city-label="t.provider.locations.city"
        :district-label="t.provider.locations.district"
        :neighborhood-label="t.provider.locations.neighborhood"
      />
      <FormField :label="t.provider.locations.address" :error="errors.addressLine" optional v-slot="f">
        <input :id="f.id" v-model="form.addressLine" type="text" :maxlength="LOCATION_LIMITS.address" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
      <section class="map-area" aria-labelledby="map-title">
        <h4 id="map-title" class="sub">{{ t.provider.locations.mapTitle }}</h4>
        <p class="muted">{{ t.adminRecords.provider.pinHint }}</p>
        <MapPicker v-model="pin" :center="null" />
      </section>
      <div class="checks">
        <label class="check"><input v-model="form.showExactAddress" type="checkbox" :disabled="!hasPin(form)" /><span>{{ t.provider.locations.showExact }}</span></label>
        <label class="check"><input v-model="form.primary" type="checkbox" /><span>{{ t.provider.locations.primaryLabel }}</span></label>
      </div>
      <p v-if="errors.showExactAddress" class="field-error" role="alert">{{ errors.showExactAddress }}</p>
      <p v-if="!hasPin(form)" class="muted">{{ t.adminRecords.provider.noPin }}</p>

      <h4 class="sub">{{ t.provider.locations.accessibility }}</h4>
      <FormField v-for="k in ACCESSIBILITY_FEATURES" :key="k" :label="t.provider.locations.features[k] ?? k" width="short" v-slot="f">
        <select :id="f.id" v-model="form.accessibility[k]">
          <option value="">{{ t.provider.choose }}</option>
          <option value="yes">{{ t.admin.yes }}</option>
          <option value="no">{{ t.admin.no }}</option>
        </select>
      </FormField>
      <p v-if="errors.accessibility" class="field-error" role="alert">{{ errors.accessibility }}</p>
      <FormField :label="t.provider.locations.otherAccessibility" :error="errors.otherAccessibilityText" optional v-slot="f">
        <textarea :id="f.id" v-model="form.otherAccessibilityText" rows="2" :maxlength="LOCATION_LIMITS.otherAccessibility" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>

      <NoteField v-model="note" :optional="false" team />
      <p v-if="noteError" class="field-error" role="alert" data-test="note-error">{{ noteError }}</p>
      <PageMessage kind="error" :message="message" />
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="busy" data-test="loc-save">{{ busy ? t.provider.saving : t.provider.save }}</button>
        <button type="button" class="btn quiet" :disabled="busy" @click="emit('cancel')">{{ t.provider.cancel }}</button>
      </div>
    </div>
  </form>
</template>

<style scoped>
.edit { max-width: var(--w-form); margin-top: var(--s4); }
.edit > .surface { padding: var(--s4); background: var(--sunk); }
.edit h3 { margin-top: 0; }
.sub { font-size: var(--fs-text); color: var(--muted); margin: var(--s4) 0 var(--s2); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
