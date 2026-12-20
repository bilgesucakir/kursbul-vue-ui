<script setup lang="ts">
/**
 * "Yakındaki toplu taşıma": the saved stops of a SAVED location, and stop suggestions around the pin on the map.
 * The suggestions come from the map tiles the location map already loaded (findStops = MapPicker's stopsAround; no request, no line numbers).
 * Nothing is saved automatically: only the stops the person ticks are sent, one by one, with source OSM.
 * These calls are separate from the location form's "Kaydet".
 */
import { computed, ref } from 'vue'
import { providerApi } from '@/api/providers'
import PagerNav from '@/components/ui/PagerNav.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { transitIcon } from '@/components/map/transitIcon'
import type { ProviderLocation, TransitStop } from '@/api/types'
import { sortClosestFirst, sortStopsClosestFirst, stopKey } from '@/components/map/nearbyStops'
import type { NearbyStop, StopsAroundResult } from '@/components/map/nearbyStops'
import { errorMessage, t } from '@/i18n'

const RADIUS_M = 800
const STOPS_PER_PAGE = 5

const props = defineProps<{
  providerId: string
  location: ProviderLocation
  /** The map's stopsAround; null when there is no map component to ask. */
  findStops?: ((radiusM?: number) => Promise<StopsAroundResult>) | null
}>()
const emit = defineEmits<{ notify: [kind: 'success' | 'error', text: string]; changed: [stops: TransitStop[]] }>()

const stops = ref<TransitStop[]>(sortStopsClosestFirst(props.location.transitStops))
const suggestions = ref<NearbyStop[] | null>(null)
const suggestNote = ref('')
const ticked = ref<Set<string>>(new Set())
/** The page of the suggestion list (1-based); the ticks live outside the list, so they stay when the page changes. */
const stopPage = ref(1)
const stopPages = computed(() => Math.ceil((suggestions.value?.length ?? 0) / STOPS_PER_PAGE))
const pageStops = computed(() => (suggestions.value ?? []).slice((stopPage.value - 1) * STOPS_PER_PAGE, stopPage.value * STOPS_PER_PAGE))
const busy = ref<'suggest' | 'keep' | 'remove' | null>(null)
const refOf = (s: NearbyStop): string => stopKey(s.name, s.mode)
const isSaved = (s: NearbyStop): boolean => stops.value.some((x) => stopKey(x.stopName, x.mode) === refOf(s))

// A computed, so the texts follow a language switch (the template unwraps it).
const L = computed(() => t.provider.locations)
const modeName = (m: string): string => t.provider.locations.modes[m] ?? m

/** The small line under a stop's name: lines and wheelchair access (the mode is the icon, the distance is on the right). */
function describe(s: { mode: string; distanceM: number | null; lineRefs?: string[]; wheelchair?: string }): string {
  const parts: string[] = []
  if (s.lineRefs?.length) parts.push(t.provider.locations.transitLines(s.lineRefs.join(', ')))
  parts.push(t.provider.locations.transitWheelchair[s.wheelchair ?? 'UNKNOWN'] ?? '')
  return parts.filter(Boolean).join(', ')
}

async function suggest(): Promise<void> {
  suggestNote.value = ''
  suggestions.value = null
  stopPage.value = 1
  if (!props.findStops) {
    suggestNote.value = L.value.transitMapFailed
    return
  }
  busy.value = 'suggest'
  try {
    const r = await props.findStops(RADIUS_M)
    if (r.ok) {
      suggestions.value = sortClosestFirst(r.stops, (s) => s.name)
      ticked.value = new Set()
    } else {
      suggestNote.value = r.reason === 'no-pin' ? L.value.transitNeedsPin : L.value.transitMapFailed
    }
  } catch {
    suggestNote.value = L.value.transitMapFailed
  } finally {
    busy.value = null
  }
}

function toggle(ref_: string, on: boolean): void {
  const next = new Set(ticked.value)
  if (on) next.add(ref_)
  else next.delete(ref_)
  ticked.value = next
}

async function keep(): Promise<void> {
  const chosen = (suggestions.value ?? []).filter((s) => ticked.value.has(refOf(s)) && !isSaved(s))
  if (!chosen.length) return
  busy.value = 'keep'
  try {
    for (const s of chosen) {
      const saved = await providerApi.addTransitStop(props.providerId, props.location.id, {
        stopName: s.name,
        mode: s.mode,
        lineRefs: [],
        distanceM: s.distanceM,
        wheelchair: 'UNKNOWN',
        source: 'OSM',
      })
      stops.value = sortStopsClosestFirst([...stops.value, saved])
    }
    ticked.value = new Set()
    emit('changed', stops.value)
    emit('notify', 'success', L.value.transitKept)
  } catch (e) {
    emit('changed', stops.value)
    emit('notify', 'error', errorMessage(e))
  } finally {
    busy.value = null
  }
}

async function removeStop(stop: TransitStop): Promise<void> {
  busy.value = 'remove'
  try {
    await providerApi.deleteTransitStop(props.providerId, props.location.id, stop.id)
    stops.value = stops.value.filter((s) => s.id !== stop.id)
    emit('changed', stops.value)
    emit('notify', 'success', L.value.transitRemoved)
  } catch (e) {
    emit('notify', 'error', errorMessage(e))
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <section class="transit" aria-labelledby="transit-title">
    <h3 id="transit-title">{{ L.transit }}</h3>
    <div class="surface">
      <p class="muted">{{ L.transitIntro }}</p>

      <h4 class="sub">{{ L.transitSaved }}</h4>
      <p v-if="!stops.length" class="muted">{{ L.transitNone }}</p>
      <ul v-else class="rows plain">
        <li v-for="s in stops" :key="s.id" class="row">
          <AppIcon :name="transitIcon(s.mode)" :label="modeName(s.mode)" class="mode-icon" />
          <span class="grow">
            <strong>{{ s.stopName }}</strong>
            <span class="muted line">{{ describe(s) }}</span>
          </span>
          <span v-if="s.distanceM !== null" class="muted dist">{{ L.transitMeters(s.distanceM) }}</span>
          <button type="button" class="btn quiet rm" :disabled="busy !== null" :aria-label="L.transitRemove(s.stopName)" @click="removeStop(s)">
            <AppIcon name="x-circle" />{{ t.provider.remove }}
          </button>
        </li>
      </ul>

      <div class="suggest">
        <button type="button" class="btn secondary" :disabled="busy !== null" @click="suggest">
          <AppIcon name="map-pin" />{{ busy === 'suggest' ? L.transitSuggesting : L.transitSuggest }}
        </button>
        <p v-if="suggestNote" class="muted note" role="status" data-test="suggest-note">{{ suggestNote }}</p>
        <div v-if="suggestions" class="suggestions">
          <template v-if="suggestions.length">
            <h4 class="sub">{{ L.transitSuggestions(RADIUS_M) }}</h4>
            <ul class="rows plain">
              <li v-for="s in pageStops" :key="refOf(s)" class="row">
                <label class="check grow">
                  <input
                    type="checkbox"
                    :checked="isSaved(s) || ticked.has(refOf(s))"
                    :disabled="isSaved(s) || busy !== null"
                    :aria-label="L.transitPick(s.name)"
                    @change="toggle(refOf(s), ($event.target as HTMLInputElement).checked)"
                  />
                  <AppIcon :name="transitIcon(s.mode)" :label="modeName(s.mode)" class="mode-icon" />
                  <span class="grow">
                    <strong>{{ s.name }}</strong>
                    <span class="muted line">{{ describe(s) }}<template v-if="isSaved(s)"><template v-if="describe(s)">, </template>{{ L.transitAlready }}</template></span>
                  </span>
                  <span v-if="s.distanceM !== null" class="muted dist">{{ L.transitMeters(s.distanceM) }}</span>
                </label>
              </li>
            </ul>
            <PagerNav v-if="stopPages > 1" v-model:page="stopPage" :total-pages="stopPages" class="stop-pager" />
            <button type="button" class="btn" :disabled="busy !== null || ticked.size === 0" @click="keep">
              <AppIcon name="check" />{{ busy === 'keep' ? L.transitKeeping : L.transitKeep }}
            </button>
          </template>
          <p v-else class="muted">{{ L.transitNoSuggestions }}</p>
          <p class="muted credit" data-test="osm-credit">{{ L.transitCredit }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.transit { margin-top: var(--s5); }
.transit h3 { margin-bottom: var(--s2); }
.sub { font-size: var(--fs-base); margin: var(--s3) 0 var(--s2); }
.rows { list-style: none; margin: 0 0 var(--s3); padding: 0; }
.row { display: flex; align-items: center; gap: var(--s3); padding: var(--s2) var(--s3); border-radius: var(--radius); }
.row:hover { background: var(--sunk); }
.row .check { margin-bottom: 0; }
.grow { flex: 1; min-width: 0; }
.line { display: block; font-size: var(--fs-small); }
.mode-icon { flex: none; }
.dist { flex: none; white-space: nowrap; margin-inline-start: auto; }
.note { margin: var(--s2) 0 0; }
.credit { margin: var(--s4) 0 0; font-size: var(--fs-small); }
.suggestions .rows { margin-bottom: var(--s1); }
.stop-pager { padding: var(--s1) 0 var(--s3); }
</style>
