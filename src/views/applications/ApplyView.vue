<script setup lang="ts">
/**
 * Başvur (docs/tabs/my-applications.md section 3, API doc 19 "Submitting"): a one-column form for a signed-in USER. Who is applying
 * (Kendim / Çocuğum / Başka biri), the applicant, the guardian only under 18, a note, optional health answers with their own
 * consent, the course's health warnings, and the consents with the current version of each text. What the course checks (age,
 * grade, gender) is said at the field before sending; every API error code is said in words at the right field.
 * Privacy: nothing typed here is saved anywhere (no draft, no storage), logged or put in the address.
 */
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { applicationApi } from '@/api/applications'
import { ApiError } from '@/api/client'
import { legalApi } from '@/api/legal'
import { searchApi } from '@/api/search'
import type { Account, LegalVersions, PublicCourse } from '@/api/types'
import ConsentBox from '@/components/applications/ConsentBox.vue'
import BirthDateSelect from '@/components/BirthDateSelect.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { setFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { applicationErrorMessage } from '@/applications/display'
import {
  ageOn,
  ageRuleText,
  APPLY_LIMITS,
  asksBody,
  asksGrade,
  buildApplicationRequest,
  clearApplicant,
  emptyApplyForm,
  FIELD_ORDER,
  fieldForApplyErrorCode,
  fillGuardian,
  fillSelf,
  GENDERS,
  genderRule,
  GRADES,
  gradeRuleText,
  GUARDIAN_RELATIONSHIPS,
  hasHealthData,
  hasWarnings,
  istanbulToday,
  RELATIONSHIPS,
  validateApply,
} from '@/applications/applyForm'
import type { ApplyErrors } from '@/applications/applyForm'
import { formatDay } from '@/format'
import { errorMessage, lang, t } from '@/i18n'
import { legalDocs } from '@/legal/legalDocs'

const route = useRoute()
const router = useRouter()
const { notice, show, clear } = useNotice()

const courseId = computed(() => String(route.params.id ?? ''))
const course = ref<PublicCourse | null>(null)
const account = ref<Account | null>(null)
const status = ref<'loading' | 'ready' | 'notfound' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

usePageTitle(() => (course.value ? t.apply.heading(course.value.name) : t.pages.apply))

// ---- the legal texts: the CURRENT version of each, read from the API ----

const versions = ref<LegalVersions | null>(null)
const versionsState = ref<'loading' | 'ready' | 'error'>('loading')

async function loadVersions(): Promise<void> {
  versionsState.value = 'loading'
  try {
    versions.value = await legalApi.versions()
    versionsState.value = 'ready'
  } catch {
    versions.value = null
    versionsState.value = 'error'
  }
}

/** The address of a legal text in the language of the page (the ten texts are routes of this site). */
function legalPath(key: 'privacy' | 'guardian' | 'healthConsent'): string | null {
  return legalDocs.find((d) => d.versionKey === key && d.lang === lang.value)?.path ?? null
}

// ---- the form ----

const form = reactive(emptyApplyForm())
const errors = ref<ApplyErrors>({})
const attempted = ref(false)
const busy = ref(false)
const duplicate = ref(false)
/** The day of applying on the Turkish clock: the API counts the age and the 18th birthday on it. */
const today = istanbulToday()

async function load(): Promise<void> {
  const mine = ++token
  status.value = 'loading'
  course.value = null
  try {
    await session.ensureAccount()
    const accountId = session.state.accountId
    if (!accountId) return
    const [c, a] = await Promise.all([searchApi.course(courseId.value), accountApi.get(accountId)])
    if (mine !== token) return
    course.value = c
    account.value = a
    fillGuardian(form, a)
    if (form.relationship === 'SELF') fillSelf(form, a)
    status.value = 'ready'
    if (a.accountType === 'USER') void loadVersions()
  } catch (e) {
    if (mine !== token) return
    if (e instanceof ApiError && e.status === 404 && e.code === 'COURSE_NOT_FOUND') status.value = 'notfound'
    else {
      loadError.value = errorMessage(e)
      status.value = 'error'
    }
  }
}
watch(courseId, () => void load(), { immediate: true })

const isUser = computed(() => account.value?.accountType === 'USER')
const open = computed(() => course.value?.acceptingApplications === true)
const locked = computed(() => form.relationship === 'SELF')
const age = computed(() => ageOn(form.birthDate, today))
const minor = computed(() => age.value !== null && age.value < 18)
const grade = computed(() => course.value !== null && asksGrade(course.value.type))
const body = computed(() => course.value !== null && asksBody(course.value.type))
const rule = computed(() => (course.value ? genderRule(course.value) : null))
const warnings = computed(() => course.value !== null && hasWarnings(course.value))
const health = computed(() => course.value !== null && hasHealthData(form, course.value.type))
const ageRule = computed(() => (course.value && !grade.value ? ageRuleText(course.value) : ''))
const gradeRule = computed(() => (course.value && grade.value ? gradeRuleText(course.value) : ''))
const ageToday = computed(() => (age.value !== null && !grade.value ? t.apply.ageToday(age.value) : ''))

// Switching who applies: "Kendim" fills from the account and locks; the others start empty (no saved profiles exist).
watch(
  () => form.relationship,
  (now, before) => {
    if (!account.value) return
    if (now === 'SELF') fillSelf(form, account.value)
    else if (before === 'SELF') clearApplicant(form)
  },
)
// A consent belongs to a block that is open: when the block goes away its box goes back to empty, never kept ticked
watch(health, (on) => {
  if (!on) form.healthConsent = false
})
watch(minor, (on) => {
  if (!on) form.guardianConsent = false
})

/** What is said at once at a field the person has already filled (age, grade, gender), before any "send". */
const live = computed<ApplyErrors>(() => {
  if (!course.value) return {}
  const all = validateApply(form, course.value, today)
  const out: ApplyErrors = {}
  if (form.birthDate && all.birthDate) out.birthDate = all.birthDate
  if (form.grade !== '' && all.grade) out.grade = all.grade
  if (form.gender && all.gender) out.gender = all.gender
  return out
})
const shown = computed<ApplyErrors>(() => (attempted.value ? { ...live.value, ...errors.value } : live.value))

// After a first "send" the checks run again as the person types, so a fixed field loses its message.
watch(
  form,
  () => {
    if (attempted.value && course.value) errors.value = validateApply(form, course.value, today)
  },
  { deep: true },
)

async function focusFirst(): Promise<void> {
  await nextTick()
  for (const f of FIELD_ORDER) {
    if (!shown.value[f]) continue
    const el = document.querySelector<HTMLElement>(`#apply-${f} input, #apply-${f} select, #apply-${f} textarea`)
    if (el) {
      el.focus()
      el.scrollIntoView?.({ block: 'center' })
      return
    }
  }
}

async function focusTop(): Promise<void> {
  await nextTick()
  const h1 = document.querySelector<HTMLElement>('main h1')
  h1?.setAttribute('tabindex', '-1')
  h1?.focus()
  h1?.scrollIntoView?.({ block: 'start' })
}

async function submit(): Promise<void> {
  const c = course.value
  const accountId = session.state.accountId
  if (!c || !accountId || busy.value) return
  clear()
  duplicate.value = false
  attempted.value = true
  errors.value = validateApply(form, c, today)
  if (Object.keys(errors.value).length) {
    show('error', t.validation.fixFields)
    await focusFirst()
    return
  }
  busy.value = true
  try {
    if (!versions.value) await loadVersions()
    if (!versions.value) {
      show('error', t.apply.versionsFailed)
      await focusTop()
      return
    }
    const created = await applicationApi.submit(accountId, buildApplicationRequest(form, c, versions.value, today))
    setFlash('applicationSent')
    await router.push(`/applications/${encodeURIComponent(created.id)}`)
  } catch (e) {
    await showFailure(e, c)
  } finally {
    busy.value = false
  }
}

async function showFailure(e: unknown, c: PublicCourse): Promise<void> {
  const code = e instanceof ApiError ? e.code : ''
  if (code === 'LEGAL_VERSION_OUTDATED') {
    // a text changed while the form was open: take the new versions and ask again
    form.privacyConsent = false
    form.guardianConsent = false
    form.healthConsent = false
    await loadVersions()
    show('error', t.apply.outdated)
  } else if (code === 'DUPLICATE_APPLICATION') {
    duplicate.value = true
  } else if (code === 'COURSE_NOT_ACCEPTING_APPLICATIONS') {
    course.value = { ...c, acceptingApplications: false }
  } else if (code === 'COURSE_NOT_FOUND') {
    status.value = 'notfound'
  } else {
    const field = fieldForApplyErrorCode(code, form, minor.value)
    if (field) {
      errors.value = { [field]: applicationErrorMessage(e) }
      show('error', t.validation.fixFields)
      await focusFirst()
      return
    }
    show('error', applicationErrorMessage(e))
  }
  await focusTop()
}
</script>

<template>
  <section class="apply">
    <SkeletonRows v-if="status === 'loading'" :rows="5" />
    <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
    <EmptyState v-else-if="status === 'notfound'" :title="t.course.notFoundTitle" :text="t.course.notFoundText" :level="1">
      <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.course.findCourses }}</RouterLink>
    </EmptyState>

    <template v-else-if="course && account">
      <EmptyState v-if="!isUser" :title="t.apply.managerTitle" :text="t.apply.managerText" :level="1" data-test="manager-note">
        <RouterLink to="/panel" class="btn">{{ t.apply.managerAction }}</RouterLink>
      </EmptyState>

      <EmptyState v-else-if="!open" :title="t.apply.closedTitle" :text="t.apply.closedText" :level="1" data-test="closed">
        <RouterLink :to="`/courses/${encodeURIComponent(course.id)}`" class="btn secondary">{{ t.apply.backToCourse }}</RouterLink>
      </EmptyState>

      <form v-else class="form" novalidate autocomplete="off" @submit.prevent="submit">
        <h1>{{ t.apply.heading(course.name) }}</h1>
        <p class="by muted">{{ t.course.provider }}: {{ course.provider.name }}</p>

        <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
        <PageMessage v-if="duplicate" kind="error">
          <span data-test="duplicate">{{ t.apply.duplicate }}</span>
          <RouterLink to="/applications" class="inline-link" data-test="duplicate-link">{{ t.apply.duplicateLink }}</RouterLink>
        </PageMessage>
        <p v-if="course.badges.tryoutRequired" class="alert info" role="note" data-test="tryout-note">{{ t.apply.tryoutNote }}</p>

        <!-- Who is applying -->
        <fieldset id="apply-relationship" class="group">
          <legend>{{ t.apply.whoLegend }}</legend>
          <label v-for="r in RELATIONSHIPS" :key="r" class="check choice">
            <input v-model="form.relationship" type="radio" name="relationship" :value="r" :data-test="`who-${r}`" />
            <span>{{ t.apply.who[r] }}</span>
          </label>
          <p class="muted hint">{{ t.apply.whoHint[form.relationship] }}</p>
          <p v-if="shown.relationship" class="err" role="alert">{{ shown.relationship }}</p>
        </fieldset>

        <!-- The applicant -->
        <h2>{{ t.apply.applicantTitle }}</h2>
        <FormField id="apply-firstName" :label="t.common.firstName" :error="shown.firstName" :hint="locked ? t.apply.locked : undefined" v-slot="f">
          <input :id="f.id" v-model="form.firstName" type="text" maxlength="100" :readonly="locked" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="firstName" />
        </FormField>
        <FormField id="apply-lastName" :label="t.common.lastName" :error="shown.lastName" v-slot="f">
          <input :id="f.id" v-model="form.lastName" type="text" maxlength="100" :readonly="locked" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="lastName" />
        </FormField>

        <div id="apply-birthDate">
          <template v-if="locked">
            <p class="label">{{ t.common.birthDate }}</p>
            <p class="locked-value" data-test="birthDate-locked">{{ formatDay(form.birthDate) }}</p>
            <p class="muted hint">{{ t.apply.locked }}</p>
          </template>
          <BirthDateSelect v-else :key="form.relationship" v-model="form.birthDate" :min-age="0" :max-age="100" :hint="[ageRule, t.apply.birthDateHint].filter(Boolean).join(' ')" />
          <p v-if="locked && ageRule" class="muted hint">{{ ageRule }}</p>
          <p v-if="ageToday && !shown.birthDate" class="muted hint" data-test="age-today">{{ ageToday }}</p>
          <p v-if="shown.birthDate" class="err" role="alert" data-test="birthDate-error">{{ shown.birthDate }}</p>
        </div>

        <FormField id="apply-gender" :label="t.apply.gender" :error="shown.gender" :hint="rule ? t.apply.genderRule[rule] : t.apply.genderWhy" v-slot="f">
          <select :id="f.id" v-model="form.gender" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="gender">
            <option value="" disabled>{{ t.apply.gender }}</option>
            <option v-for="g in GENDERS" :key="g" :value="g">{{ t.apply.genders[g] }}</option>
          </select>
        </FormField>

        <FormField v-if="grade" id="apply-grade" :label="t.apply.grade" :error="shown.grade" :hint="gradeRule" v-slot="f">
          <select :id="f.id" v-model="form.grade" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="grade">
            <option value="" disabled>{{ t.apply.gradeChoose }}</option>
            <option v-for="g in GRADES" :key="g" :value="String(g)">{{ t.apply.gradeOption(g) }}</option>
          </select>
        </FormField>

        <FormField id="apply-phone" :label="t.apply.phone" optional :hint="t.apply.phoneHint" :error="shown.phone" v-slot="f">
          <input :id="f.id" v-model="form.phone" type="tel" :maxlength="APPLY_LIMITS.phone" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="phone" />
        </FormField>

        <!-- The guardian: only under 18 -->
        <section v-if="minor" class="block" aria-labelledby="guardian-title" data-test="guardian">
          <h2 id="guardian-title">{{ t.apply.guardianTitle }}</h2>
          <p class="muted">{{ t.apply.guardianIntro }}</p>
          <FormField id="apply-guardianFirstName" :label="t.apply.guardianFirstName" :error="shown.guardianFirstName" v-slot="f">
            <input :id="f.id" v-model="form.guardianFirstName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="guardianFirstName" />
          </FormField>
          <FormField id="apply-guardianLastName" :label="t.apply.guardianLastName" :error="shown.guardianLastName" v-slot="f">
            <input :id="f.id" v-model="form.guardianLastName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField id="apply-guardianPhone" :label="t.apply.guardianPhone" :error="shown.guardianPhone" v-slot="f">
            <input :id="f.id" v-model="form.guardianPhone" type="tel" maxlength="30" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField id="apply-guardianRelationship" :label="t.apply.relationship" :error="shown.guardianRelationship" v-slot="f">
            <select :id="f.id" v-model="form.guardianRelationship" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="guardianRelationship">
              <option value="" disabled>{{ t.apply.relationshipChoose }}</option>
              <option v-for="r in GUARDIAN_RELATIONSHIPS" :key="r" :value="r">{{ t.appView.relationships[r] }}</option>
            </select>
          </FormField>
        </section>

        <!-- Note -->
        <FormField id="apply-notes" :label="t.apply.notes" optional :hint="t.apply.notesHint" :error="shown.notes" v-slot="f">
          <textarea :id="f.id" v-model="form.notes" rows="4" :maxlength="APPLY_LIMITS.notes" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="notes" />
        </FormField>

        <!-- Health warnings of the course -->
        <section v-if="warnings || course.healthReportRequired" class="block" aria-labelledby="warn-title">
          <h2 id="warn-title">{{ t.apply.warningsTitle }}</h2>
          <div v-if="warnings" class="alert warning" role="note" data-test="health-warnings">
            <p class="text">{{ course.healthWarnings }}</p>
          </div>
          <div v-if="warnings" id="apply-warningsAck">
            <ConsentBox v-model="form.warningsAck" :label="t.apply.warningsAck" link-text="" :to="null" :version="null" :error="shown.warningsAck" data-test="warnings-ack" />
          </div>
          <p v-if="course.healthReportRequired" class="alert info" role="note" data-test="health-report">{{ t.apply.healthReport }}</p>
        </section>

        <!-- Health answers: optional, with their own consent -->
        <section class="block health" aria-labelledby="health-title" data-test="health-block">
          <h2 id="health-title">{{ t.apply.healthTitle }} <span class="opt">{{ t.ui.optional }}</span></h2>
          <p>{{ t.apply.healthWhy }}</p>
          <p>{{ t.apply.healthWho }}</p>
          <p class="alert warning" role="note">{{ t.apply.healthWarn }}</p>
          <template v-if="body">
            <FormField id="apply-height" :label="t.apply.height" optional :error="shown.height" :hint="t.apply.bodyHint" v-slot="f">
              <input :id="f.id" v-model="form.height" type="text" inputmode="numeric" maxlength="3" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="height" />
            </FormField>
            <FormField id="apply-weight" :label="t.apply.weight" optional :error="shown.weight" v-slot="f">
              <input :id="f.id" v-model="form.weight" type="text" inputmode="decimal" maxlength="5" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="weight" />
            </FormField>
          </template>
          <label class="check choice">
            <input v-model="form.hasSupportNeeds" type="checkbox" data-test="support-needs" />
            <span>{{ t.apply.supportNeeds }}</span>
          </label>
          <FormField v-if="form.hasSupportNeeds" id="apply-supportNeedsText" :label="t.apply.supportNeedsText" optional :hint="t.apply.supportNeedsHint" :error="shown.supportNeedsText" v-slot="f">
            <textarea :id="f.id" v-model="form.supportNeedsText" rows="3" :maxlength="APPLY_LIMITS.supportText" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="support-text" />
          </FormField>
          <div v-if="health" id="apply-healthConsent" data-test="health-consent">
            <ConsentBox
              v-model="form.healthConsent"
              :label="t.apply.healthConsent"
              :link-text="t.apply.healthLink"
              :to="legalPath('healthConsent')"
              :version="versions?.healthConsent.version ?? null"
              :error="shown.healthConsent"
            />
            <p class="muted">{{ t.apply.healthConsentNote }}</p>
          </div>
        </section>

        <!-- Consents -->
        <section class="block" aria-labelledby="consents-title">
          <h2 id="consents-title">{{ t.apply.consentsTitle }}</h2>
          <p class="muted">{{ t.apply.consentsNote }}</p>
          <div id="apply-privacyConsent">
            <ConsentBox
              v-model="form.privacyConsent"
              :label="t.apply.privacyConsent"
              :link-text="t.apply.privacyLink"
              :to="legalPath('privacy')"
              :version="versions?.privacy.version ?? null"
              :error="shown.privacyConsent"
              data-test="privacy-consent"
            />
          </div>
          <div v-if="minor" id="apply-guardianConsent">
            <ConsentBox
              v-model="form.guardianConsent"
              :label="t.apply.guardianConsent"
              :link-text="t.apply.guardianLink"
              :to="legalPath('guardian')"
              :version="versions?.guardian.version ?? null"
              :error="shown.guardianConsent"
              data-test="guardian-consent"
            />
          </div>
          <p v-if="versionsState === 'loading'" class="muted">{{ t.apply.versionsLoading }}</p>
          <p v-else-if="versionsState === 'error'" class="alert error" role="alert">
            {{ t.apply.versionsFailed }}
            <button type="button" class="btn secondary small" @click="loadVersions">{{ t.ui.retry }}</button>
          </p>
        </section>

        <div class="btn-row submit">
          <button type="submit" class="btn" :disabled="busy" data-test="submit">{{ busy ? t.apply.submitting : t.apply.submit }}</button>
        </div>
      </form>
    </template>
  </section>
</template>

<style scoped>
.apply { padding-bottom: var(--s6); }
.form { max-width: var(--w-form); }
.by { margin: 0 0 var(--s4); }
.group { border: 0; padding: 0; margin: 0 0 var(--s5); min-width: 0; }
.group legend { font-weight: 600; margin-bottom: var(--s1); padding: 0; }
.choice { min-height: var(--target); align-items: center; margin-bottom: 0; }
.hint { margin: var(--s1) 0 var(--s3); }
.label { font-weight: 600; margin: 0 0 var(--s1); }
.locked-value { margin: 0; min-height: var(--target); display: flex; align-items: center; }
.err { margin: var(--s1) 0 var(--s3); color: var(--error); font-weight: 600; font-size: var(--fs-small); }
.block { margin: var(--s5) 0; padding-top: var(--s3); border-top: 1px solid var(--line); }
.health p { margin: 0 0 var(--s3); }
.health .alert { margin-bottom: var(--s3); }
.opt { font-weight: 400; color: var(--muted); font-size: 1rem; }
.text { white-space: pre-line; overflow-wrap: anywhere; margin: 0; }
.inline-link { margin-inline-start: var(--s2); }
.submit { margin-top: var(--s5); }
</style>
