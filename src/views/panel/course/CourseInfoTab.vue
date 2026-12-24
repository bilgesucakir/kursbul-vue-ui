<script setup lang="ts">
/** Bilgiler tab (docs/tabs/panel-courses.md section 2): what the course is, who it is for, where, accessibility. */
import { computed } from 'vue'
import BranchPicker from '@/components/panel/course/BranchPicker.vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'
import { useCourseEditor } from '@/panel/courseEditor'
import {
  allowedLocationModes,
  APPROACHES,
  changeType,
  COURSE_DISABILITY_TYPES,
  COURSE_TYPES,
  GENDERS,
  GRADE_VALUES,
  isSports,
  LESSON_FORMATS,
  LEVELS,
  LIMITS,
  usesGrades,
} from '@/panel/courseForm'
import type { CourseType } from '@/api/types'
import type { DisabilityType } from '@/api/types'

const { form, errors, readOnly, providerType, locations, locationsStatus, save } = useCourseEditor()

const sports = computed(() => isSports(form.type))
const grades = computed(() => usesGrades(form.type))
const modes = computed(() => {
  const list = allowedLocationModes(providerType.value)
  return form.locationMode && !list.includes(form.locationMode) ? [...list, form.locationMode] : list
})
/** A kurum (not an individual) picks only in person (one of its locations) or online. */
const twoWay = computed(() => providerType.value !== 'INDIVIDUAL')
function setDelivery(mode: 'VENUE' | 'ONLINE'): void {
  if (form.locationMode === mode) return
  form.locationMode = mode
  form.locationId = ''
}
const locationLabel = (l: { label: string | null; districtName: string }) =>
  [l.label || t.provider.locations.unnamed, l.districtName].filter(Boolean).join(' · ')

function toggleDisability(type: DisabilityType, on: boolean): void {
  form.disabilityTypes = on ? [...form.disabilityTypes, type] : form.disabilityTypes.filter((x) => x !== type)
}
</script>

<template>
  <form id="course-form" class="course-form" novalidate @submit.prevent="save">
    <fieldset class="bare" :disabled="readOnly">
      <section aria-labelledby="sec-basics">
        <h2 id="sec-basics">{{ t.courses.section.basics }}</h2>
        <div class="surface">
          <FormField :label="t.courses.name" :error="errors.name" v-slot="f">
            <input :id="f.id" v-model="form.name" type="text" required :maxlength="LIMITS.name" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.courses.type" width="short" :error="errors.type" v-slot="f">
            <select
              :id="f.id"
              :value="form.type"
              :aria-describedby="f.describedby"
              :aria-invalid="f.invalid"
              @change="changeType(form, ($event.target as HTMLSelectElement).value as CourseType | '')"
            >
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="c in COURSE_TYPES" :key="c" :value="c">{{ t.courses.types[c] }}</option>
            </select>
          </FormField>
          <FormField :label="t.courses.lessonFormat" width="short" :error="errors.lessonFormat" v-slot="f">
            <select :id="f.id" v-model="form.lessonFormat" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="c in LESSON_FORMATS" :key="c" :value="c">{{ t.courses.formats[c] }}</option>
            </select>
          </FormField>
          <FormField :label="t.courses.description" :error="errors.description" optional v-slot="f">
            <textarea :id="f.id" v-model="form.description" rows="6" :maxlength="LIMITS.description" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </div>
      </section>

      <section aria-labelledby="sec-branch">
        <h2 id="sec-branch">{{ t.courses.section.branch }}</h2>
        <div class="surface">
          <BranchPicker :form="form" :errors="errors" />
        </div>
      </section>

      <section aria-labelledby="sec-place">
        <h2 id="sec-place">{{ t.courses.section.place }}</h2>
        <div class="surface">
          <template v-if="twoWay">
            <fieldset class="choices" tabindex="-1" data-test="delivery" :aria-invalid="errors.locationMode ? 'true' : undefined">
              <legend>{{ t.courses.delivery }}</legend>
              <div class="chips">
                <label class="chip"><input type="radio" name="course-delivery" value="VENUE" :checked="form.locationMode === 'VENUE'" @change="setDelivery('VENUE')" /><span>{{ t.courses.deliveryInPerson }}</span></label>
                <label class="chip"><input type="radio" name="course-delivery" value="ONLINE" :checked="form.locationMode === 'ONLINE'" @change="setDelivery('ONLINE')" /><span>{{ t.courses.deliveryOnline }}</span></label>
              </div>
            </fieldset>
            <p v-if="errors.locationMode" class="field-error" role="alert">{{ errors.locationMode }}</p>
          </template>
          <FormField v-else :label="t.courses.place" width="short" :error="errors.locationMode" v-slot="f">
            <select :id="f.id" v-model="form.locationMode" :aria-describedby="f.describedby" :aria-invalid="f.invalid" @change="form.locationId = ''">
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="m in modes" :key="m" :value="m">{{ t.courses.placeModes[m] }}</option>
            </select>
          </FormField>
          <template v-if="form.locationMode === 'VENUE'">
            <p v-if="locationsStatus === 'error'" class="field-error" role="alert">{{ t.courses.venueLoadFailed }}</p>
            <p v-else-if="locationsStatus === 'ready' && locations.length === 0" class="muted">
              {{ t.courses.venueNone }}
              <RouterLink to="/panel/provider/locations">{{ t.courses.venueAdd }}</RouterLink>
            </p>
            <FormField v-else :label="twoWay ? t.courses.place : t.courses.venue" :error="errors.location" v-slot="f">
              <select :id="f.id" v-model="form.locationId" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
                <option value="">{{ t.provider.choose }}</option>
                <option v-for="l in locations" :key="l.id" :value="l.id">{{ locationLabel(l) }}</option>
              </select>
            </FormField>
          </template>
          <p v-else-if="errors.location" class="field-error" role="alert">{{ errors.location }}</p>
        </div>
      </section>

      <section aria-labelledby="sec-who">
        <h2 id="sec-who">{{ t.courses.section.who }}</h2>
        <div class="surface">
          <FormField v-if="sports" :label="t.courses.gender" width="short" :error="errors.gender" v-slot="f">
            <select :id="f.id" v-model="form.gender" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
              <option v-for="g in GENDERS" :key="g" :value="g">{{ t.courses.genders[g] }}</option>
            </select>
          </FormField>

          <template v-if="grades">
            <div class="checks">
              <label class="check"><input v-model="form.allGradeLevels" type="checkbox" /><span>{{ t.courses.allGrades }}</span></label>
            </div>
            <div v-if="!form.allGradeLevels" class="field-row">
              <FormField :label="t.courses.gradeMin" width="short" :error="errors.grades" v-slot="f">
                <select :id="f.id" v-model="form.gradeMin" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
                  <option value="">{{ t.provider.choose }}</option>
                  <option v-for="g in GRADE_VALUES" :key="g" :value="String(g)">{{ t.courses.grade(g) }}</option>
                </select>
              </FormField>
              <FormField :label="t.courses.gradeMax" width="short" v-slot="f">
                <select :id="f.id" v-model="form.gradeMax" :aria-invalid="errors.grades ? 'true' : undefined">
                  <option value="">{{ t.provider.choose }}</option>
                  <option v-for="g in GRADE_VALUES" :key="g" :value="String(g)">{{ t.courses.grade(g) }}</option>
                </select>
              </FormField>
            </div>
            <p v-else-if="errors.grades" class="field-error" role="alert">{{ errors.grades }}</p>
          </template>
          <template v-else-if="form.type">
            <fieldset class="age-range">
              <legend>{{ t.courses.ageRange }}</legend>
              <div class="age-range-row">
              <FormField :label="t.courses.ageMin" :error="errors.age" v-slot="f">
                <input :id="f.id" v-model="form.ageMin" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
              </FormField>
              <span class="age-dash" aria-hidden="true">–</span>
              <FormField :label="t.courses.ageMax" optional v-slot="f">
                <input :id="f.id" v-model="form.ageMax" type="text" inputmode="numeric" maxlength="3" :aria-invalid="errors.age ? 'true' : undefined" />
              </FormField>
              </div>
            </fieldset>
          </template>

          <FormField :label="t.courses.level" width="short" optional v-slot="f">
            <select :id="f.id" v-model="form.level">
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="l in LEVELS" :key="l" :value="l">{{ t.courses.levels[l] }}</option>
            </select>
          </FormField>

          <div class="checks">
            <label class="check"><input v-model="form.freeTrial" type="checkbox" /><span>{{ t.courses.freeTrial }}</span></label>
            <template v-if="sports">
              <label class="check"><input v-model="form.tryoutRequired" type="checkbox" /><span>{{ t.courses.tryout }}</span></label>
              <label class="check"><input v-model="form.para" type="checkbox" /><span>{{ t.courses.para }}</span></label>
              <label class="check"><input v-model="form.healthReportRequired" type="checkbox" aria-describedby="health-report-hint" /><span>{{ t.courses.healthReport }}</span></label>
            </template>
          </div>
          <template v-if="sports">
            <p v-if="errors.tryoutRequired" class="field-error" role="alert">{{ errors.tryoutRequired }}</p>
            <p v-if="errors.para" class="field-error" role="alert">{{ errors.para }}</p>
            <p id="health-report-hint" class="muted hint-line">{{ t.courses.healthReportHint }}</p>
            <p v-if="errors.healthReportRequired" class="field-error" role="alert">{{ errors.healthReportRequired }}</p>
          </template>
        </div>
      </section>

      <section aria-labelledby="sec-access">
        <h2 id="sec-access">{{ t.courses.section.access }}</h2>
        <div class="surface">
          <FormField :label="t.courses.approach" width="normal" :error="errors.disabilityApproach" v-slot="f">
            <select :id="f.id" v-model="form.disabilityApproach" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="a in APPROACHES" :key="a" :value="a">{{ t.courses.approaches[a] }}</option>
            </select>
          </FormField>
          <template v-if="form.disabilityApproach && form.disabilityApproach !== 'STANDARD'">
            <fieldset class="group" tabindex="-1" :aria-invalid="errors.disabilityTypes ? 'true' : undefined">
              <legend>{{ t.courses.disabilityTypes }}</legend>
              <div class="chips">
                <label v-for="type in COURSE_DISABILITY_TYPES" :key="type" class="chip">
                  <input type="checkbox" :checked="form.disabilityTypes.includes(type)" @change="toggleDisability(type, ($event.target as HTMLInputElement).checked)" />
                  <span>{{ t.provider.info.disabilityTypeLabels[type] }}</span>
                </label>
              </div>
              <p v-if="errors.disabilityTypes" class="field-error" role="alert">{{ errors.disabilityTypes }}</p>
            </fieldset>
            <FormField v-if="form.disabilityTypes.includes('OTHER')" :label="t.provider.info.disabilityOther" :error="errors.disabilityOtherText" v-slot="f">
              <input :id="f.id" v-model="form.disabilityOtherText" type="text" :maxlength="LIMITS.disabilityOther" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
          </template>
          <p v-else-if="errors.disabilityTypes" class="field-error" role="alert">{{ errors.disabilityTypes }}</p>
          <FormField :label="t.courses.adaptations" :error="errors.adaptationsText" optional v-slot="f">
            <textarea :id="f.id" v-model="form.adaptationsText" rows="3" :maxlength="LIMITS.adaptations" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <div class="checks">
            <label class="check"><input v-model="form.companionAllowed" type="checkbox" /><span>{{ t.courses.companion }}</span></label>
          </div>
          <FormField :label="t.courses.healthWarnings" :hint="t.courses.healthWarningsHint" :error="errors.healthWarnings" optional v-slot="f">
            <textarea :id="f.id" v-model="form.healthWarnings" rows="3" :maxlength="LIMITS.healthWarnings" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </div>
      </section>

      <section aria-labelledby="sec-instructors">
        <h2 id="sec-instructors">{{ t.courses.section.instructors }}</h2>
        <div class="surface">
          <FormField :label="t.courses.instructorCount" width="num" :error="errors.instructorCount" optional v-slot="f">
            <input :id="f.id" v-model="form.instructorCount" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
          <FormField :label="t.courses.instructorNames" :hint="t.courses.instructorNamesHint" :error="errors.instructorNames" optional v-slot="f">
            <input :id="f.id" v-model="form.instructorNames" type="text" :maxlength="LIMITS.instructorNames" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </div>
      </section>
    </fieldset>
  </form>
</template>

<style scoped>
/* full panel width like the other panel pages (owner 2026-12-24) */
.course-form { max-width: none; }
.course-form section { margin-bottom: var(--s4); }
.course-form section h2 { margin-bottom: var(--s2); font-size: var(--fs-item); }
.bare { border: 0; padding: 0; margin: 0; min-width: 0; }
.field-row { margin-bottom: var(--gap-block); }
.choices { border: 0; padding: 0; margin: 0 0 var(--s4); min-width: 0; }
.choices legend { font-weight: var(--fw-label); padding: 0; margin-bottom: var(--s2); float: left; width: 100%; }
.choices legend + * { clear: both; }
.chips .chip { position: relative; white-space: normal; padding-block: var(--s1); }
.group { border: 0; background: var(--inset-bg); border-radius: var(--card-radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s4); min-width: 0; }
.group legend { font-weight: var(--fw-label); padding: 0; float: left; width: 100%; margin-bottom: var(--s2); }
.group legend + * { clear: both; }
.hint-line { margin: calc(-1 * var(--s2)) 0 var(--s4); }
.field-error { color: var(--d3-saved); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 var(--s3); }
</style>
