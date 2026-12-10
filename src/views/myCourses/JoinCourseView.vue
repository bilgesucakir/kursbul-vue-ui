<script setup lang="ts">
/**
 * Davet kodu ile katıl (docs/tabs/my-courses.md section 4, API doc 31 "User side"). Step 1: the code the kurum gave (trimmed,
 * upper case, spaces and dashes ignored as the API does) is looked up and the course is shown. Step 2: the person who joins
 * (name, birth date, gender or grade only when the course asks, the guardian under 18, the consents) and "Katılım isteği gönder".
 * The kurum answers later; until then there is no access. The code only ever travels in the request body. Nothing typed here
 * is saved anywhere (no draft, no storage), logged or put in the address.
 */
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { accountApi } from '@/api/auth'
import { ApiError } from '@/api/client'
import { courseJoinUserApi } from '@/api/courseJoins'
import type { JoinLookup } from '@/api/courseJoins'
import { legalApi } from '@/api/legal'
import type { LegalVersions } from '@/api/types'
import ConsentBox from '@/components/applications/ConsentBox.vue'
import BirthDateSelect from '@/components/BirthDateSelect.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { setFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import {
  ageOn,
  ageRuleText,
  GENDERS,
  GRADES,
  gradeRuleText,
  GUARDIAN_RELATIONSHIPS,
  istanbulToday,
} from '@/applications/applyForm'
import {
  buildJoinRequest,
  emptyJoinForm,
  fieldForJoinErrorCode,
  fillJoinGuardian,
  joinErrorMessage,
  looksLikeJoinCode,
  normalizeJoinCode,
  validateJoin,
} from '@/join/joinForm'
import type { JoinErrors, JoinField } from '@/join/joinForm'
import { lang, t } from '@/i18n'
import { legalDocs } from '@/legal/legalDocs'

const router = useRouter()
const { notice, show, clear } = useNotice()
usePageTitle(() => t.myCourses.join.title)

const today = istanbulToday()
const codeInput = ref('')
/** The normalised code that was looked up; it goes in the body of the join. */
const code = ref('')
const codeError = ref<string | null>(null)
const lookup = ref<JoinLookup | null>(null)
const looking = ref(false)

const form = reactive(emptyJoinForm())
const errors = ref<JoinErrors>({})
const attempted = ref(false)
const busy = ref(false)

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

function legalPath(key: 'privacy' | 'guardian'): string | null {
  return legalDocs.find((d) => d.versionKey === key && d.lang === lang.value)?.path ?? null
}

async function findCourse(): Promise<void> {
  const accountId = session.state.accountId
  if (!accountId || looking.value) return
  clear()
  codeError.value = null
  const normalised = normalizeJoinCode(codeInput.value)
  // A string that cannot be a code is not sent (every lookup counts against the limit)
  if (!looksLikeJoinCode(codeInput.value)) {
    codeError.value = t.myCourses.join.codeShape
    return
  }
  looking.value = true
  try {
    const found = await courseJoinUserApi.lookup(accountId, normalised)
    code.value = normalised
    lookup.value = found
    // the guardian block starts with the account holder, like the application form
    try {
      const a = await accountApi.get(accountId)
      fillJoinGuardian(form, a)
    } catch {
      // the guardian fields just start empty
    }
    void loadVersions()
  } catch (e) {
    codeError.value = joinErrorMessage(e)
  } finally {
    looking.value = false
  }
}

function changeCode(): void {
  lookup.value = null
  code.value = ''
  Object.assign(form, emptyJoinForm())
  errors.value = {}
  attempted.value = false
  clear()
}

const course = computed(() => lookup.value)
const age = computed(() => ageOn(form.birthDate, today))
const minor = computed(() => age.value !== null && age.value < 18)
const ageRule = computed(() => (course.value && !course.value.gradeRequired ? ageRuleText(course.value) : ''))
const gradeRule = computed(() => (course.value && course.value.gradeRequired ? gradeRuleText(course.value) : ''))

watch(minor, (on) => {
  if (!on) form.guardianConsent = false
})

/** What is said at once at a field already filled (age, grade, gender). */
const live = computed<JoinErrors>(() => {
  if (!course.value) return {}
  const all = validateJoin(form, course.value, today)
  const out: JoinErrors = {}
  if (form.birthDate && all.birthDate) out.birthDate = all.birthDate
  if (form.grade !== '' && all.grade) out.grade = all.grade
  if (form.gender && all.gender) out.gender = all.gender
  return out
})
const shown = computed<JoinErrors>(() => (attempted.value ? { ...live.value, ...errors.value } : live.value))

watch(
  form,
  () => {
    if (attempted.value && course.value) errors.value = validateJoin(form, course.value, today)
  },
  { deep: true },
)

const ORDER: JoinField[] = ['firstName', 'lastName', 'birthDate', 'gender', 'grade', 'guardianFirstName', 'guardianLastName', 'guardianPhone', 'guardianRelationship', 'privacyConsent', 'guardianConsent']

async function focusFirst(): Promise<void> {
  await nextTick()
  for (const f of ORDER) {
    if (!shown.value[f]) continue
    const el = document.querySelector<HTMLElement>(`#join-${f} input, #join-${f} select`)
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
  attempted.value = true
  errors.value = validateJoin(form, c, today)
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
    await courseJoinUserApi.create(accountId, buildJoinRequest(code.value, form, c, versions.value, today))
    setFlash('joinSent')
    await router.push('/my-courses')
  } catch (e) {
    const apiCode = e instanceof ApiError ? e.code : ''
    if (apiCode === 'LEGAL_VERSION_OUTDATED') {
      form.privacyConsent = false
      form.guardianConsent = false
      await loadVersions()
      show('error', t.apply.outdated)
    } else if (apiCode === 'JOIN_CODE_NOT_FOUND') {
      // the code stopped working meanwhile: back to the first step with the one generic message
      changeCode()
      codeError.value = joinErrorMessage(e)
      return
    } else {
      const field = fieldForJoinErrorCode(apiCode)
      if (field) {
        errors.value = { [field]: joinErrorMessage(e) }
        show('error', t.validation.fixFields)
        await focusFirst()
        return
      }
      show('error', joinErrorMessage(e))
    }
    await focusTop()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="join">
    <p class="back"><RouterLink to="/my-courses" class="btn quiet small">{{ t.myCourses.join.back }}</RouterLink></p>

    <!-- Step 1: the code -->
    <form v-if="!course" class="form" novalidate autocomplete="off" @submit.prevent="findCourse">
      <h1>{{ t.myCourses.join.title }}</h1>
      <p class="muted">{{ t.myCourses.join.intro }}</p>
      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />
      <FormField id="join-code" :label="t.myCourses.join.codeLabel" :error="codeError ?? undefined" :hint="t.myCourses.join.codeHint" width="short" v-slot="f">
        <input :id="f.id" v-model="codeInput" type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="code" />
      </FormField>
      <div class="btn-row">
        <button type="submit" class="btn" :disabled="looking || !codeInput.trim()" data-test="lookup">{{ looking ? t.myCourses.join.looking : t.myCourses.join.lookup }}</button>
      </div>
    </form>

    <!-- Step 2: the person who joins -->
    <form v-else class="form" novalidate autocomplete="off" @submit.prevent="submit">
      <h1>{{ course.courseName }}</h1>
      <p class="by muted" data-test="course-info">{{ course.providerName }}</p>
      <p class="btn-row"><button type="button" class="btn quiet small" data-test="change-code" @click="changeCode">{{ t.myCourses.join.changeCode }}</button></p>

      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

      <section aria-labelledby="student-title">
        <h2 id="student-title">{{ t.myCourses.join.studentTitle }}</h2>
        <div class="surface">
          <div class="field-row">
            <FormField id="join-firstName" :label="t.common.firstName" :error="shown.firstName" width="short" v-slot="f">
              <input :id="f.id" v-model="form.firstName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="firstName" />
            </FormField>
            <FormField id="join-lastName" :label="t.common.lastName" :error="shown.lastName" width="short" v-slot="f">
              <input :id="f.id" v-model="form.lastName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="lastName" />
            </FormField>
          </div>

          <div id="join-birthDate" class="block-field">
            <BirthDateSelect v-model="form.birthDate" :min-age="0" :max-age="100" :hint="ageRule || undefined" />
            <p v-if="shown.birthDate" class="err" role="alert" data-test="birthDate-error">{{ shown.birthDate }}</p>
          </div>

          <fieldset v-if="course.genderRequired" id="join-gender" class="group block-field" data-test="gender-block">
            <legend>{{ t.apply.gender }}</legend>
            <div class="chips">
              <label v-for="g in GENDERS" :key="g" class="chip">
                <input v-model="form.gender" type="radio" name="gender" :value="g" :data-test="`gender-${g}`" />
                <span>{{ t.apply.genders[g] }}</span>
              </label>
            </div>
            <p v-if="shown.gender" class="err" role="alert">{{ shown.gender }}</p>
          </fieldset>

          <FormField v-if="course.gradeRequired" id="join-grade" :label="t.apply.grade" :error="shown.grade" :hint="gradeRule" width="short" v-slot="f">
            <select :id="f.id" v-model="form.grade" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="grade">
              <option value="" disabled>{{ t.apply.gradeChoose }}</option>
              <option v-for="g in GRADES" :key="g" :value="String(g)">{{ t.apply.gradeOption(g) }}</option>
            </select>
          </FormField>
        </div>
      </section>

      <section v-if="minor" aria-labelledby="guardian-title" data-test="guardian">
        <h2 id="guardian-title">{{ t.apply.guardianTitle }}</h2>
        <div class="surface">
          <p class="muted">{{ t.apply.guardianIntro }}</p>
          <div class="field-row">
            <FormField id="join-guardianFirstName" :label="t.apply.guardianFirstName" :error="shown.guardianFirstName" width="short" v-slot="f">
              <input :id="f.id" v-model="form.guardianFirstName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="guardianFirstName" />
            </FormField>
            <FormField id="join-guardianLastName" :label="t.apply.guardianLastName" :error="shown.guardianLastName" width="short" v-slot="f">
              <input :id="f.id" v-model="form.guardianLastName" type="text" maxlength="100" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
          </div>
          <div class="field-row">
            <FormField id="join-guardianPhone" :label="t.apply.guardianPhone" :error="shown.guardianPhone" width="short" v-slot="f">
              <input :id="f.id" v-model="form.guardianPhone" type="tel" maxlength="30" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <FormField id="join-guardianRelationship" :label="t.apply.relationship" :error="shown.guardianRelationship" width="short" v-slot="f">
              <select :id="f.id" v-model="form.guardianRelationship" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="guardianRelationship">
                <option value="" disabled>{{ t.apply.relationshipChoose }}</option>
                <option v-for="r in GUARDIAN_RELATIONSHIPS" :key="r" :value="r">{{ t.appView.relationships[r] }}</option>
              </select>
            </FormField>
          </div>
        </div>
      </section>

      <section aria-labelledby="consents-title">
        <h2 id="consents-title">{{ t.apply.consentsTitle }}</h2>
        <div class="surface">
          <div id="join-privacyConsent">
            <ConsentBox
              v-model="form.privacyConsent"
              :label="t.apply.privacyConsent"
              :link-text="t.apply.privacyLink"
              :to="legalPath('privacy')"
              :error="shown.privacyConsent"
              data-test="privacy-consent"
            />
          </div>
          <div v-if="minor" id="join-guardianConsent">
            <ConsentBox
              v-model="form.guardianConsent"
              :label="t.myCourses.join.guardianConsent"
              :link-text="t.apply.guardianLink"
              :to="legalPath('guardian')"
              :error="shown.guardianConsent"
              data-test="guardian-consent"
            />
          </div>
          <p v-if="versionsState === 'loading'" class="muted">{{ t.apply.versionsLoading }}</p>
          <p v-else-if="versionsState === 'error'" class="alert error" role="alert">
            {{ t.apply.versionsFailed }}
            <button type="button" class="btn secondary small" @click="loadVersions">{{ t.ui.retry }}</button>
          </p>
        </div>
      </section>

      <p class="muted">{{ t.myCourses.join.note }}</p>
      <div class="btn-row submit">
        <button type="submit" class="btn" :disabled="busy" data-test="submit">{{ busy ? t.myCourses.join.submitting : t.myCourses.join.submit }}</button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.join { padding-bottom: var(--s6); }
.form { max-width: var(--w-form); display: flex; flex-direction: column; gap: var(--s4); }
.form > h1, .form > .by, .form > p { margin: 0; }
.form > :deep(.page-message:empty) { display: none; }
.form h2 { font-size: var(--fs-section); margin: 0 0 var(--s4); }
.surface p { margin-top: 0; }
.group { border: 0; margin: 0; min-width: 0; padding: 0; }
.group legend { font-weight: var(--fw-label); margin-bottom: var(--s2); padding: 0; }
.block-field { margin: 0 0 var(--s4); padding: 0; }
.err { margin: var(--s2) 0 0; color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); }
.submit { margin-top: var(--s2); }
</style>
