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
    // "Başvuruya başladı" in the kurum stats: counted when the form really opens (also when the page was reached from a
    // link or after signing in), not on the course page button, so a sent application always has a start before it.
    // Anonymous, never waited for, a failure is ignored.
    if (a.accountType === 'USER' && c.acceptingApplications) void searchApi.applyStart(c.id).catch(() => undefined)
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

const formEl = ref<HTMLElement | null>(null)

async function focusFirst(): Promise<void> {
  await nextTick()
  for (const f of FIELD_ORDER) {
    if (!shown.value[f]) continue
    const q = `[id="apply-${f}"]`
    const el = formEl.value?.querySelector<HTMLElement>(`${q} input, ${q} select, ${q} textarea`)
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
    // no banner at the top: every wrong field says what is wrong, and the first one gets the focus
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
      await focusFirst()
      return
    }
    show('error', applicationErrorMessage(e))
  }
  await focusTop()
}
</script>

<template>
  <section ref="formEl" class="apply">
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
        <p class="by muted">{{ course.provider.name }}</p>

        <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
        <PageMessage v-if="duplicate" kind="error">
          <span data-test="duplicate">{{ t.apply.duplicate }}</span>
          <RouterLink to="/applications" class="inline-link" data-test="duplicate-link">{{ t.apply.duplicateLink }}</RouterLink>
        </PageMessage>
        <p v-if="course.badges.tryoutRequired" class="alert info" role="note" data-test="tryout-note">{{ t.apply.tryoutNote }}</p>

        <!-- Who is applying -->
        <section aria-labelledby="who-title">
          <h2 id="who-title">{{ t.apply.whoLegend }}</h2>
          <div id="apply-relationship" class="surface" role="radiogroup" aria-labelledby="who-title">
            <div class="chips">
              <label v-for="r in RELATIONSHIPS" :key="r" class="chip">
                <input v-model="form.relationship" type="radio" name="relationship" :value="r" :data-test="`who-${r}`" />
                <span>{{ t.apply.who[r] }}</span>
              </label>
            </div>
            <p v-if="t.apply.whoHint[form.relationship]" class="muted hint">{{ t.apply.whoHint[form.relationship] }}</p>
            <p v-if="shown.relationship" class="err" role="alert">{{ shown.relationship }}</p>
          </div>
        </section>

        <!-- The applicant -->
        <section aria-labelledby="applicant-title">
          <h2 id="applicant-title">{{ t.apply.applicantTitle }}</h2>
          <div class="surface">
            <div class="field-row">
              <FormField id="apply-firstName" :label="t.common.firstName" :error="shown.firstName" width="short" v-slot="f">
                <input :id="f.id" v-model="form.firstName" type="text" maxlength="100" :readonly="locked" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="firstName" />
              </FormField>
              <FormField id="apply-lastName" :label="t.common.lastName" :error="shown.lastName" width="short" v-slot="f">
                <input :id="f.id" v-model="form.lastName" type="text" maxlength="100" :readonly="locked" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="lastName" />
              </FormField>
            </div>

            <div id="apply-birthDate" class="block-field">
              <template v-if="locked">
                <p class="label">{{ t.common.birthDate }}</p>
                <p class="locked-value" data-test="birthDate-locked">{{ formatDay(form.birthDate) }}</p>
              </template>
              <BirthDateSelect v-else :key="form.relationship" v-model="form.birthDate" :min-age="0" :max-age="100" :hint="ageRule || undefined" :invalid="!!shown.birthDate" />
              <p v-if="locked && ageRule" class="muted hint">{{ ageRule }}</p>
              <p v-if="ageToday && !shown.birthDate" class="muted hint" data-test="age-today">{{ ageToday }}</p>
              <p v-if="shown.birthDate" class="err" role="alert" data-test="birthDate-error">{{ shown.birthDate }}</p>
            </div>

            <fieldset id="apply-gender" class="group block-field">
              <legend>{{ t.apply.gender }}</legend>
              <div class="chips">
                <label v-for="g in GENDERS" :key="g" class="chip">
                  <input v-model="form.gender" type="radio" name="gender" :value="g" :data-test="`gender-${g}`" :aria-invalid="shown.gender ? 'true' : undefined" />
                  <span>{{ t.apply.genders[g] }}</span>
                </label>
              </div>
              <p v-if="rule" class="muted hint">{{ t.apply.genderRule[rule] }}</p>
              <p v-if="shown.gender" class="err" role="alert">{{ shown.gender }}</p>
            </fieldset>

            <FormField v-if="grade" id="apply-grade" :label="t.apply.grade" :error="shown.grade" :hint="gradeRule" width="short" v-slot="f">
              <select :id="f.id" v-model="form.grade" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="grade">
                <option value="" disabled>{{ t.apply.gradeChoose }}</option>
                <option v-for="g in GRADES" :key="g" :value="String(g)">{{ t.apply.gradeOption(g) }}</option>
              </select>
            </FormField>

            <FormField id="apply-phone" :label="t.apply.phone" optional :error="shown.phone" width="short" v-slot="f">
              <input :id="f.id" v-model="form.phone" type="tel" :maxlength="APPLY_LIMITS.phone" autocomplete="off" placeholder="0532 123 45 67" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="phone" />
            </FormField>
          </div>
        </section>

        <!-- The guardian: only under 18 -->
        <section v-if="minor" aria-labelledby="guardian-title" data-test="guardian">
          <h2 id="guardian-title">{{ t.apply.guardianTitle }}</h2>
          <div class="surface">
            <p class="muted">{{ t.apply.guardianIntro }}</p>
            <div class="field-row">
              <FormField id="apply-guardianFirstName" :label="t.apply.guardianFirstName" :error="shown.guardianFirstName" width="short" v-slot="f">
                <input :id="f.id" v-model="form.guardianFirstName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="guardianFirstName" />
              </FormField>
              <FormField id="apply-guardianLastName" :label="t.apply.guardianLastName" :error="shown.guardianLastName" width="short" v-slot="f">
                <input :id="f.id" v-model="form.guardianLastName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
              </FormField>
            </div>
            <div class="field-row">
              <FormField id="apply-guardianPhone" :label="t.apply.guardianPhone" :error="shown.guardianPhone" width="short" v-slot="f">
                <input :id="f.id" v-model="form.guardianPhone" type="tel" maxlength="30" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
              </FormField>
              <FormField id="apply-guardianRelationship" :label="t.apply.relationship" :error="shown.guardianRelationship" width="short" v-slot="f">
                <select :id="f.id" v-model="form.guardianRelationship" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="guardianRelationship">
                  <option value="" disabled>{{ t.apply.relationshipChoose }}</option>
                  <option v-for="r in GUARDIAN_RELATIONSHIPS" :key="r" :value="r">{{ t.appView.relationships[r] }}</option>
                </select>
              </FormField>
            </div>
          </div>
        </section>

        <!-- Note -->
        <section aria-labelledby="notes-title">
          <h2 id="notes-title" class="visually-hidden">{{ t.apply.notesTitle }}</h2>
          <div class="surface">
            <FormField id="apply-notes" :label="t.apply.notes" optional :hint="t.apply.notesHint" :error="shown.notes" width="full" v-slot="f">
              <textarea :id="f.id" v-model="form.notes" rows="4" :maxlength="APPLY_LIMITS.notes" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="notes" />
            </FormField>
          </div>
        </section>

        <!-- Health warnings of the course -->
        <section v-if="warnings || course.healthReportRequired" aria-labelledby="warn-title">
          <h2 id="warn-title">{{ t.apply.warningsTitle }}</h2>
          <div class="surface">
            <div v-if="warnings" class="alert warning" role="note" data-test="health-warnings">
              <p class="text">{{ course.healthWarnings }}</p>
            </div>
            <div v-if="warnings" id="apply-warningsAck">
              <ConsentBox v-model="form.warningsAck" :label="t.apply.warningsAck" link-text="" :to="null" :error="shown.warningsAck" data-test="warnings-ack" />
            </div>
            <p v-if="course.healthReportRequired" class="alert info" role="note" data-test="health-report">{{ t.apply.healthReport }}</p>
          </div>
        </section>

        <!-- Health answers: optional, with their own consent -->
        <section class="health" aria-labelledby="health-title" data-test="health-block">
          <h2 id="health-title">{{ t.apply.healthTitle }} <span class="opt">{{ t.ui.optional }}</span></h2>
          <div class="surface">
            <p class="muted">{{ t.apply.healthWho }}</p>
            <div v-if="body" class="field-row">
              <FormField id="apply-height" :label="t.apply.height" optional :error="shown.height" width="num" v-slot="f">
                <input :id="f.id" v-model="form.height" type="text" inputmode="numeric" maxlength="3" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="height" />
              </FormField>
              <FormField id="apply-weight" :label="t.apply.weight" optional :error="shown.weight" width="num" v-slot="f">
                <input :id="f.id" v-model="form.weight" type="text" inputmode="decimal" maxlength="5" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="weight" />
              </FormField>
            </div>
            <div class="checks">
              <label class="check">
                <input v-model="form.hasSupportNeeds" type="checkbox" data-test="support-needs" />
                <span>{{ t.apply.supportNeeds }}</span>
              </label>
            </div>
            <FormField v-if="form.hasSupportNeeds" id="apply-supportNeedsText" :label="t.apply.supportNeedsText" optional :hint="t.apply.supportNeedsHint" :error="shown.supportNeedsText" width="full" v-slot="f">
              <textarea :id="f.id" v-model="form.supportNeedsText" rows="3" :maxlength="APPLY_LIMITS.supportText" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="support-text" />
            </FormField>
            <div v-if="health" id="apply-healthConsent" data-test="health-consent">
              <ConsentBox
                v-model="form.healthConsent"
                :label="t.apply.healthConsent"
                :link-text="t.apply.healthLink"
                :to="legalPath('healthConsent')"
                :error="shown.healthConsent"
                :note="t.apply.healthConsentNote"
              />
            </div>
          </div>
        </section>

        <!-- Consents -->
        <section aria-labelledby="consents-title">
          <h2 id="consents-title">{{ t.apply.consentsTitle }}</h2>
          <div class="surface">
            <div id="apply-privacyConsent">
              <ConsentBox
                v-model="form.privacyConsent"
                :label="t.apply.privacyConsent"
                :link-text="t.apply.privacyLink"
                :to="legalPath('privacy')"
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
                :error="shown.guardianConsent"
                data-test="guardian-consent"
              />
            </div>
            <p v-if="versionsState === 'loading'" class="muted">{{ t.apply.versionsLoading }}</p>
            <p v-else-if="versionsState === 'error'" class="alert error" role="alert">
              {{ t.apply.versionsFailed }}
              <button type="button" class="btn secondary" @click="loadVersions">{{ t.ui.retry }}</button>
            </p>
          </div>
        </section>

        <div class="btn-row submit">
          <button type="submit" class="btn" :disabled="busy" data-test="submit">{{ busy ? t.apply.submitting : t.apply.submit }}</button>
        </div>
      </form>
    </template>
  </section>
</template>

<style scoped>
.apply { padding-bottom: var(--gap-section); }
/* One column of surfaces, separated by space */
/* centred on the page; the text inside stays left-aligned */
.form { max-width: var(--w-apply); margin-inline: auto; display: flex; flex-direction: column; gap: var(--s5); }
/* more air between the rows of fields */
.surface :deep(.form-field) { margin-bottom: var(--s5); }
.surface :deep(.field-row) { margin-bottom: var(--s5); gap: var(--s5) var(--s4); }
.surface :deep(.field-row > .form-field) { margin-bottom: 0; }
.surface :deep(.consent) { margin-bottom: var(--gap-block); }
.form > h1, .form > .by { margin: 0; }
.form > :deep(.page-message:empty) { display: none; }
.by { margin-bottom: var(--s1); }
.form h2 { font-size: var(--fs-section); margin: 0 0 var(--s4); }
.surface p { margin-top: 0; }
.group { border: 0; margin: 0; min-width: 0; }
/* a group of choices inside a box is a field label, not a section title */
.group legend { font-weight: var(--fw-label); margin-bottom: var(--s1); padding: 0; }
.block-field { margin: 0 0 var(--s5); padding: 0; }
.hint { margin: var(--s2) 0 0; }
.label { font-weight: var(--fw-label); margin: 0 0 var(--s1); }
.locked-value { margin: 0; min-height: var(--target); display: flex; align-items: center; }
.err { margin: var(--s2) 0 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
.opt { font-weight: var(--fw-regular); color: var(--muted); font-size: var(--fs-base); }
.text { white-space: pre-line; overflow-wrap: anywhere; margin: 0; }
.inline-link { margin-inline-start: var(--s2); }
.submit { margin-top: var(--s2); }
</style>
