<script setup lang="ts">
/** Kurum › Bilgiler (docs/tabs/panel-provider.md section 1): the kurum's own details, pictures and service areas. */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import { providerApi } from '@/api/providers'
import type { ImageResponse, Provider } from '@/api/types'
import ImageUpload from '@/components/panel/ImageUpload.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import ServiceAreasSection from '@/components/panel/ServiceAreasSection.vue'
import WorkingHoursPicker from '@/components/panel/WorkingHoursPicker.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import UnsavedDialog from '@/components/ui/UnsavedDialog.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { useNotice } from '@/composables/useNotice'
import { useUnsavedGuard } from '@/composables/useUnsavedGuard'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { canChangeSummaryEmail } from '@/panel/permissions'
import {
  allowsKeyPeople,
  DISABILITY_APPROACHES,
  DISABILITY_TYPES,
  emptyKeyPerson,
  emptyProviderForm,
  fieldForProviderErrorCode,
  formToRequest,
  LIMITS,
  PROVIDER_TYPES,
  providerToForm,
  SOCIAL_KEYS,
  validateProvider,
} from '@/panel/providerForm'
import { planAccess } from '@/panel/planAccess'
import type { ProviderErrors } from '@/panel/providerForm'
import { useProviderId } from '@/panel/useProviderId'

/** The form shows these; "other" stays in the form data (read from the API, sent back as it was) but has no field. */
const SHOWN_SOCIAL_KEYS = SOCIAL_KEYS.filter((k) => k !== 'other')

const pid = useProviderId()
const { notice, show, clear, focusTitle, focusFirstError } = useNotice()

// After creating the kurum or accepting an invitation the person lands here with a message.
const flash = takeFlash()
if (flash) show('success', flashText(flash))

const provider = ref<Provider | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const form = reactive(emptyProviderForm())
const errors = ref<ProviderErrors>({})
const busy = ref(false)
const imageBusy = ref(false)
const formEl = ref<HTMLFormElement | null>(null)

/** What would be sent, so a field that is only shown differently does not count as a change. */
const snapshot = (): string => JSON.stringify(formToRequest(form, { role: role.value }))
const baseline = ref('')
const unsaved = useUnsavedGuard(() => status.value === 'ready' && snapshot() !== baseline.value)

function fill(p: Provider): void {
  provider.value = p
  Object.assign(form, providerToForm(p))
  baseline.value = snapshot()
}

async function load(): Promise<void> {
  if (!pid.value) return
  status.value = 'loading'
  try {
    fill(await providerApi.get(pid.value))
    status.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    status.value = 'error'
  }
}
onMounted(load)
watch(pid, load)

const role = computed(() => provider.value?.myRole ?? currentProvider.role.value)
const ownerCanChangeSummary = computed(() => canChangeSummaryEmail(role.value))
/** The monthly summary e-mail is part of "PDF rapor ve aylık özet e-postası": not in Başlangıç (planFeatures REPORT_PDF). */
const summaryHidden = computed(() => planAccess.hides('REPORT_PDF'))
const showKeyPeople = computed(() => allowsKeyPeople(form.providerType))
const publicPath = computed(() => (provider.value ? `/providers/${encodeURIComponent(provider.value.id)}` : '#'))
const missingText = computed(() =>
  (provider.value?.completeness.missing ?? []).map((m) => t.provider.info.missing[m] ?? '').filter(Boolean),
)

async function submit(): Promise<void> {
  const p = provider.value
  if (!p) return
  clear()
  errors.value = validateProvider(form)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirstError(formEl.value)
    return
  }
  busy.value = true
  try {
    const saved = await providerApi.update(p.id, formToRequest(form, { version: p.version, role: role.value }))
    fill(saved)
    currentProvider.setName(saved.id, saved.name)
    show('success', t.provider.info.saved)
    await focusTitle()
  } catch (e) {
    const field = e instanceof ApiError ? fieldForProviderErrorCode(e.code) : null
    if (field) {
      errors.value = { [field]: errorMessage(e) }
      show('error', t.validation.fixFields)
      await focusFirstError(formEl.value)
    } else {
      show('error', errorMessage(e), e instanceof ApiError && e.code === 'STALE_VERSION')
      await focusTitle()
    }
  } finally {
    busy.value = false
  }
}

async function uploadLogo(file: File): Promise<void> {
  const p = provider.value
  if (!p) return
  clear()
  imageBusy.value = true
  try {
    const image: ImageResponse = await providerApi.uploadLogo(p.id, file)
    p.logo = image
    currentProvider.setLogo(p.id, image)
    show('success', t.provider.info.imageSaved(t.provider.info.logo))
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    imageBusy.value = false
  }
  await focusTitle()
}

async function removeLogo(): Promise<void> {
  const p = provider.value
  if (!p) return
  clear()
  imageBusy.value = true
  try {
    await providerApi.deleteLogo(p.id)
    p.logo = null
    currentProvider.setLogo(p.id, null)
    show('success', t.provider.info.imageRemoved(t.provider.info.logo))
  } catch (e) {
    show('error', errorMessage(e))
  } finally {
    imageBusy.value = false
  }
  await focusTitle()
}

function toggleType(type: (typeof DISABILITY_TYPES)[number], on: boolean): void {
  form.disabilityTypes = on ? [...form.disabilityTypes, type] : form.disabilityTypes.filter((x) => x !== type)
}

async function onChildNotice(kind: 'success' | 'error', text: string): Promise<void> {
  show(kind, text)
  await focusTitle()
}
</script>

<template>
  <PageHeader :title="t.pages.panelProvider">
    <a v-if="status === 'ready' && provider" :href="publicPath" target="_blank" rel="noopener" class="public-link" data-test="public-page">
      {{ t.provider.info.publicPage }}<AppIcon name="external" />
    </a>
  </PageHeader>

  <NoticeBar :notice="notice" @reload="load().then(() => clear())" />

  <SkeletonRows v-if="status === 'loading'" :rows="4" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
  <template v-else-if="provider">
    <div v-if="!provider.completeness.complete" class="alert info" role="note">
      <p>{{ t.provider.info.incomplete }}</p>
      <ul v-if="missingText.length"><li v-for="m in missingText" :key="m">{{ m }}</li></ul>
      <RouterLink to="/panel/provider/locations">{{ t.provider.info.goLocations }}</RouterLink>
    </div>

    <form id="provider-form" ref="formEl" class="provider-form" novalidate @submit.prevent="submit">
      <section :aria-label="t.provider.info.basics">
        <div class="surface">
          <FormField :label="t.provider.info.type" width="short" v-slot="f">
            <select :id="f.id" v-model="form.providerType">
              <option v-for="type in PROVIDER_TYPES" :key="type" :value="type">{{ t.provider.types[type] }}</option>
            </select>
          </FormField>
          <FormField :label="t.provider.info.name" :error="errors.name" v-slot="f">
            <input :id="f.id" v-model="form.name" type="text" required :maxlength="LIMITS.name" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.description" :error="errors.description" optional v-slot="f">
            <textarea :id="f.id" v-model="form.description" rows="4" :maxlength="LIMITS.description" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <WorkingHoursPicker :hours="form.hours" :errors="errors" :saved="provider.workingHours !== null" />
          <FormField :label="t.provider.info.workingHoursNote" :error="errors.workingHoursText" optional v-slot="f">
            <input :id="f.id" v-model="form.workingHoursText" type="text" :maxlength="LIMITS.workingHours" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.activities" :error="errors.activitiesText" optional v-slot="f">
            <textarea :id="f.id" v-model="form.activitiesText" rows="2" :maxlength="LIMITS.activities" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <fieldset class="age-range">
            <legend>{{ t.provider.info.ageRange }}</legend>
            <div class="age-range-row">
            <FormField :label="t.provider.info.ageMin" :error="errors.ageMin" v-slot="f">
              <input :id="f.id" v-model="form.ageMin" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <span class="age-dash" aria-hidden="true">–</span>
            <FormField :label="t.provider.info.ageMax" :error="errors.ageMax" v-slot="f">
              <input :id="f.id" v-model="form.ageMax" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            </div>
          </fieldset>
          <FormField v-if="form.providerType === 'CLUB'" :label="t.provider.info.athletes" :error="errors.activeAthleteCount" optional width="short" v-slot="f">
            <input :id="f.id" v-model="form.activeAthleteCount" type="text" inputmode="numeric" maxlength="7" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </div>
      </section>

      <section aria-labelledby="sec-images">
        <h2 id="sec-images">{{ t.provider.info.imagesTitle }}</h2>
        <div class="surface">
          <h3 class="img-title">{{ t.provider.info.logo }}</h3>
          <ImageUpload
            :what="t.provider.info.logo"
            :image="provider.logo"
            :alt="t.provider.info.imageAlt(t.provider.info.logo, provider.name)"
            :busy="imageBusy"
            @pick="uploadLogo"
            @remove="removeLogo"
            @invalid="onChildNotice('error', $event)"
          />
        </div>
      </section>

      <section aria-labelledby="sec-contact">
        <h2 id="sec-contact">{{ t.provider.info.contact }}</h2>
        <div class="surface">
          <p class="alert info with-icon"><AppIcon name="info" /><span>{{ t.provider.info.contactPublic }}</span></p>
          <FormField :label="t.provider.info.phone" :error="errors.phone" width="short" v-slot="f">
            <input :id="f.id" v-model="form.phone" type="tel" autocomplete="off" :maxlength="LIMITS.phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.email" :error="errors.email" v-slot="f">
            <input :id="f.id" v-model="form.email" type="email" autocomplete="off" :maxlength="LIMITS.email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.website" :error="errors.website" optional v-slot="f">
            <input :id="f.id" v-model="form.website" type="text" inputmode="url" autocomplete="off" :maxlength="LIMITS.url" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <h3 class="img-title">{{ t.provider.info.social }}</h3>
          <FormField v-for="k in SHOWN_SOCIAL_KEYS" :key="k" :label="t.provider.info.socialKeys[k] ?? k" :error="errors[`social.${k}`]" optional v-slot="f">
            <input :id="f.id" v-model="form.social[k]" type="text" inputmode="url" autocomplete="off" :maxlength="LIMITS.url" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </div>
      </section>

      <section v-if="showKeyPeople" aria-labelledby="sec-people">
        <h2 id="sec-people">{{ t.provider.info.keyPeople }}</h2>
        <div class="surface">
          <p class="muted">{{ t.provider.info.keyPeopleIntro }}</p>
          <fieldset v-for="(k, i) in form.keyPeople" :key="k.key" class="person">
            <legend>{{ t.provider.info.keyPerson(i + 1) }}</legend>
            <FormField :label="t.provider.info.keyPersonName" :error="errors[`keyPeople.${i}.name`]" v-slot="f">
              <input :id="f.id" v-model="k.name" type="text" :maxlength="LIMITS.keyPersonName" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <FormField :label="t.provider.info.keyPersonTitle" :error="errors[`keyPeople.${i}.title`]" optional v-slot="f">
              <input :id="f.id" v-model="k.title" type="text" :maxlength="LIMITS.keyPersonTitle" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <FormField :label="t.provider.info.phone" :error="errors[`keyPeople.${i}.phone`]" optional width="short" v-slot="f">
              <input :id="f.id" v-model="k.phone" type="tel" autocomplete="off" :maxlength="LIMITS.phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <FormField :label="t.provider.info.email" :error="errors[`keyPeople.${i}.email`]" optional v-slot="f">
              <input :id="f.id" v-model="k.email" type="email" autocomplete="off" :maxlength="LIMITS.email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <button type="button" class="btn quiet rm" @click="form.keyPeople.splice(i, 1)"><AppIcon name="x-circle" />{{ t.provider.info.keyPersonRemove(i + 1) }}</button>
          </fieldset>
          <p v-if="errors.keyPeople" class="field-error" role="alert">{{ errors.keyPeople }}</p>
          <button type="button" class="btn secondary" :disabled="form.keyPeople.length >= LIMITS.keyPeople" @click="form.keyPeople.push(emptyKeyPerson())">
            <AppIcon name="plus" />{{ t.provider.info.keyPeopleAdd }}
          </button>
        </div>
      </section>

      <section aria-labelledby="sec-disability">
        <h2 id="sec-disability">{{ t.provider.info.disability }}</h2>
        <div class="surface">
          <FormField :label="t.provider.info.works" optional width="short" v-slot="f">
            <select :id="f.id" v-model="form.worksWithDisabilities">
              <option value="">{{ t.provider.choose }}</option>
              <option value="yes">{{ t.provider.yes }}</option>
              <option value="no">{{ t.provider.no }}</option>
            </select>
          </FormField>
          <template v-if="form.worksWithDisabilities === 'yes'">
            <FormField :label="t.provider.info.approach" :error="errors.disabilityApproach" width="short" v-slot="f">
              <select :id="f.id" v-model="form.disabilityApproach" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
                <option value="">{{ t.provider.choose }}</option>
                <option v-for="a in DISABILITY_APPROACHES" :key="a" :value="a">{{ t.provider.info.approaches[a] }}</option>
              </select>
            </FormField>
            <fieldset
              class="types"
              tabindex="-1"
              :aria-describedby="errors.disabilityTypes ? 'dis-types-err' : undefined"
              :aria-invalid="errors.disabilityTypes ? 'true' : undefined"
            >
              <legend>{{ t.provider.info.disabilityTypes }}</legend>
              <label v-for="type in DISABILITY_TYPES" :key="type" class="check">
                <input type="checkbox" :checked="form.disabilityTypes.includes(type)" @change="toggleType(type, ($event.target as HTMLInputElement).checked)" />
                <span>{{ t.provider.info.disabilityTypeLabels[type] }}</span>
              </label>
              <p v-if="errors.disabilityTypes" id="dis-types-err" class="field-error" role="alert">{{ errors.disabilityTypes }}</p>
            </fieldset>
            <FormField v-if="form.disabilityTypes.includes('OTHER')" :label="t.provider.info.disabilityOther" :error="errors.disabilityOtherText" v-slot="f">
              <input :id="f.id" v-model="form.disabilityOtherText" type="text" :maxlength="LIMITS.disabilityOther" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
          </template>
          <FormField :label="t.provider.info.staffExperience" :error="errors.staffExperienceText" optional v-slot="f">
            <textarea :id="f.id" v-model="form.staffExperienceText" rows="3" :maxlength="LIMITS.staffExperience" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.provider.info.disabilityNotes" :error="errors.disabilityNotes" optional v-slot="f">
            <textarea :id="f.id" v-model="form.disabilityNotes" rows="3" :maxlength="LIMITS.disabilityNotes" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </div>
      </section>

      <section v-if="!summaryHidden" aria-labelledby="sec-email">
        <h2 id="sec-email">{{ t.provider.info.summaryEmail }}</h2>
        <div class="surface">
          <label class="check">
            <input v-model="form.monthlySummaryEmail" type="checkbox" :disabled="!ownerCanChangeSummary" aria-describedby="summary-hint" />
            <span>{{ t.provider.info.summaryEmailLabel }}</span>
          </label>
          <p id="summary-hint" class="muted">
            {{ t.provider.info.summaryEmailHint }}
            <template v-if="!ownerCanChangeSummary"> {{ t.provider.info.summaryEmailOwnerOnly }}</template>
          </p>
        </div>
      </section>

      <div class="btn-row actions">
        <button class="btn" type="submit" :disabled="busy"><AppIcon name="check" />{{ busy ? t.provider.saving : t.provider.save }}</button>
      </div>
    </form>

    <ServiceAreasSection v-if="form.providerType === 'INDIVIDUAL'" :provider-id="provider.id" @notify="onChildNotice" />
  </template>
  <UnsavedDialog :guard="unsaved" />
</template>

<style scoped>
.provider-form { max-width: none; } /* the full panel width, like Konumlar and Ekip (owner 2026-12-24) */
/* Quiet Design 3.0: a white card per section, a small dot (type colour) before its title */
.provider-form section { --accent: var(--d3-action); margin-bottom: var(--s4); }
.provider-form section > h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s2); font-size: var(--fs-item); }
.provider-form section > h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); }
.provider-form section[aria-labelledby='sec-images'] { --accent: var(--d3-type-art); }
.provider-form section[aria-labelledby='sec-contact'] { --accent: var(--d3-type-education); }
.provider-form section[aria-labelledby='sec-people'] { --accent: var(--d3-type-crafts); }
.provider-form section[aria-labelledby='sec-disability'] { --accent: var(--d3-type-sports); }
.provider-form section[aria-labelledby='sec-email'] { --accent: var(--d3-type-art); }
.public-link { display: inline-flex; align-items: center; gap: var(--s1); white-space: nowrap; }
.alert.with-icon { display: flex; align-items: flex-start; gap: var(--s2); }
.alert.with-icon > span { min-width: 0; }
.alert.with-icon > :deep(.icon) { margin-top: 0.2em; }
.img-title { font-size: var(--fs-text); font-weight: var(--fw-label); margin: var(--s4) 0 var(--s2); }
.person, .types { border: 0; background: var(--field); border-radius: var(--radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s4); min-width: 0; }
.person legend, .types legend { font-weight: var(--fw-label); padding-inline: var(--s1); float: none; }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
.alert.info p { margin: 0 0 var(--s2); }
.alert.info ul { margin: 0 0 var(--s2); padding-inline-start: var(--s5); }
</style>
