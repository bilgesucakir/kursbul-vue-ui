<script setup lang="ts">
/** Kurum › Konumlar (docs/tabs/panel-provider.md section 2): the list, the location form and deleting a location. */
import { computed, onMounted, ref, watch } from 'vue'
import { providerApi } from '@/api/providers'
import type { ProviderLocation } from '@/api/types'
import LocationForm from '@/components/panel/LocationForm.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import { planAccess } from '@/panel/planAccess'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { errorMessage, t } from '@/i18n'
import { placeLine } from '@/panel/locationForm'
import { useProviderId } from '@/panel/useProviderId'

const pid = useProviderId()
const { notice, show, clear, focusTitle } = useNotice()

const locations = ref<ProviderLocation[]>([])
const status = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)

/** null = the list; 'new' = an empty form; a location = editing it */
const editing = ref<ProviderLocation | 'new' | null>(null)
const formKey = ref(0)
const toDelete = ref<ProviderLocation | null>(null)
const deleting = ref(false)

async function load(): Promise<void> {
  if (!pid.value) return
  status.value = 'loading'
  try {
    locations.value = await providerApi.locations(pid.value)
    status.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    status.value = 'error'
  }
}
onMounted(load)
watch(pid, () => {
  editing.value = null
  void load()
})

/** "1/2 konum" against the plan limit (Başlangıç), left out when the plan has none. */
const locationLimit = computed(() => planAccess.limit('MAX_LOCATIONS'))

function describe(l: ProviderLocation): string {
  const parts: string[] = []
  if (l.primary) parts.push(t.provider.locations.primary)
  const place = placeLine(l)
  if (place) parts.push(place)
  parts.push(l.showExactAddress ? (l.hasCoordinates ? t.provider.locations.onMap : t.provider.locations.noPin) : t.provider.locations.hidden)
  return parts.join(', ')
}

function openForm(target: ProviderLocation | 'new'): void {
  clear()
  editing.value = target
  formKey.value++
}

async function onSaved(saved: ProviderLocation, created: boolean): Promise<void> {
  if (created && saved.hasCoordinates) {
    // Stay in the form (now editing the saved location) so the nearby stops can be chosen for its pin.
    editing.value = saved
    formKey.value++
    show('success', t.provider.locations.created)
  } else {
    editing.value = null
    show('success', created ? t.provider.locations.createdNoPin : t.provider.locations.saved)
  }
  await load()
  await focusTitle()
}

function onNotify(kind: 'success' | 'error', text: string, reload = false): void {
  show(kind, text, reload)
  if (kind === 'error') document.getElementById('main')?.scrollIntoView?.({ block: 'start' })
}

async function reloadLatest(): Promise<void> {
  editing.value = null
  clear()
  await load()
  await focusTitle()
}

async function confirmDelete(): Promise<void> {
  const target = toDelete.value
  if (!target || !pid.value) return
  deleting.value = true
  clear()
  try {
    await providerApi.deleteLocation(pid.value, target.id)
    show('success', t.provider.locations.deleted)
    toDelete.value = null
    await load()
  } catch (e) {
    toDelete.value = null
    show('error', errorMessage(e)) // for example LOCATION_IN_USE
  } finally {
    deleting.value = false
  }
  await focusTitle()
}

const deleteTitle = computed(() => t.provider.locations.deleteTitle(toDelete.value?.label || t.provider.locations.unnamed))
</script>

<template>
  <PageHeader :title="t.pages.panelLocations">
    <span v-if="locationLimit !== null && status === 'ready'" class="plan-count" data-test="plan-count">{{ t.planCount.locations(locations.length, locationLimit) }}</span>
    <button v-if="editing === null && status === 'ready'" type="button" class="btn" @click="openForm('new')"><AppIcon name="plus" />{{ t.provider.locations.add }}</button>
  </PageHeader>

  <NoticeBar :notice="notice" @reload="reloadLatest" />

  <LocationForm
    v-if="editing !== null && pid"
    :key="formKey"
    :provider-id="pid"
    :location="editing === 'new' ? null : editing"
    @saved="onSaved"
    @cancel="editing = null"
    @notify="onNotify"
  />

  <template v-else>
    <SkeletonRows v-if="status === 'loading'" :rows="3" />
    <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
    <EmptyState v-else-if="locations.length === 0" :title="t.provider.locations.emptyTitle" :text="t.provider.locations.emptyText">
      <button type="button" class="btn" @click="openForm('new')"><AppIcon name="plus" />{{ t.provider.locations.add }}</button>
    </EmptyState>
    <ul v-else class="rows surface" :aria-label="t.provider.locations.listLabel">
      <li v-for="l in locations" :key="l.id" class="row">
        <div class="grow">
          <strong class="name"><span class="tdot tone-eq" aria-hidden="true"></span> {{ l.label || t.provider.locations.unnamed }}</strong>
          <span class="muted line">{{ describe(l) }}</span>
        </div>
        <div class="btn-row">
          <button type="button" class="btn quiet" :aria-label="`${t.provider.edit}: ${l.label || t.provider.locations.unnamed}`" @click="openForm(l)"><AppIcon name="pencil" />{{ t.provider.edit }}</button>
          <button type="button" class="btn quiet rm" :aria-label="`${t.dialog.delete}: ${l.label || t.provider.locations.unnamed}`" @click="toDelete = l"><AppIcon name="x-circle" />{{ t.dialog.delete }}</button>
        </div>
      </li>
    </ul>
  </template>

  <ConfirmDialog
    :open="toDelete !== null"
    :title="deleteTitle"
    :text="t.provider.locations.deleteText"
    :busy="deleting"
    @confirm="confirmDelete"
    @cancel="toDelete = null"
  />
</template>

<style scoped>
.plan-count { display: inline-flex; align-items: center; min-height: var(--s5); padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--surface); color: var(--muted); font-size: var(--fs-small); font-weight: var(--fw-strong); font-variant-numeric: tabular-nums; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); padding: var(--s3); border-radius: var(--radius); }
.row:hover { background: var(--sunk); }
.grow { flex: 1 1 var(--w-col); min-width: 0; }
.name { overflow-wrap: anywhere; }
.line { display: block; font-size: var(--fs-small); }
/* phones: each location is its own card, not rows inside one box (owner, 2026-12-18) */
@media (max-width: 599px) {
  .rows.surface { background: none; padding: 0; gap: var(--s3); }
  .rows.surface > li { background: var(--card-bg); border-radius: var(--card-radius); }
}
</style>
