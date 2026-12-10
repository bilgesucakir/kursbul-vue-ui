<script setup lang="ts">
/**
 * "Yakındaki toplu taşıma": the saved stops of a SAVED location, and stop suggestions around its saved pin (doc 15).
 * Nothing is saved automatically: only the stops the person ticks are sent, one by one, with source OSM.
 * These calls are separate from the location form's "Kaydet".
 */
import { computed, ref } from 'vue'
import { providerApi } from '@/api/providers'
import type { ProviderLocation, TransitStop, TransitSuggestion } from '@/api/types'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ providerId: string; location: ProviderLocation }>()
const emit = defineEmits<{ notify: [kind: 'success' | 'error', text: string]; changed: [stops: TransitStop[]] }>()

const stops = ref<TransitStop[]>([...props.location.transitStops])
const suggestions = ref<TransitSuggestion[] | null>(null)
const radius = ref(0)
const ticked = ref<Set<string>>(new Set())
const busy = ref<'suggest' | 'keep' | 'remove' | null>(null)
const canSuggest = computed(() => props.location.hasCoordinates)

// A computed, so the texts follow a language switch (the template unwraps it).
const L = computed(() => t.provider.locations)
const modeName = (m: string): string => t.provider.locations.modes[m] ?? m

function describe(s: { mode: string; distanceM: number | null; lineRefs: string[]; wheelchair: string }): string {
  const parts = [modeName(s.mode)]
  if (s.distanceM !== null) parts.push(t.provider.locations.transitMeters(s.distanceM))
  if (s.lineRefs.length) parts.push(t.provider.locations.transitLines(s.lineRefs.join(', ')))
  parts.push(t.provider.locations.transitWheelchair[s.wheelchair] ?? '')
  return parts.filter(Boolean).join(', ')
}

async function suggest(): Promise<void> {
  busy.value = 'suggest'
  try {
    const r = await providerApi.transitSuggestions(props.providerId, props.location.id)
    suggestions.value = r.suggestions
    radius.value = r.radiusM
    ticked.value = new Set()
  } catch (e) {
    emit('notify', 'error', errorMessage(e))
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
  const chosen = (suggestions.value ?? []).filter((s) => ticked.value.has(s.osmRef) && !s.alreadyAdded)
  if (!chosen.length) return
  busy.value = 'keep'
  try {
    for (const s of chosen) {
      const saved = await providerApi.addTransitStop(props.providerId, props.location.id, {
        stopName: s.name,
        mode: s.mode,
        lineRefs: s.lineRefs,
        distanceM: s.distanceM,
        wheelchair: s.wheelchair,
        source: 'OSM',
      })
      stops.value = [...stops.value, saved]
      s.alreadyAdded = true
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
      <ul v-else class="rows">
        <li v-for="s in stops" :key="s.id" class="row">
          <span class="grow">
            <strong>{{ s.stopName }}</strong>
            <span class="muted line">{{ describe(s) }}</span>
          </span>
          <button type="button" class="btn quiet small" :disabled="busy !== null" :aria-label="L.transitRemove(s.stopName)" @click="removeStop(s)">
            {{ t.provider.remove }}
          </button>
        </li>
      </ul>

      <p v-if="!canSuggest" class="muted">{{ L.transitNeedsSave }}</p>
      <template v-else>
        <button type="button" class="btn secondary small" :disabled="busy !== null" @click="suggest">
          {{ busy === 'suggest' ? L.transitSuggesting : L.transitSuggest }}
        </button>
        <div v-if="suggestions" class="suggestions">
          <template v-if="suggestions.length">
            <h4 class="sub">{{ L.transitSuggestions(radius) }}</h4>
            <ul class="rows">
              <li v-for="s in suggestions" :key="s.osmRef" class="row">
                <label class="check grow">
                  <input
                    type="checkbox"
                    :checked="s.alreadyAdded || ticked.has(s.osmRef)"
                    :disabled="s.alreadyAdded || busy !== null"
                    :aria-label="L.transitPick(s.name)"
                    @change="toggle(s.osmRef, ($event.target as HTMLInputElement).checked)"
                  />
                  <span>
                    <strong>{{ s.name }}</strong>
                    <span class="muted line">{{ describe(s) }}<template v-if="s.alreadyAdded">, {{ L.transitAlready }}</template></span>
                  </span>
                </label>
              </li>
            </ul>
            <button type="button" class="btn small" :disabled="busy !== null || ticked.size === 0" @click="keep">
              {{ busy === 'keep' ? L.transitKeeping : L.transitKeep }}
            </button>
            <p class="muted">{{ t.provider.attribution }}</p>
          </template>
          <p v-else class="muted">{{ L.transitNoSuggestions }}</p>
        </div>
      </template>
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
</style>
