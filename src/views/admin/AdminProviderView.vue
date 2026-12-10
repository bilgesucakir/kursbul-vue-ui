<script setup lang="ts">
/**
 * One provider (docs/admin-panel.md 3.4): the whole profile, members (no emails), membership and plan, locations with every answer,
 * its courses, counts. Actions: Düzenle (profile, each location), Yayından kaldır / Etkinleştir (the note is shown to the kurum's team),
 * Planı değiştir (required note), Kurumu sil (red, last, the confirm lists what goes with it). Conversations are not shown (owner decision A5).
 * The API logs this view. The profile, locations and service areas come from the kurum's own read routes (an admin may read them); the
 * member list comes from the admin view, so it has no emails.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { adminApi } from '@/api/admin'
import type { AdminCourseItem, AdminImageItem, AdminProviderMember, AdminProviderView, PlanSwitch } from '@/api/adminTypes'
import { providerApi } from '@/api/providers'
import type { Provider, ProviderLocation, ServiceArea } from '@/api/types'
import AdminActionDialog from '@/components/admin/AdminActionDialog.vue'
import DataTable from '@/components/admin/DataTable.vue'
import type { DataColumn } from '@/components/admin/DataTable.vue'
import NoteField from '@/components/admin/NoteField.vue'
import AdminTransitStops from '@/components/admin/records/AdminTransitStops.vue'
import LocationEditForm from '@/components/admin/records/LocationEditForm.vue'
import ProviderEditForm from '@/components/admin/records/ProviderEditForm.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { adminErrorMessage } from '@/admin/errors'
import { noteTooLong } from '@/admin/note'
import { fullName, setNotice, useActionDialog } from '@/admin/records'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDate, formatDateTime, formatPhone } from '@/format'
import { t } from '@/i18n'
import { placeLine } from '@/panel/locationForm'
import { hoursSummaryText } from '@/panel/workingHours'

type Action = 'deactivate' | 'activate' | 'delete'
const COURSE_LIMIT = 50
const IMAGE_LIMIT = 24

const route = useRoute()
const router = useRouter()
const providerId = computed(() => String(route.params.id ?? ''))
const L = computed(() => t.adminRecords.provider)

const view = ref<AdminProviderView | null>(null)
const profile = ref<Provider | null>(null)
const locations = ref<ProviderLocation[] | null>(null)
const areas = ref<ServiceArea[] | null>(null)
const courses = ref<AdminCourseItem[] | null>(null)
const courseTotal = ref(0)
const loading = ref(true)
const loadError = ref<string | null>(null)
const notice = ref<string | null>(null)
const actionError = ref<string | null>(null)
const editingProfile = ref(false)
const editingLocation = ref<string | null>(null)
const editingStops = ref<string | null>(null)
const images = ref<AdminImageItem[] | null>(null)
const imageTotal = ref(0)

usePageTitle(() => view.value?.name || L.value.title)

async function load(quiet = false): Promise<void> {
  if (!quiet) loading.value = true
  loadError.value = null
  const id = providerId.value
  try {
    const [v, p, l, a, c, im] = await Promise.allSettled([
      adminApi.provider(id),
      providerApi.get(id),
      providerApi.locations(id),
      providerApi.serviceAreas(id),
      adminApi.courses({ providerId: id }, 1, COURSE_LIMIT),
      adminApi.images({ providerId: id }, 1, IMAGE_LIMIT),
    ])
    if (v.status === 'rejected') throw v.reason
    view.value = v.value
    profile.value = p.status === 'fulfilled' ? p.value : null
    locations.value = l.status === 'fulfilled' ? l.value : null
    areas.value = a.status === 'fulfilled' ? a.value : null
    courses.value = c.status === 'fulfilled' ? c.value.items : null
    courseTotal.value = c.status === 'fulfilled' ? c.value.totalElements : 0
    images.value = im.status === 'fulfilled' ? im.value.items : null
    imageTotal.value = im.status === 'fulfilled' ? im.value.totalElements : 0
  } catch (e) {
    loadError.value = adminErrorMessage(e)
  } finally {
    loading.value = false
  }
}
onMounted(() => load())
watch(providerId, (id, old) => {
  if (id !== old) void load()
})

// ---- what the page shows
const yn = (v: boolean | null | undefined): string => (v === null || v === undefined ? t.admin.none : v ? t.admin.yes : t.admin.no)
const text = (v: string | number | null | undefined): string => (v === null || v === undefined || v === '' ? t.admin.none : String(v))

const summary = computed(() => {
  const v = view.value
  if (!v) return []
  return [
    [L.value.type, t.provider.types[v.providerType] ?? v.providerType],
    [L.value.active, yn(v.active)],
    [L.value.visible, yn(v.publiclyVisible)],
    [L.value.plan, v.planCode ? (t.provider.membership.planNames[v.planCode] ?? v.planCode) : t.admin.none],
    [L.value.created, formatDateTime(v.createdAt)],
    [L.value.updated, formatDateTime(v.updatedAt)],
  ] as [string, string][]
})

const profileFacts = computed<[string, string][]>(() => {
  const p = profile.value
  if (!p) return []
  const info = t.provider.info
  const approach = p.disabilityApproach ? (info.approaches[p.disabilityApproach] ?? p.disabilityApproach) : null
  return [
    [info.name, text(p.name)],
    [info.description, text(p.description)],
    [t.provider.hours.days, p.workingHours ? hoursSummaryText(p.workingHours) : t.admin.none],
    [info.workingHoursNote, text(p.workingHoursText)],
    [info.activities, text(p.activitiesText)],
    [info.ageMin, text(p.ageMin)],
    [info.ageMax, text(p.ageMax)],
    [info.athletes, text(p.activeAthleteCount)],
    [info.phone, p.phone ? formatPhone(p.phone) : t.admin.none],
    [info.email, text(p.email)],
    [info.website, text(p.website)],
    ...Object.entries(info.socialKeys).map(([k, label]) => [label, text(p.socialLinks?.[k])] as [string, string]),
    [info.works, yn(p.worksWithDisabilities)],
    [info.approach, text(approach)],
    [info.disabilityTypes, p.disabilityTypes.length ? p.disabilityTypes.map((x) => info.disabilityTypeLabels[x] ?? x).join(', ') : t.admin.none],
    [info.disabilityOther, text(p.disabilityOtherText)],
    [info.staffExperience, text(p.staffExperienceText)],
    [info.disabilityNotes, text(p.disabilityNotes)],
    [info.keyPeople, p.keyPeople.length ? p.keyPeople.map((k) => [k.name, k.title].filter(Boolean).join(' – ')).join('; ') : t.admin.none],
    [info.summaryEmail, yn(p.monthlySummaryEmail)],
    [info.serviceAreas, areas.value ? (areas.value.length ? areas.value.map((a) => `${a.districtName}, ${a.cityName}`).join('; ') : t.admin.none) : t.admin.none],
  ]
})

function locationFacts(l: ProviderLocation): [string, string][] {
  const loc = t.provider.locations
  return [
    [loc.name, text(l.label)],
    [loc.neighborhood, text(placeLine(l) + (l.cityName ? `, ${l.cityName}` : ''))],
    [loc.address, text(l.addressLine)],
    [loc.primaryLabel, yn(l.primary)],
    [loc.showExact, yn(l.showExactAddress)],
    [loc.pinLabel, yn(l.hasCoordinates)],
    ...Object.entries(loc.features).map(([k, label]) => [label, yn((l.accessibility as Record<string, boolean | undefined>)[k])] as [string, string]),
    [loc.otherAccessibility, text(l.otherAccessibilityText)],
    [loc.transit, l.transitStops.length ? l.transitStops.map((s) => `${s.stopName} (${loc.modes[s.mode] ?? s.mode})`).join('; ') : t.admin.none],
    [L.value.photos, String(l.photos.length)],
  ]
}

const memberCols = computed<DataColumn[]>(() => [
  { key: 'name', label: L.value.cols.name },
  { key: 'role', label: L.value.cols.role },
  { key: 'accountStatus', label: L.value.cols.status },
  { key: 'joinedAt', label: L.value.cols.joined },
])
const courseCols = computed<DataColumn[]>(() => [
  { key: 'name', label: L.value.cols.course },
  { key: 'type', label: L.value.cols.courseType },
  { key: 'status', label: L.value.cols.status },
  { key: 'onAdminHold', label: L.value.cols.hold },
])

async function profileSaved(p: Provider): Promise<void> {
  editingProfile.value = false
  notice.value = L.value.saved
  profile.value = p
  await load(true)
}
async function stopsSaved(): Promise<void> {
  editingStops.value = null
  notice.value = L.value.transit.saved
  await load(true)
}
async function locationSaved(): Promise<void> {
  editingLocation.value = null
  notice.value = L.value.locationSaved
  await load(true)
}

// ---- deactivate, activate, delete
const dlg = useActionDialog<Action>()
const dialog = computed(() => {
  const n = view.value?.name ?? ''
  const v = view.value
  switch (dlg.pending.value) {
    case 'deactivate':
      return { title: L.value.dialog.deactivateTitle(n), text: L.value.dialog.deactivateText, confirm: L.value.dialog.confirmDeactivate, undoable: true, team: true }
    case 'activate':
      return { title: L.value.dialog.activateTitle(n), text: L.value.dialog.activateText, confirm: L.value.dialog.confirmActivate, undoable: true, team: true }
    case 'delete':
      return {
        title: L.value.dialog.deleteTitle(n),
        text: L.value.dialog.deleteText(courseTotal.value, locations.value?.length ?? null, v?.members.length ?? 0),
        confirm: L.value.dialog.confirmDelete,
        undoable: false,
        team: false,
      }
    default:
      return { title: '', text: '', confirm: '', undoable: true, team: false }
  }
})

async function confirm(note: string): Promise<void> {
  let deleted = false
  const ok = await dlg.confirm(note, async (action, n) => {
    actionError.value = null
    if (action === 'delete') {
      await adminApi.deleteProvider(providerId.value, n)
      setNotice(L.value.deleted(view.value?.name ?? ''))
      deleted = true
      return
    }
    if (action === 'deactivate') await adminApi.deactivateProvider(providerId.value, n)
    else await adminApi.activateProvider(providerId.value, n)
    notice.value = action === 'deactivate' ? L.value.deactivated : L.value.activated
    await load(true)
  })
  if (ok && deleted) await router.push('/admin/providers')
}

// ---- plan
const PLANS: PlanSwitch[] = ['STARTER', 'PRO']
const planOpen = ref(false)
const plan = ref<PlanSwitch>('STARTER')
const planNote = ref('')
const planNoteError = ref<string | null>(null)
const planBusy = ref(false)
function openPlan(): void {
  const current = view.value?.membership.planCode
  plan.value = current === 'PRO' ? 'STARTER' : 'PRO'
  planNote.value = ''
  planNoteError.value = null
  planOpen.value = true
}
async function changePlan(): Promise<void> {
  if (planBusy.value) return
  planNoteError.value = !planNote.value.trim() ? t.adminRecords.noteRequired : noteTooLong(planNote.value) ? t.admin.note.tooLong(500) : null
  if (planNoteError.value) return
  planBusy.value = true
  actionError.value = null
  try {
    await adminApi.changePlan(providerId.value, plan.value, planNote.value.trim())
    planOpen.value = false
    notice.value = L.value.planChanged
    await load(true)
  } catch (e) {
    actionError.value = adminErrorMessage(e)
  } finally {
    planBusy.value = false
  }
}
</script>

<template>
  <p><RouterLink to="/admin/providers">{{ L.backToList }}</RouterLink></p>
  <SkeletonRows v-if="loading" :rows="6" />
  <ErrorState v-else-if="loadError" :message="loadError" @retry="load()" />
  <template v-else-if="view">
    <h1>{{ view.name }}</h1>
    <PageMessage kind="success" :message="notice" />
    <PageMessage kind="error" :message="actionError" />
    <p class="muted" data-test="logged">{{ t.admin.logged }}</p>

    <section class="block" aria-labelledby="prov-summary">
      <h2 id="prov-summary">{{ L.summary }}</h2>
      <div class="surface">
        <dl class="facts">
          <div v-for="[k, v] in summary" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></div>
        </dl>
        <p class="links">
          <RouterLink :to="{ path: '/admin/courses', query: { providerId: view.id } }">{{ L.coursesLink }}</RouterLink>
          <RouterLink :to="{ path: '/admin/activity', query: { providerId: view.id } }" data-test="link-activity">{{ L.activityLink }}</RouterLink>
        </p>
      </div>
    </section>

    <ProviderEditForm v-if="editingProfile && profile" :provider="profile" @saved="profileSaved" @cancel="editingProfile = false" />
    <section class="block" v-else aria-labelledby="prov-profile">
      <h2 id="prov-profile">{{ L.profile }}</h2>
      <div class="surface">
        <p v-if="!profile" class="muted">{{ L.profileFailed }}</p>
        <template v-else>
          <div v-if="profile.logo || profile.cover" class="pics">
            <img v-if="profile.logo" :src="profile.logo.urls.small" :alt="t.provider.info.logo" class="logo" decoding="async" />
            <img v-if="profile.cover" :src="profile.cover.urls.medium" :alt="t.provider.info.cover" class="cover" decoding="async" />
          </div>
          <dl class="facts">
            <div v-for="[k, v] in profileFacts" :key="k"><dt>{{ k }}</dt><dd class="text">{{ v }}</dd></div>
          </dl>
        </template>
      </div>
    </section>

    <section class="block" aria-labelledby="prov-members">
      <h2 id="prov-members">{{ L.members }}</h2>
      <div class="surface">
        <p v-if="view.members.length === 0" class="muted">{{ L.noMembers }}</p>
        <DataTable
          v-else
          :columns="memberCols"
          :rows="view.members"
          :row-key="(r: AdminProviderMember) => r.accountId"
          :first-to="(r: AdminProviderMember) => `/admin/accounts/${r.accountId}`"
          :caption="L.members"
        >
          <template #cell-name="{ row }">{{ fullName(row as AdminProviderMember) }}</template>
          <template #cell-role="{ row }">{{ t.provider.roles[(row as AdminProviderMember).role] ?? (row as AdminProviderMember).role }}</template>
          <template #cell-accountStatus="{ row }">{{ t.admin.overview.statuses[(row as AdminProviderMember).accountStatus] ?? (row as AdminProviderMember).accountStatus }}</template>
          <template #cell-joinedAt="{ row }">{{ formatDate((row as AdminProviderMember).joinedAt) }}</template>
        </DataTable>
      </div>
    </section>

    <section class="block" aria-labelledby="prov-membership">
      <h2 id="prov-membership">{{ L.membership }}</h2>
      <div class="surface">
        <dl class="facts">
          <div><dt>{{ t.provider.membership.state }}</dt><dd>{{ t.provider.membership.states[view.membership.state] ?? view.membership.state }}</dd></div>
          <div><dt>{{ t.provider.membership.plan }}</dt><dd>{{ view.membership.planCode ? (t.provider.membership.planNames[view.membership.planCode] ?? view.membership.planCode) : t.admin.none }}</dd></div>
          <div><dt>{{ L.freeUntil }}</dt><dd>{{ view.membership.freePeriodEndsAt ? formatDate(view.membership.freePeriodEndsAt) : t.admin.none }}</dd></div>
          <div><dt>{{ L.expires }}</dt><dd>{{ view.membership.expiresAt ? formatDate(view.membership.expiresAt) : t.admin.none }}</dd></div>
          <div><dt>{{ L.source }}</dt><dd>{{ view.membership.source ? L.sources[view.membership.source] : t.admin.none }}</dd></div>
          <div><dt>{{ L.autoRenew }}</dt><dd>{{ yn(view.membership.autoRenew) }}</dd></div>
        </dl>
      </div>
    </section>

    <section class="block" aria-labelledby="prov-locations">
      <h2 id="prov-locations">{{ L.locations }}</h2>
      <div class="surface">
        <p v-if="locations === null" class="muted">{{ L.locationsFailed }}</p>
        <p v-else-if="locations.length === 0" class="muted">{{ L.noLocations }}</p>
        <div v-for="l in locations ?? []" :key="l.id" class="loc" data-test="location">
          <h3>{{ l.label || t.provider.locations.unnamed }}</h3>
          <LocationEditForm v-if="editingLocation === l.id" :provider-id="view.id" :location="l" @saved="locationSaved" @cancel="editingLocation = null" />
          <template v-else>
            <dl class="facts">
              <div v-for="[k, v] in locationFacts(l)" :key="k"><dt>{{ k }}</dt><dd class="text">{{ v }}</dd></div>
            </dl>
            <AdminTransitStops v-if="editingStops === l.id" :provider-id="view.id" :location="l" @saved="stopsSaved" @cancel="editingStops = null" />
            <div v-else class="btn-row">
              <button type="button" class="btn secondary small" data-test="edit-location" @click="editingLocation = l.id">{{ L.editLocation }}</button>
              <button type="button" class="btn secondary small" data-test="edit-stops" @click="editingStops = l.id">{{ L.transit.edit }}</button>
            </div>
          </template>
        </div>
      </div>
    </section>

    <section class="block" aria-labelledby="prov-pictures" data-test="pictures">
      <h2 id="prov-pictures">{{ L.pictures }}</h2>
      <div class="surface">
        <p class="muted">{{ L.picturesHint }}</p>
        <p v-if="images === null" class="muted">{{ L.picturesFailed }}</p>
        <p v-else-if="images.length === 0" class="muted">{{ L.picturesNone }}</p>
        <ul v-else class="thumbs">
          <li v-for="im in images" :key="im.id">
            <img :src="im.image.urls.small" :alt="t.adminCatalog.images.kinds[im.kind] ?? im.kind" loading="lazy" decoding="async" />
            <span class="muted">{{ t.adminCatalog.images.kinds[im.kind] ?? im.kind }}</span>
          </li>
        </ul>
        <p v-if="imageTotal > IMAGE_LIMIT" class="muted">{{ L.picturesMore(IMAGE_LIMIT) }}</p>
        <p class="links"><RouterLink :to="{ path: '/admin/images', query: { providerId: view.id } }" data-test="link-images">{{ L.picturesLink }}</RouterLink></p>
      </div>
    </section>

    <section class="block" aria-labelledby="prov-courses">
      <h2 id="prov-courses">{{ L.courses }}</h2>
      <div class="surface">
        <p class="muted">{{ L.courseCount(courseTotal) }}</p>
        <p v-if="courses === null" class="muted">{{ L.coursesFailed }}</p>
        <DataTable
          v-else-if="courses.length"
          :columns="courseCols"
          :rows="courses"
          :row-key="(r: AdminCourseItem) => r.id"
          :first-to="(r: AdminCourseItem) => `/admin/courses/${r.id}`"
          :caption="L.courses"
        >
          <template #cell-type="{ row }">{{ t.courses.types[(row as AdminCourseItem).type] ?? (row as AdminCourseItem).type }}</template>
          <template #cell-status="{ row }">{{ t.admin.reports.courseStatuses[(row as AdminCourseItem).status] ?? (row as AdminCourseItem).status }}</template>
          <template #cell-onAdminHold="{ row }">{{ yn((row as AdminCourseItem).onAdminHold) }}</template>
        </DataTable>
        <p v-if="courseTotal > COURSE_LIMIT" class="muted">
          {{ L.firstCourses(COURSE_LIMIT) }}
          <RouterLink :to="{ path: '/admin/courses', query: { providerId: view.id } }">{{ L.coursesLink }}</RouterLink>
        </p>
      </div>
    </section>

    <p class="muted">{{ L.noMessages }}</p>

    <template v-if="!editingProfile && editingLocation === null">
      <h2>{{ L.actions }}</h2>
      <form class="block plan" v-if="planOpen" novalidate @submit.prevent="changePlan">
        <h3>{{ L.planTitle }}</h3>
        <div class="surface">
          <p class="muted">{{ L.planHint }}</p>
          <FormField :label="t.provider.membership.plan" width="short" v-slot="f">
            <select :id="f.id" v-model="plan" data-test="plan-select">
              <option v-for="p in PLANS" :key="p" :value="p">{{ t.provider.membership.planNames[p] }}</option>
            </select>
          </FormField>
          <NoteField v-model="planNote" :optional="false" team />
          <p v-if="planNoteError" class="field-error" role="alert" data-test="note-error">{{ planNoteError }}</p>
          <div class="btn-row">
            <button type="submit" class="btn" :disabled="planBusy" data-test="plan-save">{{ planBusy ? t.provider.saving : L.planSave }}</button>
            <button type="button" class="btn quiet" :disabled="planBusy" @click="planOpen = false">{{ t.provider.cancel }}</button>
          </div>
        </div>
      </form>
      <div class="btn-row">
        <button type="button" class="btn secondary" data-test="edit" :disabled="!profile" @click="editingProfile = true">{{ L.edit }}</button>
        <button v-if="view.active" type="button" class="btn danger" data-test="deactivate" @click="dlg.ask('deactivate')">{{ L.deactivate }}</button>
        <button v-else type="button" class="btn secondary" data-test="activate" @click="dlg.ask('activate')">{{ L.activate }}</button>
        <button type="button" class="btn secondary" data-test="plan" @click="openPlan">{{ L.changePlan }}</button>
        <button type="button" class="btn danger" data-test="delete" @click="dlg.ask('delete')">{{ L.delete }}</button>
      </div>
    </template>
  </template>

  <AdminActionDialog
    :open="dlg.open.value"
    :title="dialog.title"
    :text="dialog.text"
    :confirm-label="dlg.busy.value ? L.dialog.working : dialog.confirm"
    :busy="dlg.busy.value"
    :undoable="dialog.undoable"
    :team="dialog.team"
    :error="dlg.error.value"
    @confirm="confirm"
    @cancel="dlg.cancel"
  />
</template>

<style scoped>
h2 { margin-top: var(--s6); }
.block { margin-top: var(--s4); }
.block > .surface { padding: var(--s4); }
.block h2 { margin-top: 0; font-size: 1.125rem; }
.facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--w-field-short), 1fr)); gap: var(--s3) var(--s5); margin: 0 0 var(--s3); }
.facts dt { font-size: var(--fs-small); color: var(--faint); font-weight: var(--fw-label); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.text { white-space: pre-wrap; }
.links { display: flex; flex-wrap: wrap; gap: var(--s4); margin: var(--s3) 0 0; }
.pics { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--s3); margin-bottom: var(--s3); }
.logo { width: var(--w-thumb); height: auto; border-radius: var(--radius); }
.cover { max-width: 100%; width: 24rem; height: auto; border-radius: var(--radius); }
.thumbs { list-style: none; margin: 0 0 var(--s3); padding: 0; display: flex; flex-wrap: wrap; gap: var(--s3); }
.thumbs li { display: grid; gap: var(--s1); justify-items: start; }
.thumbs img { width: var(--w-thumb); height: auto; border-radius: var(--radius); }
.loc { margin-top: var(--s4); }
.loc h3 { font-size: 1rem; color: var(--muted); margin: 0 0 var(--s2); }
.plan { max-width: var(--w-form); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
