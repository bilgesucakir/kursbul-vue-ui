<script setup lang="ts">
/**
 * Hizmet bölgeleri: the districts an individual teacher who visits homes serves (doc 15 service areas).
 * Saved on its own (`PUT .../service-areas` replaces the whole list), not with the main form.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { onMounted, ref } from 'vue'
import { providerApi } from '@/api/providers'
import type { City, District, ServiceArea } from '@/api/types'
import AreaSelect from '@/components/panel/AreaSelect.vue'
import { errorMessage, t } from '@/i18n'

const MAX = 50
const props = defineProps<{ providerId: string }>()
const emit = defineEmits<{ notify: [kind: 'success' | 'error', text: string] }>()

const areas = ref<ServiceArea[]>([])
const loaded = ref(false)
const loadError = ref<string | null>(null)
const busy = ref(false)

const cityId = ref<number | null>(null)
const districtId = ref<number | null>(null)
const city = ref<City | null>(null)
const district = ref<District | null>(null)
const addError = ref<string | null>(null)

async function load(): Promise<void> {
  loadError.value = null
  try {
    areas.value = await providerApi.serviceAreas(props.providerId)
    loaded.value = true
  } catch (e) {
    loadError.value = errorMessage(e)
  }
}
onMounted(load)

function add(): void {
  addError.value = null
  if (!city.value || !district.value) {
    addError.value = t.validation.districtRequired
    return
  }
  if (areas.value.some((a) => a.districtId === district.value?.id)) return
  if (areas.value.length >= MAX) {
    addError.value = t.provider.info.serviceAreasMax
    return
  }
  areas.value = [
    ...areas.value,
    { districtId: district.value.id, districtName: district.value.name, cityId: city.value.id, cityName: city.value.name },
  ]
  districtId.value = null
}

function removeArea(id: number): void {
  areas.value = areas.value.filter((a) => a.districtId !== id)
}

async function save(): Promise<void> {
  busy.value = true
  try {
    areas.value = await providerApi.setServiceAreas(props.providerId, areas.value.map((a) => a.districtId))
    emit('notify', 'success', t.provider.info.serviceAreasSaved)
  } catch (e) {
    emit('notify', 'error', errorMessage(e))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="areas-title" class="areas">
    <h2 id="areas-title">{{ t.provider.info.serviceAreas }}</h2>
    <div class="surface">
      <p class="muted">{{ t.provider.info.serviceAreasIntro }}</p>

      <p v-if="loadError" class="alert error" role="alert">
        {{ loadError }}
        <button type="button" class="btn quiet" @click="load">{{ t.ui.retry }}</button>
      </p>
      <template v-else-if="loaded">
        <p v-if="!areas.length" class="muted">{{ t.provider.info.serviceAreasEmpty }}</p>
        <ul v-else class="rows">
          <li v-for="a in areas" :key="a.districtId" class="row">
            <span class="grow">{{ a.districtName }}, {{ a.cityName }}</span>
            <button type="button" class="btn quiet rm" :aria-label="t.provider.info.serviceAreaRemove(a.districtName)" @click="removeArea(a.districtId)">
              <AppIcon name="x-circle" />{{ t.provider.remove }}
            </button>
          </li>
        </ul>

        <AreaSelect
          v-model:city-id="cityId"
          v-model:district-id="districtId"
          :city-label="t.provider.info.city"
          :district-label="t.provider.info.district"
          :district-error="addError"
          @city="city = $event"
          @district="district = $event"
        />
        <div class="btn-row">
          <button type="button" class="btn secondary" @click="add"><AppIcon name="plus" />{{ t.provider.info.serviceAreasAdd }}</button>
          <button type="button" class="btn" :disabled="busy" @click="save"><AppIcon name="check" />{{ busy ? t.provider.saving : t.provider.info.serviceAreasSave }}</button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.areas { margin-top: var(--s5); max-width: var(--w-form); }
.rows { margin: 0 0 var(--s4); }
.row { display: flex; align-items: center; gap: var(--s3); padding: var(--s2) var(--s3); border-radius: var(--radius); }
.row:hover { background: var(--sunk); }
.grow { flex: 1; }
</style>
