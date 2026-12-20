<script setup lang="ts">
/**
 * Başvur (docs/tabs/my-applications.md section 3, API doc 19 "Submitting"): a signed-in USER applies in steps (Design 3.0, docs/STATUS.md):
 * Kim için, Kursiyer, Veli (only when the applicant is under 18), Sağlık, Onay. Who is applying (Kendim / Çocuğum / Başka biri), the
 * applicant, the guardian only under 18, optional health answers with their own consent and the course's health warnings, then a
 * summary, a note and the consents (with the current version of each text). Devam checks only the fields of the step on screen; the
 * last step sends. What the course checks (age, grade, gender) is said at the field before moving on; every API error code is said
 * in words at the right field (on the step that holds it). Privacy: nothing typed here is saved anywhere (no draft, no storage),
 * logged or put in the address; Geri keeps what was typed because it only lives in this page's memory.
 */
import CourtLines from '@/components/ui/CourtLines.vue'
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
import PriceText from '@/components/search/PriceText.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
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
import type { ApplyErrors, ApplyField } from '@/applications/applyForm'
import { formatDay } from '@/format'
import { errorMessage, lang, t } from '@/i18n'
import { legalDocs } from '@/legal/legalDocs'
import { branchText, scheduleSummary } from '@/search/courseText'
import type { IconName } from '@/components/ui/AppIcon.vue'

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
const showForm = computed(() => status.value === 'ready' && !!course.value && !!account.value && isUser.value && open.value)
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
/** Shown only when the age is outside the course's range, as an error (owner, 2026-12-19: no note when it is fine) */
const ageOutside = computed(() => {
  const c = course.value
  if (!c || age.value === null || grade.value) return false
  return (c.ageMin != null && age.value < c.ageMin) || (c.ageMax != null && age.value > c.ageMax)
})
const ageToday = computed(() => (ageOutside.value && age.value !== null ? t.apply.ageToday(age.value) : ''))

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

// ---- the steps ----

type StepKey = 'who' | 'person' | 'guardian' | 'health' | 'consent'
const STEPS: StepKey[] = ['who', 'person', 'guardian', 'health', 'consent']
/** The fields each step owns: Devam checks these and nothing else. The guardian's consent sits on the last step with the other consents. */
const STEP_FIELDS: Record<StepKey, ApplyField[]> = {
  who: ['relationship'],
  person: ['firstName', 'lastName', 'birthDate', 'gender', 'grade', 'phone'],
  guardian: ['guardianFirstName', 'guardianLastName', 'guardianPhone', 'guardianRelationship'],
  health: ['warningsAck', 'height', 'weight', 'supportNeedsText', 'healthConsent'],
  consent: ['notes', 'privacyConsent', 'guardianConsent'],
}
const stepOf = (field: ApplyField): StepKey => STEPS.find((s) => STEP_FIELDS[s].includes(field)) ?? 'who'
const TIP_ICONS: Record<StepKey, IconName> = { who: 'info', person: 'user', guardian: 'check', health: 'heart', consent: 'flag' }

const stepKey = ref<StepKey>('who')
/** The guardian step is there when the applicant is under 18; before a birth date is known, when someone else applies. */
const needGuardian = computed(() => (form.birthDate ? minor.value : form.relationship !== 'SELF'))
const keys = computed(() => STEPS.filter((k) => k !== 'guardian' || needGuardian.value))
const idx = computed(() => Math.max(0, keys.value.indexOf(stepKey.value)))
const isLast = computed(() => idx.value === keys.value.length - 1)
const stepName = computed(() => t.apply.stepNames[stepKey.value] ?? '')
const stepTitle = computed(() => {
  switch (stepKey.value) {
    case 'who': return t.apply.whoLegend
    case 'person': return t.apply.applicantTitle
    case 'guardian': return t.apply.guardianTitle
    case 'health': return t.apply.healthTitle
    default: return t.apply.consentsTitle
  }
})
const lead = computed(() => (stepKey.value === 'guardian' ? t.apply.guardianIntro : (t.apply.leads[stepKey.value] ?? '')))
const tip = computed(() => t.apply.tips[stepKey.value] ?? { title: '', text: '' })
watch(needGuardian, (on) => {
  if (!on && stepKey.value === 'guardian') stepKey.value = 'health'
})

const rootEl = ref<HTMLElement | null>(null)
const bandEl = ref<HTMLElement | null>(null)
const headingEl = ref<HTMLElement | null>(null)

/** Goes to a step: the messages of the step before are cleared, the focus moves to the new step's heading and the page to the top. */
async function go(key: StepKey, focus = true): Promise<void> {
  stepKey.value = key
  attempted.value = false
  errors.value = {}
  if (!focus) return
  await nextTick()
  bandEl.value?.scrollIntoView?.({ block: 'start' })
  headingEl.value?.focus({ preventScroll: true })
}

/** What is said at once at a field the person has already filled (age, grade, gender), before any "Devam". */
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

/** The checks of the whole form, cut down to the fields of one step. */
function stepErrors(key: StepKey): ApplyErrors {
  if (!course.value) return {}
  const all = validateApply(form, course.value, today)
  const out: ApplyErrors = {}
  for (const f of STEP_FIELDS[key]) if (all[f]) out[f] = all[f]
  return out
}

// After a first "Devam" the checks of the step run again as the person types, so a fixed field loses its message.
watch(
  form,
  () => {
    if (attempted.value && course.value) errors.value = stepErrors(stepKey.value)
  },
  { deep: true },
)

async function focusFirst(): Promise<void> {
  await nextTick()
  for (const f of STEP_FIELDS[stepKey.value]) {
    if (!shown.value[f]) continue
    const q = `[id="apply-${f}"]`
    const el = rootEl.value?.querySelector<HTMLElement>(`${q} input, ${q} select, ${q} textarea`)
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

async function next(): Promise<void> {
  if (!course.value) return
  clear()
  duplicate.value = false
  attempted.value = true
  errors.value = stepErrors(stepKey.value)
  // no banner at the top: every wrong field says what is wrong, and the first one gets the focus
  if (Object.keys(errors.value).length) {
    await focusFirst()
    return
  }
  const to = keys.value[idx.value + 1]
  if (to) await go(to)
}

async function prev(): Promise<void> {
  const to = keys.value[idx.value - 1]
  if (to) await go(to)
}

function onSubmit(): void {
  void (isLast.value ? submit() : next())
}

async function submit(): Promise<void> {
  const c = course.value
  const accountId = session.state.accountId
  if (!c || !accountId || busy.value) return
  clear()
  duplicate.value = false
  const all = validateApply(form, c, today)
  if (Object.keys(all).length) {
    // the first step (in order) that still has a wrong field: normally this one; an earlier one when a change made after it broke a rule
    const bad = keys.value.find((k) => STEP_FIELDS[k].some((f) => all[f])) ?? stepKey.value
    if (bad !== stepKey.value) await go(bad, false)
    attempted.value = true
    errors.value = stepErrors(bad)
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
      // the message is said at its field, so the page goes to the step that holds it
      const key = stepOf(field)
      if (key !== stepKey.value) await go(key, false)
      attempted.value = true
      errors.value = { [field]: applicationErrorMessage(e) }
      await focusFirst()
      return
    }
    show('error', applicationErrorMessage(e))
  }
  await focusTop()
}

// ---- what the band, the side cards and the summary say ----

/** Design 3.0: the course type gives the page its colour (the pill on the band); the branch tag is blue on every page. */
const typeClass = computed(() => (course.value ? `type-${course.value.type.toLowerCase()}` : ''))
const TYPE_ICONS: Record<string, IconName> = { SPORTS: 'type-sports', ART: 'type-art', MUSIC: 'type-music', CRAFTS_HOBBIES: 'type-crafts', EDUCATION: 'type-education' }
const typeIcon = computed<IconName>(() => (course.value ? (TYPE_ICONS[course.value.type] ?? 'tag') : 'tag'))
const branch = computed(() => (course.value ? branchText(course.value) : ''))
const when = computed(() => scheduleSummary(course.value?.schedule ?? [], 4).groups)

interface ReviewGroup { key: StepKey; name: string; items: { label: string; value: string }[] }
/** The answers so far, group by group, for the Onay step: each group has its own "Düzenle" back to its step. */
const review = computed<ReviewGroup[]>(() => {
  const c = course.value
  if (!c) return []
  const full = (a: string, b: string): string => [a, b].map((s) => s.trim()).filter(Boolean).join(' ')
  const groups: ReviewGroup[] = [
    { key: 'who', name: t.apply.stepNames.who ?? '', items: [{ label: t.apply.review.who, value: t.apply.who[form.relationship] ?? '' }] },
  ]
  const person = [
    { label: t.apply.review.name, value: full(form.firstName, form.lastName) },
    { label: t.common.birthDate, value: form.birthDate ? formatDay(form.birthDate) : '' },
    { label: t.apply.gender, value: form.gender ? (t.apply.genders[form.gender] ?? '') : '' },
  ]
  if (grade.value) person.push({ label: t.apply.grade, value: form.grade ? t.apply.gradeOption(Number(form.grade)) : '' })
  if (form.phone.trim()) person.push({ label: t.apply.review.phone, value: form.phone.trim() })
  groups.push({ key: 'person', name: t.apply.stepNames.person ?? '', items: person })
  if (needGuardian.value) {
    groups.push({
      key: 'guardian',
      name: t.apply.stepNames.guardian ?? '',
      items: [
        { label: t.apply.review.name, value: full(form.guardianFirstName, form.guardianLastName) },
        { label: t.apply.review.phone, value: form.guardianPhone.trim() },
        { label: t.apply.relationship, value: form.guardianRelationship ? (t.appView.relationships[form.guardianRelationship] ?? '') : '' },
      ],
    })
  }
  const healthItems = [{ label: t.apply.healthTitle, value: health.value ? t.apply.review.healthGiven : t.apply.review.healthNone }]
  if (warnings.value && form.warningsAck) healthItems.push({ label: t.apply.warningsTitle, value: t.apply.review.warningsRead })
  groups.push({ key: 'health', name: t.apply.stepNames.health ?? '', items: healthItems })
  return groups.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i, value: i.value || t.apply.review.notGiven })) }))
})
</script>

<template>
  <div ref="rootEl" class="d3-theme d3-page">
    <div ref="bandEl" class="band d3-band">
      <!-- faint court lines, drawn: decoration only -->
      <CourtLines class="court" />
      <div class="wrap">
        <RouterLink :to="`/courses/${encodeURIComponent(courseId)}`" class="back" data-test="back-to-course"><AppIcon name="chevron-left" />{{ t.apply.backToCourse }}</RouterLink>

        <header :class="['hero', typeClass]">
          <div v-if="course" class="chips">
            <span class="typepill"><span class="dot" aria-hidden="true"><AppIcon :name="typeIcon" /></span>{{ t.courses.types[course.type] }}</span>
            <span v-if="branch" class="tag" data-test="branch">{{ branch }}</span>
          </div>
          <h1>{{ t.apply.title }}</h1>
          <p v-if="course" class="course-name" data-test="course-name">{{ course.name }}</p>
          <p v-if="course" class="by">{{ course.provider.name }}</p>
        </header>

        <template v-if="showForm">
          <nav :aria-label="t.apply.stepsLabel">
            <ol class="chev" data-test="steps">
              <li v-for="(k, i) in keys" :key="k" :class="{ done: i < idx, now: i === idx }" :data-test="`step-${k}`">
                <button v-if="i < idx" type="button" class="st" :aria-label="t.apply.stepAria(i + 1, t.apply.stepNames[k] ?? '', true)" @click="go(k)">
                  <span class="num" aria-hidden="true"><AppIcon name="check" /></span>
                  <span class="name">{{ t.apply.stepNames[k] }}</span>
                </button>
                <span v-else class="st" :aria-current="i === idx ? 'step' : undefined">
                  <span class="num" aria-hidden="true">{{ i + 1 }}</span>
                  <span class="name">{{ t.apply.stepNames[k] }}</span>
                </span>
              </li>
            </ol>
          </nav>
          <p class="progress" data-test="progress">
            <span>{{ t.apply.progress(idx + 1, keys.length, stepName) }}</span>
          </p>
        </template>
      </div>
    </div>

    <div class="wrap">
      <div v-if="status !== 'ready'" class="state pane">
        <SkeletonRows v-if="status === 'loading'" :rows="5" />
        <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
        <EmptyState v-else-if="status === 'notfound'" :title="t.course.notFoundTitle" :text="t.course.notFoundText" :level="1">
          <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.course.findCourses }}</RouterLink>
        </EmptyState>
      </div>

      <template v-else-if="course && account">
        <div v-if="!isUser" class="state pane">
          <EmptyState :title="t.apply.managerTitle" :text="t.apply.managerText" :level="1" data-test="manager-note">
            <RouterLink to="/panel" class="btn">{{ t.apply.managerAction }}</RouterLink>
          </EmptyState>
        </div>

        <div v-else-if="!open" class="state pane">
          <EmptyState :title="t.apply.closedTitle" :text="t.apply.closedText" :level="1" data-test="closed">
            <RouterLink :to="`/courses/${encodeURIComponent(course.id)}`" class="btn secondary">{{ t.apply.backToCourse }}</RouterLink>
          </EmptyState>
        </div>

        <form v-else class="layout" novalidate autocomplete="off" @submit.prevent="onSubmit">
          <section :class="['pane', 'card', `s-${stepKey}`]" aria-labelledby="apply-step-title" :data-step="stepKey">
            <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
            <PageMessage v-if="duplicate" kind="error">
              <span data-test="duplicate">{{ t.apply.duplicate }}</span>
              <RouterLink to="/applications" class="inline-link" data-test="duplicate-link">{{ t.apply.duplicateLink }}</RouterLink>
            </PageMessage>

            <h2 id="apply-step-title" ref="headingEl" class="h" tabindex="-1" data-test="step-title">{{ stepTitle }}</h2>
            <p v-if="lead" class="lead">{{ lead }}</p>

            <!-- 1 Kim için -->
            <template v-if="stepKey === 'who'">
              <div id="apply-relationship" class="choices" role="radiogroup" aria-labelledby="apply-step-title">
                <label v-for="r in RELATIONSHIPS" :key="r" class="choice">
                  <input v-model="form.relationship" type="radio" name="relationship" :value="r" :data-test="`who-${r}`" />
                  <span class="pick" aria-hidden="true"><AppIcon name="check" /></span>
                  <span class="c-text"><strong>{{ t.apply.who[r] }}</strong><span class="c-desc">{{ t.apply.whoDesc[r] }}</span></span>
                </label>
              </div>
              <p v-if="t.apply.whoHint[form.relationship]" class="muted hint">{{ t.apply.whoHint[form.relationship] }}</p>
              <p v-if="shown.relationship" class="err" role="alert">{{ shown.relationship }}</p>
              <div v-if="course.badges.tryoutRequired" class="callout" role="note" data-test="tryout-note">
                <span class="dot" aria-hidden="true"><AppIcon name="flag" /></span>
                <p>{{ t.apply.tryoutNote }}</p>
              </div>
            </template>

            <!-- 2 Kursiyer -->
            <template v-else-if="stepKey === 'person'">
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
                <p v-if="ageToday && !shown.birthDate" class="age bad" role="alert" data-test="age-today">{{ ageToday }} {{ ageRule }}</p>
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
            </template>

            <!-- 3 Veli: only under 18 -->
            <div v-else-if="stepKey === 'guardian'" data-test="guardian">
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

            <!-- 4 Sağlık: the warnings of the course, then the optional answers with their own consent -->
            <div v-else-if="stepKey === 'health'" data-test="health-block">
              <section v-if="warnings || course.healthReportRequired" class="part" aria-labelledby="warn-title">
                <h3 id="warn-title" class="sub">{{ t.apply.warningsTitle }}</h3>
                <div v-if="warnings" class="alert warning" role="note" data-test="health-warnings">
                  <p class="text">{{ course.healthWarnings }}</p>
                </div>
                <div v-if="warnings" id="apply-warningsAck">
                  <ConsentBox v-model="form.warningsAck" :label="t.apply.warningsAck" link-text="" :to="null" :error="shown.warningsAck" data-test="warnings-ack" />
                </div>
                <p v-if="course.healthReportRequired" class="alert info" role="note" data-test="health-report">{{ t.apply.healthReport }}</p>
              </section>

              <section class="part" aria-labelledby="health-title">
                <h3 v-if="warnings || course.healthReportRequired" id="health-title" class="sub">{{ t.apply.healthTitle }} <span class="opt">{{ t.ui.optional }}</span></h3>
                <p class="muted who-note">{{ t.apply.healthWho }}</p>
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
              </section>
            </div>

            <!-- 5 Onay: the answers to look over, a note, the consents, then the send -->
            <div v-else data-test="consent-step">
              <section class="part" aria-labelledby="review-title" data-test="review">
                <h3 id="review-title" class="sub">{{ t.apply.review.title }}</h3>
                <div v-for="g in review" :key="g.key" class="grp" :data-test="`review-${g.key}`">
                  <div class="grp-head">
                    <h4>{{ g.name }}</h4>
                    <button type="button" class="edit" :aria-label="t.apply.review.editAria(g.name)" :data-test="`edit-${g.key}`" @click="go(g.key)">{{ t.apply.review.edit }}</button>
                  </div>
                  <dl>
                    <div v-for="i in g.items" :key="i.label" class="row"><dt>{{ i.label }}</dt><dd>{{ i.value }}</dd></div>
                  </dl>
                </div>
              </section>

              <section class="part" aria-labelledby="notes-title">
                <h3 id="notes-title" class="visually-hidden">{{ t.apply.notesTitle }}</h3>
                <FormField id="apply-notes" :label="t.apply.notes" optional :hint="t.apply.notesHint" :error="shown.notes" width="full" v-slot="f">
                  <textarea :id="f.id" v-model="form.notes" rows="4" :maxlength="APPLY_LIMITS.notes" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="notes" />
                </FormField>
              </section>

              <section class="part" aria-labelledby="consents-title">
                <h3 id="consents-title" class="sub">{{ t.apply.consentsTitle }}</h3>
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
              </section>
            </div>

            <!-- Geri / Devam; on phones this is the bar at the bottom -->
            <div class="actions">
              <button v-if="idx > 0" type="button" class="btn quiet" data-test="prev" @click="prev"><AppIcon name="chevron-left" />{{ t.apply.back }}</button>
              <span v-else />
              <button v-if="!isLast" type="submit" class="btn" data-test="next">{{ t.apply.next }}<AppIcon name="chevron-right" /></button>
              <button v-else type="submit" class="btn" :disabled="busy" data-test="submit">{{ busy ? t.apply.submitting : t.apply.submit }}</button>
            </div>
          </section>

          <aside class="side">
            <section :class="['tip', `s-${stepKey}`]" data-test="tip" :aria-label="tip.title">
              <span class="dot" aria-hidden="true"><AppIcon :name="TIP_ICONS[stepKey]" /></span>
              <h3>{{ tip.title }}</h3>
              <p>{{ tip.text }}</p>
            </section>
            <section class="sum pane" aria-labelledby="sum-title" data-test="summary">
              <h3 id="sum-title">{{ t.apply.summary.title }}</h3>
              <dl>
                <dt>{{ t.apply.summary.course }}</dt><dd>{{ course.name }}</dd>
                <dt>{{ t.apply.summary.provider }}</dt><dd>{{ course.provider.name }}</dd>
                <template v-if="when.length">
                  <dt>{{ t.apply.summary.when }}</dt><dd><span v-for="w in when" :key="w" class="line">{{ w }}</span></dd>
                </template>
                <dt>{{ t.apply.summary.price }}</dt><dd><PriceText :price="course" /></dd>
              </dl>
            </section>
          </aside>
        </form>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Design 3.0 (tokens.css --d3-*): values come from tokens; the shared pieces inside follow .d3-theme. */
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
/* each step has its own colour: the bar before its heading and its tip card */
.s-who { --c: var(--d3-type-sports); }
.s-person { --c: var(--d3-type-music); }
.s-guardian { --c: var(--d3-type-art); }
.s-health { --c: var(--d3-type-education); }
.s-consent { --c: var(--d3-type-crafts); }

/* ---- the navy band ---- */
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding-bottom: var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible), .band :deep(button:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.back { display: inline-flex; align-items: center; gap: var(--s1); margin-top: var(--s4); min-height: var(--target); color: var(--d3-on-band); font-weight: 700; }
.back:hover { color: var(--d3-on-band); text-decoration: underline; }
.hero { margin: var(--s3) 0 0; }
.chips { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
.typepill { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--d3-h-type); padding: 0 var(--s4) 0 var(--s2); border-radius: var(--radius-pill); background: var(--c); color: var(--d3-on-type); font-weight: 800; }
.dot { display: grid; place-items: center; flex: none; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--d3-on-type); color: var(--c); }
.dot :deep(.icon) { width: var(--d3-size-dot-icon); height: var(--d3-size-dot-icon); stroke-width: 2.2; }
/* the branch: blue on every page (owner, 2026-12-18) */
.tag { display: inline-flex; align-items: center; min-height: var(--d3-h-type); padding: 0 var(--s4); border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font-weight: 800; }
h1 { margin: var(--s4) 0 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); overflow-wrap: anywhere; }
.course-name { margin: var(--s3) 0 0; font-size: var(--d3-fs-lead); font-weight: 800; color: var(--d3-on-band); overflow-wrap: anywhere; }
.by { margin: var(--s1) 0 0; color: var(--d3-on-band-soft); font-weight: 600; }

/* ---- the arrow steps (as in the course finder: done green, current blue, the rest faint) ---- */
.chev { display: flex; gap: 0; list-style: none; margin: var(--s5) 0 0; padding: 0; }
.chev li {
  flex: 1 1 0; min-width: 0; margin-inline-start: calc(-1 * var(--s2));
  background: var(--d3-glass-strong); color: var(--d3-on-band-soft); font-weight: var(--fw-brand);
  clip-path: polygon(0 0, calc(100% - var(--s3)) 0, 100% 50%, calc(100% - var(--s3)) 100%, 0 100%, var(--s3) 50%);
}
.chev li:first-child { margin-inline-start: 0; clip-path: polygon(0 0, calc(100% - var(--s3)) 0, 100% 50%, calc(100% - var(--s3)) 100%, 0 100%); border-radius: var(--radius-pill) 0 0 var(--radius-pill); }
.chev li:last-child { clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, var(--s3) 50%); border-radius: 0 var(--radius-pill) var(--radius-pill) 0; }
.chev li.done { background: var(--d3-type-sports); color: var(--d3-on-type); }
.chev li.now { background: var(--d3-action); color: var(--d3-on-action); }
.st { display: flex; align-items: center; gap: var(--s2); width: 100%; min-height: var(--d3-h-chev); padding: 0 var(--s4) 0 var(--s5); border: 0; background: none; color: inherit; font: inherit; text-align: start; }
.chev li:first-child .st { padding-inline-start: var(--s3); }
button.st { cursor: pointer; }
.chev li.done .st:focus-visible { outline-color: var(--d3-on-type); outline-offset: calc(-2 * var(--ring)); }
.num { display: grid; place-items: center; flex: none; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--d3-glass-strong); font-weight: 900; }
.num :deep(.icon) { width: var(--d3-size-dot-icon); height: var(--d3-size-dot-icon); stroke-width: 2.4; }
.chev li.done .num { background: var(--d3-on-type); color: var(--d3-type-sports); }
.chev li.now .num { background: var(--d3-on-action); color: var(--d3-action); }
.name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.progress { display: flex; justify-content: space-between; gap: var(--s3); margin: var(--s3) 0 0; color: var(--d3-on-band-soft); font-weight: 600; }

/* ---- the body: cards rising over the band ---- */
.layout, .state { margin-top: calc(-1 * var(--d3-overlap-phone)); position: relative; }
.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); align-items: start; }
.pane { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.card { max-width: none; margin: 0; padding: var(--s5); } /* not the global 560px form card: the step fills its column (owner, 2026-12-18) */
.h { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s3); font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: -0.025em; }
.h::before { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--c, var(--d3-action)); }
.h:focus { outline: none; }
.h:focus-visible { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); border-radius: var(--s1); }
.lead { margin: 0 0 var(--s5); color: var(--muted); font-size: var(--fs-item); max-width: var(--w-text); }
.sub { margin: 0 0 var(--s3); font-size: var(--fs-item); font-weight: 800; }
.part + .part { margin-top: var(--s6); }
.card :deep(.form-field) { margin-bottom: var(--s5); }
.card :deep(.field-row) { margin-bottom: var(--s5); gap: var(--s5) var(--s4); }
.card :deep(.field-row > .form-field) { margin-bottom: 0; }
.card :deep(.consent) { margin-bottom: var(--s3); }
.group { border: 0; margin: 0; min-width: 0; padding: 0; }
/* a group of choices inside a card is a field label, not a section title */
.group legend { font-weight: var(--fw-label); margin-bottom: var(--s1); padding: 0; }
.block-field { margin: 0 0 var(--s5); padding: 0; }
.hint { margin: var(--s2) 0 0; }
.who-note { margin: 0 0 var(--s4); max-width: var(--w-text); }
.label { font-weight: var(--fw-label); margin: 0 0 var(--s1); }
.locked-value { margin: 0; min-height: var(--target); display: flex; align-items: center; }
.err { margin: var(--s2) 0 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
.opt { font-weight: var(--fw-regular); color: var(--muted); font-size: var(--fs-base); }
.text { white-space: pre-line; overflow-wrap: anywhere; margin: 0; }
.inline-link { margin-inline-start: var(--s2); }
.age { display: inline-flex; align-items: center; margin: var(--s3) 0 0; padding: var(--s1) var(--s3); border-radius: var(--radius-pill); background: var(--d3-action-soft); color: var(--ink); font-weight: 700; }
.age.bad { border-radius: var(--d3-radius-control); background: var(--error-soft); color: var(--error); }

/* Kim için: three rows, the chosen one blue */
.choices { display: grid; gap: var(--s2); }
.choice { position: relative; display: flex; align-items: center; gap: var(--s3); min-height: var(--d3-h-choice); padding: var(--s3) var(--s4); border-radius: var(--d3-radius-card); background: var(--field); cursor: pointer; }
.choice:hover { background: var(--field-hover); }
.choice input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.pick { display: grid; place-items: center; flex: none; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--surface); color: var(--surface); }
.pick :deep(.icon) { width: var(--d3-size-dot-icon); height: var(--d3-size-dot-icon); stroke-width: 2.4; }
.c-text { display: grid; min-width: 0; }
.c-text strong { font-size: var(--fs-item); font-weight: 800; }
.c-desc { color: var(--muted); font-size: var(--fs-small); }
.choice:has(input:checked) { background: var(--d3-action); color: var(--d3-on-action); }
.choice:has(input:checked):hover { background: var(--d3-action-hover); }
.choice:has(input:checked) .pick { background: var(--d3-on-action); color: var(--d3-action); }
.choice:has(input:checked) .c-desc { color: var(--d3-on-action); }
.choice:has(input:focus-visible) { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
.callout { display: flex; align-items: flex-start; gap: var(--s3); margin-top: var(--s5); padding: var(--s4); border-radius: var(--d3-radius-card); background: var(--d3-action-soft); }
.callout p { margin: 0; align-self: center; }
.callout .dot { background: var(--d3-type-music); color: var(--d3-on-type); }

/* Onay: the answers, group by group */
.grp { padding: var(--s3) var(--s4); border-radius: var(--d3-radius-card); background: var(--field); }
.grp + .grp { margin-top: var(--s2); }
.grp-head { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); }
.grp h4 { margin: 0; font-size: var(--fs-text); font-weight: 800; }
.edit { min-height: var(--target); padding: 0 var(--s3); border: 0; border-radius: var(--radius-pill); background: none; color: var(--primary-text); font: inherit; font-weight: var(--fw-label); cursor: pointer; }
.edit:hover { background: var(--primary-soft); }
.grp dl { margin: 0; display: grid; gap: var(--s1); }
.row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: var(--s3); }
.row dt { color: var(--muted); }
.row dd { margin: 0; font-weight: 700; overflow-wrap: anywhere; }

/* Geri / Devam */
.actions { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); margin-top: var(--s6); }
.actions .btn { min-height: var(--d3-h-field); padding-inline: var(--s6); font-size: var(--fs-item); font-weight: 900; }
.actions .btn.quiet { padding-inline: var(--s4); font-weight: 800; }

/* ---- the side: the step's tip and the course summary ---- */
.side { display: grid; gap: var(--s3); min-width: 0; }
.tip { padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--c); color: var(--d3-on-type); }
.tip .dot { background: var(--d3-on-type); color: var(--c); }
.tip h3 { margin: var(--s3) 0 0; font-size: var(--d3-fs-lead); font-weight: 900; letter-spacing: -0.01em; }
.tip p { margin: var(--s1) 0 0; font-weight: 500; }
.sum h3 { margin: 0; font-size: var(--fs-item); font-weight: 800; }
.sum dl { margin: var(--s3) 0 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s3); } /* label above value: long names never squeeze (owner, 2026-12-19) */
.sum dt { color: var(--muted); font-size: var(--fs-small); }
.sum dd { margin: 0; font-weight: 700; overflow-wrap: break-word; }
.sum .line { display: block; }
.sum dd :deep(.price .now) { font-size: var(--fs-text); font-weight: 800; }

@media (min-width: 960px) {
  .layout, .state { margin-top: calc(-1 * var(--d3-overlap)); }
  .layout { grid-template-columns: minmax(0, 1fr) var(--d3-w-apply-aside); column-gap: var(--s5); }
  .card { padding: var(--s6); }
  .side { position: sticky; top: var(--s4); }
}
@media (max-width: 599px) {
  .band { padding-bottom: calc(var(--d3-overlap-phone) + var(--s4)); }
  h1 { font-size: var(--d3-fs-h1-phone); }
  .pane, .card { padding: var(--s4); }
  .d3-page { padding-bottom: calc(var(--d3-h-field) + var(--s6) * 2); }
  /* phones: only the current step's name; the others are coloured arrows (the names stay for screen readers) */
  .chev li { flex: 0 0 auto; }
  .chev li.now { flex: 1 1 auto; }
  .chev li:not(.now) .name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .chev li:not(.now) .st { padding-inline: var(--s3) var(--s2); }
  .chev li:not(.now):first-child .st { padding-inline-start: var(--s2); }
  /* Geri / Devam stay in reach at the bottom */
  .actions {
    position: fixed; inset: auto 0 0 0; z-index: 20; margin: 0;
    padding: var(--s3) var(--s4) calc(var(--s3) + env(safe-area-inset-bottom)); background: var(--raised); box-shadow: var(--shadow-bar);
  }
}
</style>
