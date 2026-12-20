<script setup lang="ts">
/**
 * Transit stops of one location, edited by the admin (docs/admin-panel.md 3.4). The admin API has no suggestions route, so stops are
 * removed or typed in by hand; "Durakları kaydet" sends the whole new list with a required note:
 * `PUT /admin/providers/{id}/locations/{locationId}/transit-stops` `{note, stops}` (the kurum's own TransitStopRequest per stop).
 * The kurum's team sees the note.
 */
import { computed, reactive, ref } from 'vue'
import { adminApi } from '@/api/admin'
import type { ProviderLocation, TransitMode, TransitStopRequest, Wheelchair } from '@/api/types'
import { sortStopsClosestFirst } from '@/components/map/nearbyStops'
import NoteField from '@/components/admin/NoteField.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { adminErrorMessage } from '@/admin/errors'
import { noteTooLong } from '@/admin/note'
import { t } from '@/i18n'

const props = defineProps<{ providerId: string; location: ProviderLocation }>()
const emit = defineEmits<{ saved: []; cancel: [] }>()

const MODES: TransitMode[] = ['METRO', 'TRAM', 'BUS', 'TRAIN', 'FERRY', 'OTHER']
const WHEELCHAIR: Wheelchair[] = ['UNKNOWN', 'YES', 'NO']
const MAX_LINES = 10

const L = computed(() => t.adminRecords.provider.transit)

// GTFS stops are not accepted by the API as a source (INVALID_TRANSIT_SOURCE): they go back as OSM.
const stops = ref<TransitStopRequest[]>(
  sortStopsClosestFirst(props.location.transitStops).map((s) => ({
    stopName: s.stopName,
    mode: s.mode,
    lineRefs: [...s.lineRefs],
    distanceM: s.distanceM,
    wheelchair: s.wheelchair,
    source: s.source === 'MANUAL' ? 'MANUAL' : 'OSM',
  })),
)
const draft = reactive({ stopName: '', mode: 'BUS' as TransitMode, lines: '', distance: '', wheelchair: 'UNKNOWN' as Wheelchair })
const errors = ref<Record<string, string>>({})
const note = ref('')
const noteError = ref<string | null>(null)
const message = ref<string | null>(null)
const busy = ref(false)

function addStop(): void {
  const e: Record<string, string> = {}
  const lines = draft.lines.split(',').map((x) => x.trim()).filter(Boolean)
  if (!draft.stopName.trim()) e.stopName = L.value.nameRequired
  if (draft.distance.trim() && (!/^\d+$/.test(draft.distance.trim()) || Number(draft.distance) > 100000)) e.distance = L.value.distanceInvalid
  if (lines.length > MAX_LINES || lines.some((x) => x.length > 20)) e.lines = L.value.linesInvalid
  errors.value = e
  if (Object.keys(e).length) return
  stops.value = sortStopsClosestFirst([
    ...stops.value,
    {
      stopName: draft.stopName.trim(),
      mode: draft.mode,
      lineRefs: lines,
      distanceM: draft.distance.trim() ? Number(draft.distance) : null,
      wheelchair: draft.wheelchair,
      source: 'MANUAL',
    },
  ])
  draft.stopName = ''
  draft.lines = ''
  draft.distance = ''
  draft.wheelchair = 'UNKNOWN'
}

function describe(s: TransitStopRequest): string {
  const parts = [t.provider.locations.modes[s.mode] ?? s.mode]
  if (s.distanceM !== null && s.distanceM !== undefined) parts.push(t.provider.locations.transitMeters(s.distanceM))
  if (s.lineRefs.length) parts.push(t.provider.locations.transitLines(s.lineRefs.join(', ')))
  parts.push(t.provider.locations.transitWheelchair[s.wheelchair] ?? '')
  return parts.filter(Boolean).join(', ')
}

async function save(): Promise<void> {
  if (busy.value) return
  message.value = null
  noteError.value = !note.value.trim() ? t.adminRecords.noteRequired : noteTooLong(note.value) ? t.admin.note.tooLong(500) : null
  if (noteError.value) return
  busy.value = true
  try {
    await adminApi.replaceTransitStops(props.providerId, props.location.id, { note: note.value.trim(), stops: stops.value })
    emit('saved')
  } catch (e) {
    message.value = adminErrorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="surface edit" novalidate :aria-label="L.title" data-test="transit-form" @submit.prevent="save">
    <h4>{{ L.title }}</h4>
    <p class="muted">{{ L.hint }}</p>
    <p v-if="!stops.length" class="muted">{{ L.none }}</p>
    <ul v-else class="rows plain">
      <li v-for="(s, i) in stops" :key="i" class="row" data-test="transit-row">
        <span class="grow">
          <strong>{{ s.stopName }}</strong>
          <span class="muted line">{{ describe(s) }}</span>
        </span>
        <button type="button" class="btn quiet" :aria-label="L.remove(s.stopName)" data-test="transit-remove" @click="stops.splice(i, 1)">{{ t.provider.remove }}</button>
      </li>
    </ul>

    <h5 class="sub">{{ L.addTitle }}</h5>
    <FormField :label="L.stopName" :error="errors.stopName" v-slot="f">
      <input :id="f.id" v-model="draft.stopName" type="text" maxlength="150" data-test="stop-name" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="L.mode" width="short" v-slot="f">
      <select :id="f.id" v-model="draft.mode" data-test="stop-mode">
        <option v-for="m in MODES" :key="m" :value="m">{{ t.provider.locations.modes[m] }}</option>
      </select>
    </FormField>
    <FormField :label="L.lines" :error="errors.lines" optional v-slot="f">
      <input :id="f.id" v-model="draft.lines" type="text" data-test="stop-lines" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      <p class="muted">{{ L.linesHint }}</p>
    </FormField>
    <FormField :label="L.distance" :error="errors.distance" optional width="num" v-slot="f">
      <input :id="f.id" v-model="draft.distance" type="text" inputmode="numeric" maxlength="6" data-test="stop-distance" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="L.wheelchair" width="short" v-slot="f">
      <select :id="f.id" v-model="draft.wheelchair">
        <option v-for="w in WHEELCHAIR" :key="w" :value="w">{{ t.provider.locations.transitWheelchair[w] }}</option>
      </select>
    </FormField>
    <button type="button" class="btn secondary" data-test="stop-add" @click="addStop">{{ L.add }}</button>

    <NoteField v-model="note" :optional="false" team />
    <p v-if="noteError" class="field-error" role="alert" data-test="note-error">{{ noteError }}</p>
    <PageMessage kind="error" :message="message" />
    <div class="btn-row">
      <button type="submit" class="btn" :disabled="busy" data-test="transit-save">{{ busy ? t.provider.saving : L.save }}</button>
      <button type="button" class="btn quiet" :disabled="busy" @click="emit('cancel')">{{ t.provider.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.edit { padding: var(--s4); max-width: var(--w-form); margin-top: var(--s3); background: var(--sunk); }
.edit h4 { margin-top: 0; }
.sub { font-size: var(--fs-text); color: var(--muted); margin: var(--s4) 0 var(--s2); }
.rows { list-style: none; margin: 0 0 var(--s3); padding: 0; }
.row { display: flex; align-items: center; gap: var(--s3); padding: var(--s2) 0; }
.grow { flex: 1; min-width: 0; }
.line { display: block; font-size: var(--fs-small); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
