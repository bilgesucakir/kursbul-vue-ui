<script setup lang="ts">
/**
 * City, district and (optionally) neighbourhood as chained selects, from the reference lists (doc 14).
 * The three ids are v-models; picking a city clears the district, picking a district clears the neighbourhood.
 * `district` tells the parent which district is selected (its centre is the map's starting point).
 */
import { computed, onMounted, ref, watch } from 'vue'
import { referenceApi } from '@/api/reference'
import type { City, District, Neighborhood } from '@/api/types'
import FormField from '@/components/ui/FormField.vue'
import { errorMessage, t } from '@/i18n'

const props = withDefaults(
  defineProps<{
    cityId: number | null
    districtId: number | null
    neighborhoodId?: number | null
    withNeighborhood?: boolean
    districtError?: string | null
    neighborhoodError?: string | null
    cityLabel: string
    districtLabel: string
    neighborhoodLabel?: string
    /** Under the city; under the district once a city is chosen (owner 2026-12-29). */
    hint?: string
  }>(),
  { neighborhoodId: null, withNeighborhood: false, districtError: null, neighborhoodError: null, neighborhoodLabel: '', hint: undefined },
)
const emit = defineEmits<{
  'update:cityId': [id: number | null]
  'update:districtId': [id: number | null]
  'update:neighborhoodId': [id: number | null]
  district: [district: District | null]
  city: [city: City | null]
}>()

const cities = ref<City[]>([])
const districts = ref<District[]>([])
const hoods = ref<Neighborhood[]>([])
const loading = ref(0)
const loadError = ref<string | null>(null)

async function track<T>(work: Promise<T>): Promise<T | null> {
  loading.value++
  try {
    loadError.value = null
    return await work
  } catch (e) {
    loadError.value = errorMessage(e)
    return null
  } finally {
    loading.value--
  }
}

async function loadCities(): Promise<void> {
  cities.value = (await track(referenceApi.cities())) ?? []
}
async function loadDistricts(cityId: number | null): Promise<void> {
  districts.value = []
  if (cityId !== null) districts.value = (await track(referenceApi.districts(cityId))) ?? []
}
async function loadHoods(districtId: number | null): Promise<void> {
  hoods.value = []
  if (props.withNeighborhood && districtId !== null) hoods.value = (await track(referenceApi.neighborhoods(districtId))) ?? []
}

onMounted(loadCities)
watch(() => props.cityId, loadDistricts, { immediate: true })
watch(() => props.districtId, loadHoods, { immediate: true })
watch([cities, () => props.cityId], () => {
  emit('city', cities.value.find((c) => c.id === props.cityId) ?? null)
})
watch([districts, () => props.districtId], () => {
  emit('district', districts.value.find((d) => d.id === props.districtId) ?? null)
})

const city = computed<number | ''>({
  get: () => props.cityId ?? '',
  set: (v) => {
    emit('update:cityId', v === '' ? null : Number(v))
    emit('update:districtId', null)
    emit('update:neighborhoodId', null)
  },
})
const district = computed<number | ''>({
  get: () => props.districtId ?? '',
  set: (v) => {
    emit('update:districtId', v === '' ? null : Number(v))
    emit('update:neighborhoodId', null)
  },
})
const hood = computed<number | ''>({
  get: () => props.neighborhoodId ?? '',
  set: (v) => emit('update:neighborhoodId', v === '' ? null : Number(v)),
})
const busy = computed(() => loading.value > 0)
</script>

<template>
  <div class="area">
    <p v-if="loadError" class="alert error" role="alert">
      {{ loadError }}
      <button type="button" class="btn quiet" @click="loadCities().then(() => loadDistricts(props.cityId))">{{ t.ui.retry }}</button>
    </p>
    <FormField :label="cityLabel" :hint="cityId === null ? hint : undefined" width="short" v-slot="f">
      <select :id="f.id" v-model="city" :aria-busy="busy" :aria-describedby="f.describedby">
        <option value="">{{ busy && !cities.length ? t.provider.loading : t.provider.choose }}</option>
        <option v-for="c in cities" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </FormField>
    <FormField :label="districtLabel" :hint="cityId === null ? undefined : hint" :error="districtError" width="short" v-slot="f">
      <select :id="f.id" v-model="district" :disabled="cityId === null" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
        <option value="">{{ busy && cityId !== null && !districts.length ? t.provider.loading : t.provider.choose }}</option>
        <option v-for="d in districts" :key="d.id" :value="d.id">{{ d.name }}</option>
      </select>
    </FormField>
    <FormField v-if="withNeighborhood" :label="neighborhoodLabel" :error="neighborhoodError" width="short" v-slot="f">
      <select :id="f.id" v-model="hood" :disabled="districtId === null" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
        <option value="">{{ busy && districtId !== null && !hoods.length ? t.provider.loading : t.provider.choose }}</option>
        <option v-for="n in hoods" :key="n.id" :value="n.id">{{ n.name }}</option>
      </select>
    </FormField>
  </div>
</template>

<style scoped>
.area { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0 var(--s4); }
.area > .alert { flex: 1 1 100%; }
</style>
