<script setup lang="ts">
/**
 * The location form (docs/tabs/panel-provider.md section 2, API doc 02 "Venue form flow"):
 * name, district and mahalle, address, "Haritada bul" (suggestion only) and a draggable pin, "Tam adresi göster" (needs a pin),
 * accessibility answers, suggested transit stops (after the first save), "Ana konum".
 * Nothing is saved until "Kaydet". Messages that are not about one field go to the page through `notify`.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, defineAsyncComponent, h, reactive, ref, useId } from 'vue'
import { providerApi } from '@/api/providers'
import { ApiError } from '@/api/client'
import type { District, GeocodeCandidate, ProviderLocation } from '@/api/types'
import AreaSelect from '@/components/panel/AreaSelect.vue'
import TransitStopsEditor from '@/components/panel/TransitStopsEditor.vue'
import FormField from '@/components/ui/FormField.vue'
import UnsavedDialog from '@/components/ui/UnsavedDialog.vue'
import { useNotice } from '@/composables/useNotice'
import { useUnsavedGuard } from '@/composables/useUnsavedGuard'
import { errorMessage, t } from '@/i18n'
import {
  ACCESSIBILITY_FEATURES,
  emptyLocationForm,
  fieldForErrorCode,
  formToLocationRequest,
  hasPin,
  locationToForm,
  LOCATION_LIMITS,
  validateLocation,
} from '@/panel/locationForm'
import type { LocationErrors } from '@/panel/locationForm'
import type { StopsAroundResult } from '@/components/map/nearbyStops'

// The map code is a separate chunk, loaded only when a location form opens.
const MapPicker = defineAsyncComponent({
  loader: () => import('@/components/map/MapPicker.vue'),
  errorComponent: { render: () => h('p', { class: 'muted' }, t.provider.locations.mapLoadFailed) },
})

const props = defineProps<{ providerId: string; location: ProviderLocation | null }>()
const emit = defineEmits<{
  saved: [location: ProviderLocation, created: boolean]
  cancel: []
  notify: [kind: 'success' | 'error', text: string, reload?: boolean]
}>()

const formEl = ref<HTMLFormElement | null>(null)
const form = reactive(props.location ? locationToForm(props.location) : emptyLocationForm())
const snapshot = (): string => JSON.stringify(formToLocationRequest(form))
const baseline = ref(snapshot())
const unsaved = useUnsavedGuard(() => snapshot() !== baseline.value)
async function cancel(): Promise<void> {
  if (await unsaved.ask()) emit('cancel')
}
const errors = ref<LocationErrors>({})
const busy = ref(false)
const { focusFirstError } = useNotice()
const uid = useId()
const formId = `${uid}-form`

// The saved location (after the first save the form stays open, so stops can be suggested for the saved pin)
const savedLocation = ref<ProviderLocation | null>(props.location)
const district = ref<District | null>(null)
const centre = computed(() => (district.value?.centroid ? { lat: district.value.centroid.lat, lng: district.value.centroid.lon } : null))

// The map's own stopsAround (the stop suggestions read the map tiles); the map component loads lazily and may have failed.
const mapPicker = ref<{ stopsAround: (radiusM?: number) => Promise<StopsAroundResult> } | null>(null)
const findStops = (radiusM?: number): Promise<StopsAroundResult> =>
  mapPicker.value?.stopsAround ? mapPicker.value.stopsAround(radiusM) : Promise.resolve({ ok: false, reason: hasPin(form) ? 'map' : 'no-pin' })

const pin = computed({
  get: () => (hasPin(form) ? { lat: form.latitude as number, lng: form.longitude as number } : null),
  set: (v) => {
    form.latitude = v?.lat ?? null
    form.longitude = v?.lng ?? null
    if (!v) form.showExactAddress = false
    delete errors.value.pin
    delete errors.value.showExactAddress
  },
})

// ---- find on map (suggestion only) ----
const finding = ref(false)
const geoMessage = ref<string | null>(null)
const candidates = ref<GeocodeCandidate[]>([])
const candidateIndex = ref(0)

async function findOnMap(): Promise<void> {
  geoMessage.value = null
  if (form.neighborhoodId === null || !form.addressLine.trim()) {
    geoMessage.value = t.provider.locations.findNeeds
    return
  }
  finding.value = true
  try {
    const r = await providerApi.geocode(props.providerId, form.addressLine.trim(), form.neighborhoodId)
    candidates.value = r.candidates
    candidateIndex.value = 0
    const first = r.candidates[0]
    if (first) {
      pin.value = { lat: first.lat, lng: first.lng }
      geoMessage.value = r.candidates.length > 1 ? t.provider.locations.foundMore(r.candidates.length) : null
    } else {
      geoMessage.value = t.provider.locations.notFound
    }
  } catch (e) {
    // Any failure (busy, OpenStreetMap down, rate limit): the pin can still be placed by hand
    geoMessage.value = e instanceof ApiError && e.status !== 0 ? errorMessage(e) : t.provider.locations.geocodeFailed
  } finally {
    finding.value = false
  }
}

function pickCandidate(e: Event): void {
  candidateIndex.value = Number((e.target as HTMLSelectElement).value)
  const c = candidates.value[candidateIndex.value]
  if (c) pin.value = { lat: c.lat, lng: c.lng }
}

// ---- save ----
async function submit(): Promise<void> {
  errors.value = validateLocation(form)
  if (Object.keys(errors.value).length) {
    emit('notify', 'error', t.validation.fixFields)
    await focusFirstError(formEl.value)
    return
  }
  busy.value = true
  try {
    const wasCreate = props.location === null && savedLocation.value === null
    const body = formToLocationRequest(form, savedLocation.value?.version)
    const saved = savedLocation.value
      ? await providerApi.updateLocation(props.providerId, savedLocation.value.id, body)
      : await providerApi.createLocation(props.providerId, body)
    savedLocation.value = saved
    baseline.value = snapshot()
    emit('saved', saved, wasCreate)
  } catch (e) {
    const field = e instanceof ApiError ? fieldForErrorCode(e.code) : null
    if (field) {
      errors.value = { [field]: errorMessage(e) }
      emit('notify', 'error', t.validation.fixFields)
      await focusFirstError(formEl.value)
    } else {
      emit('notify', 'error', errorMessage(e), e instanceof ApiError && e.code === 'STALE_VERSION')
    }
  } finally {
    busy.value = false
  }
}

const title = computed(() => (props.location ? t.provider.locations.editTitle : t.provider.locations.addTitle))
</script>

<template>
  <section class="location-form" aria-labelledby="loc-form-title">
    <h2 id="loc-form-title">{{ title }}</h2>
    <div class="surface">
      <form :id="formId" ref="formEl" novalidate @submit.prevent="submit">
        <FormField :label="t.provider.locations.name" :error="errors.label" optional v-slot="f">
          <input :id="f.id" v-model="form.label" type="text" :maxlength="LOCATION_LIMITS.label" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>

        <AreaSelect
          v-model:city-id="form.cityId"
          v-model:district-id="form.districtId"
          v-model:neighborhood-id="form.neighborhoodId"
          with-neighborhood
          :city-label="t.provider.locations.city"
          :district-label="t.provider.locations.district"
          :neighborhood-label="t.provider.locations.neighborhood"
          :district-error="errors.districtId"
          :neighborhood-error="errors.neighborhoodId"
          @district="district = $event"
        />

        <FormField :label="t.provider.locations.address" :error="errors.addressLine" optional v-slot="f">
          <input :id="f.id" v-model="form.addressLine" type="text" autocomplete="street-address" :maxlength="LOCATION_LIMITS.address" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>

        <div class="btn-row find">
          <button type="button" class="btn secondary" :disabled="finding" @click="findOnMap">
            <AppIcon name="map-pin" />{{ finding ? t.provider.locations.finding : t.provider.locations.findOnMap }}
          </button>
        </div>
        <p v-if="geoMessage" class="geo" role="status" data-test="geo-message">{{ geoMessage }}</p>
        <FormField v-if="candidates.length > 1" :label="t.provider.locations.candidate" v-slot="f">
          <select :id="f.id" :value="candidateIndex" @change="pickCandidate">
            <option v-for="(c, i) in candidates" :key="i" :value="i">{{ c.label }}</option>
          </select>
        </FormField>

        <section class="map-area" aria-labelledby="map-title">
          <h3 id="map-title">{{ t.provider.locations.mapTitle }}</h3>
          <MapPicker ref="mapPicker" v-model="pin" :center="centre" />
          <p v-if="errors.pin" class="field-error" role="alert">{{ errors.pin }}</p>
        </section>

        <div class="exact">
          <label class="check">
            <input
              v-model="form.showExactAddress"
              type="checkbox"
              :disabled="!hasPin(form)"
              :aria-describedby="`${uid}-exact`"
              :aria-invalid="errors.showExactAddress ? 'true' : undefined"
            />
            <span>{{ t.provider.locations.showExact }}</span>
          </label>
          <p :id="`${uid}-exact`" class="muted hint">
            {{ t.provider.locations.showExactHint }}
            <template v-if="!hasPin(form)"> {{ t.provider.locations.showExactNeedsPin }}</template>
          </p>
          <p v-if="errors.showExactAddress" class="field-error" role="alert">{{ errors.showExactAddress }}</p>
        </div>

        <fieldset
          class="access"
          tabindex="-1"
          :aria-describedby="errors.accessibility ? `${uid}-access-err` : undefined"
          :aria-invalid="errors.accessibility ? 'true' : undefined"
        >
          <legend>{{ t.provider.locations.accessibility }}</legend>
          <p class="muted">{{ t.provider.locations.accessibilityIntro }}</p>
          <div v-for="k in ACCESSIBILITY_FEATURES" :key="k" class="question" role="radiogroup" :aria-labelledby="`${uid}-${k}`">
            <span :id="`${uid}-${k}`" class="q-label">{{ t.provider.locations.features[k] }}</span>
            <div class="chips">
              <label class="chip"><input v-model="form.accessibility[k]" type="radio" :name="`${uid}-${k}`" value="yes" /><span>{{ t.provider.yes }}</span></label>
              <label class="chip"><input v-model="form.accessibility[k]" type="radio" :name="`${uid}-${k}`" value="no" /><span>{{ t.provider.no }}</span></label>
            </div>
          </div>
          <p v-if="errors.accessibility" :id="`${uid}-access-err`" class="field-error" role="alert">{{ errors.accessibility }}</p>
        </fieldset>

        <FormField :label="t.provider.locations.otherAccessibility" :error="errors.otherAccessibilityText" optional v-slot="f">
          <textarea :id="f.id" v-model="form.otherAccessibilityText" rows="2" :maxlength="LOCATION_LIMITS.otherAccessibility" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>

        <label class="check">
          <input v-model="form.primary" type="checkbox" />
          <span>{{ t.provider.locations.primaryLabel }}</span>
        </label>
      </form>

      <TransitStopsEditor
        v-if="savedLocation"
        :key="savedLocation.id + String(savedLocation.hasCoordinates)"
        :provider-id="providerId"
        :location="savedLocation"
        :find-stops="findStops"
        @notify="(kind, text) => emit('notify', kind, text)"
      />
      <section v-else class="transit-later">
        <h3>{{ t.provider.locations.transit }}</h3>
        <p class="muted">{{ t.provider.locations.transitNeedsSave }}</p>
      </section>

      <!-- Below the transit stops, the last thing on the page; it belongs to the form above through its id -->
      <div class="btn-row actions">
        <button class="btn" type="submit" :form="formId" :disabled="busy" data-test="save-location"><AppIcon name="check" />{{ busy ? t.provider.saving : t.provider.save }}</button>
        <button class="btn quiet" type="button" :disabled="busy" data-test="cancel-location" @click="cancel">{{ t.dialog.cancel }}</button>
      </div>
    </div>
    <UnsavedDialog :guard="unsaved" />
  </section>
</template>

<style scoped>
.location-form { max-width: none; } /* the full panel width (owner 2026-12-24) */
.find { margin-bottom: var(--s2); }
.geo { margin: 0 0 var(--s3); font-weight: var(--fw-label); }
.map-area { margin: var(--s4) 0; }
.location-form form { margin-bottom: 0; }
.map-area h3 { margin-bottom: var(--s1); }
.exact { margin-bottom: var(--s4); }
.exact .check { margin-bottom: var(--s1); }
.hint { margin: 0 0 var(--s2); font-size: var(--fs-small); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 0; }
.access { border: 0; background: var(--field); border-radius: var(--radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s4); min-width: 0; }
.access legend { font-weight: var(--fw-label); padding-inline: var(--s1); float: none; }
.access[aria-invalid='true'] { outline: 1px solid var(--error); }
.question { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); padding: var(--s1) 0; }
.q-label { flex: 1 1 var(--w-col-s); }
.actions { margin-top: var(--s5); }
.transit-later { margin-top: var(--s5); }
</style>
