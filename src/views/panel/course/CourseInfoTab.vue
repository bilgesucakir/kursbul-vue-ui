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
        <FormField :label="t.courses.name" :error="errors.name" v-slot="f">
          <input :id="f.id" v-model="form.name" type="text" required :maxlength="LIMITS.name" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="t.courses.type" :error="errors.type" v-slot="f">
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
        <FormField :label="t.courses.lessonFormat" :error="errors.lessonFormat" v-slot="f">
          <select :id="f.id" v-model="form.lessonFormat" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="c in LESSON_FORMATS" :key="c" :value="c">{{ t.courses.formats[c] }}</option>
          </select>
        </FormField>
        <FormField :label="t.courses.description" :error="errors.description" optional v-slot="f">
          <textarea :id="f.id" v-model="form.description" rows="6" :maxlength="LIMITS.description" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </section>

      <section aria-labelledby="sec-branch">
        <h2 id="sec-branch">{{ t.courses.section.branch }}</h2>
        <BranchPicker :form="form" :errors="errors" />
      </section>

      <section aria-labelledby="sec-place">
        <h2 id="sec-place">{{ t.courses.section.place }}</h2>
        <FormField :label="t.courses.place" :error="errors.locationMode" v-slot="f">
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
          <FormField v-else :label="t.courses.venue" :error="errors.location" v-slot="f">
            <select :id="f.id" v-model="form.locationId" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
              <option value="">{{ t.provider.choose }}</option>
              <option v-for="l in locations" :key="l.id" :value="l.id">{{ locationLabel(l) }}</option>
            </select>
          </FormField>
        </template>
        <p v-else-if="errors.location" class="field-error" role="alert">{{ errors.location }}</p>
      </section>

      <section aria-labelledby="sec-who">
        <h2 id="sec-who">{{ t.courses.section.who }}</h2>
        <FormField v-if="sports" :label="t.courses.gender" :error="errors.gender" v-slot="f">
          <select :id="f.id" v-model="form.gender" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option v-for="g in GENDERS" :key="g" :value="g">{{ t.courses.genders[g] }}</option>
          </select>
        </FormField>

        <template v-if="grades">
          <label class="check">
            <input v-model="form.allGradeLevels" type="checkbox" />
            <span>{{ t.courses.allGrades }}</span>
          </label>
          <div v-if="!form.allGradeLevels" class="pair">
            <FormField :label="t.courses.gradeMin" :error="errors.grades" v-slot="f">
              <select :id="f.id" v-model="form.gradeMin" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
                <option value="">{{ t.provider.choose }}</option>
                <option v-for="g in GRADE_VALUES" :key="g" :value="String(g)">{{ t.courses.grade(g) }}</option>
              </select>
            </FormField>
            <FormField :label="t.courses.gradeMax" v-slot="f">
              <select :id="f.id" v-model="form.gradeMax" :aria-invalid="errors.grades ? 'true' : undefined">
                <option value="">{{ t.provider.choose }}</option>
                <option v-for="g in GRADE_VALUES" :key="g" :value="String(g)">{{ t.courses.grade(g) }}</option>
              </select>
            </FormField>
          </div>
          <p v-else-if="errors.grades" class="field-error" role="alert">{{ errors.grades }}</p>
        </template>
        <template v-else-if="form.type">
          <div class="pair">
            <FormField :label="t.courses.ageMin" :error="errors.age" v-slot="f">
              <input :id="f.id" v-model="form.ageMin" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
            </FormField>
            <FormField :label="t.courses.ageMax" optional v-slot="f">
              <input :id="f.id" v-model="form.ageMax" type="text" inputmode="numeric" maxlength="3" :aria-invalid="errors.age ? 'true' : undefined" />
            </FormField>
          </div>
          <p class="muted hint-line">{{ t.courses.ageMaxHint }}</p>
        </template>

        <FormField :label="t.courses.level" optional v-slot="f">
          <select :id="f.id" v-model="form.level">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="l in LEVELS" :key="l" :value="l">{{ t.courses.levels[l] }}</option>
          </select>
        </FormField>

        <label class="check">
          <input v-model="form.freeTrial" type="checkbox" />
          <span>{{ t.courses.freeTrial }}</span>
        </label>
        <template v-if="sports">
          <label class="check">
            <input v-model="form.tryoutRequired" type="checkbox" />
            <span>{{ t.courses.tryout }}</span>
          </label>
          <p v-if="errors.tryoutRequired" class="field-error" role="alert">{{ errors.tryoutRequired }}</p>
          <label class="check">
            <input v-model="form.para" type="checkbox" />
            <span>{{ t.courses.para }}</span>
          </label>
          <p v-if="errors.para" class="field-error" role="alert">{{ errors.para }}</p>
          <label class="check">
            <input v-model="form.healthReportRequired" type="checkbox" aria-describedby="health-report-hint" />
            <span>{{ t.courses.healthReport }}</span>
          </label>
          <p id="health-report-hint" class="muted hint-line">{{ t.courses.healthReportHint }}</p>
          <p v-if="errors.healthReportRequired" class="field-error" role="alert">{{ errors.healthReportRequired }}</p>
        </template>
      </section>

      <section aria-labelledby="sec-access">
        <h2 id="sec-access">{{ t.courses.section.access }}</h2>
        <FormField :label="t.courses.approach" :error="errors.disabilityApproach" v-slot="f">
          <select :id="f.id" v-model="form.disabilityApproach" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="a in APPROACHES" :key="a" :value="a">{{ t.courses.approaches[a] }}</option>
          </select>
        </FormField>
        <template v-if="form.disabilityApproach && form.disabilityApproach !== 'STANDARD'">
          <fieldset class="group" tabindex="-1" :aria-invalid="errors.disabilityTypes ? 'true' : undefined">
            <legend>{{ t.courses.disabilityTypes }}</legend>
            <label v-for="type in COURSE_DISABILITY_TYPES" :key="type" class="check">
              <input type="checkbox" :checked="form.disabilityTypes.includes(type)" @change="toggleDisability(type, ($event.target as HTMLInputElement).checked)" />
              <span>{{ t.provider.info.disabilityTypeLabels[type] }}</span>
            </label>
            <p v-if="errors.disabilityTypes" class="field-error" role="alert">{{ errors.disabilityTypes }}</p>
          </fieldset>
          <FormField v-if="form.disabilityTypes.includes('OTHER')" :label="t.provider.info.disabilityOther" :error="errors.disabilityOtherText" v-slot="f">
            <input :id="f.id" v-model="form.disabilityOtherText" type="text" :maxlength="LIMITS.disabilityOther" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
          </FormField>
        </template>
        <p v-else-if="errors.disabilityTypes" class="field-error" role="alert">{{ errors.disabilityTypes }}</p>
        <FormField :label="t.courses.adaptations" :hint="t.courses.adaptationsHint" :error="errors.adaptationsText" optional v-slot="f">
          <textarea :id="f.id" v-model="form.adaptationsText" rows="3" :maxlength="LIMITS.adaptations" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <label class="check">
          <input v-model="form.companionAllowed" type="checkbox" />
          <span>{{ t.courses.companion }}</span>
        </label>
        <FormField :label="t.courses.healthWarnings" :hint="t.courses.healthWarningsHint" :error="errors.healthWarnings" optional v-slot="f">
          <textarea :id="f.id" v-model="form.healthWarnings" rows="3" :maxlength="LIMITS.healthWarnings" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </section>

      <section aria-labelledby="sec-instructors">
        <h2 id="sec-instructors">{{ t.courses.section.instructors }}</h2>
        <FormField :label="t.courses.instructorCount" :error="errors.instructorCount" optional v-slot="f">
          <input :id="f.id" v-model="form.instructorCount" type="text" inputmode="numeric" maxlength="3" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="t.courses.instructorNames" :error="errors.instructorNames" optional v-slot="f">
          <input :id="f.id" v-model="form.instructorNames" type="text" :maxlength="LIMITS.instructorNames" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </section>
    </fieldset>
  </form>
</template>

<style scoped>
.course-form { max-width: var(--w-form); }
.course-form section { margin-bottom: var(--s6); }
.bare { border: 0; padding: 0; margin: 0; min-width: 0; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--s4); }
.group { border: 1px solid var(--line); border-radius: var(--radius); padding: var(--s3) var(--s4); margin: 0 0 var(--s4); min-width: 0; }
.group legend { font-weight: 600; padding-inline: var(--s1); }
.hint-line { margin: calc(-1 * var(--s2)) 0 var(--s4); }
.field-error { color: var(--error); font-weight: 600; font-size: var(--fs-small); margin: var(--s1) 0 var(--s3); }
@media (max-width: 599px) { .pair { grid-template-columns: minmax(0, 1fr); } }
</style>
