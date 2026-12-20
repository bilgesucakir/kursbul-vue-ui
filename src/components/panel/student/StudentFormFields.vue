<script setup lang="ts">
/**
 * The fields of a student, shared by "Öğrenci ekle" and the student page (API doc 30). One column, no health data.
 * The guardian block is required under 18 and the student's own phone and email exist only from 18, so the hints and the
 * contact section follow the birth date. The parent owns the form object and the errors; `disabled` makes it read only.
 */
import { computed } from 'vue'
import BirthDateSelect from '@/components/BirthDateSelect.vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'
import { ageFromBirthDate, GENDERS, GRADES, RELATIONSHIPS, STUDENT_LIMITS } from '@/panel/studentForm'
import type { StudentErrors, StudentForm } from '@/panel/studentForm'

const props = defineProps<{ form: StudentForm; errors: StudentErrors; disabled?: boolean }>()

const age = computed(() => ageFromBirthDate(props.form.birthDate))
const minor = computed(() => age.value !== null && age.value < 18)
const adult = computed(() => age.value !== null && age.value >= 18)
/** The student's own contact details show for adults, and for anyone who already has some (so they can be cleared). */
const showContact = computed(() => adult.value || !!props.form.studentPhone || !!props.form.studentEmail)
</script>

<template>
  <fieldset class="bare" :disabled="disabled">
    <section aria-labelledby="stu-personal">
      <h2 id="stu-personal">{{ t.students.form.personal }}</h2>
      <div class="surface">
        <div class="field-row">
        <FormField :label="t.common.firstName" :error="errors.firstName" width="short" v-slot="f">
          <input :id="f.id" v-model="form.firstName" type="text" autocomplete="off" required maxlength="100" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="t.common.lastName" :error="errors.lastName" width="short" v-slot="f">
          <input :id="f.id" v-model="form.lastName" type="text" autocomplete="off" required maxlength="100" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        </div>
        <BirthDateSelect v-model="form.birthDate" :min-age="0" :max-age="110" :hint="age !== null ? t.students.form.age(age) : t.students.form.birthDateHint">
          <p v-if="errors.birthDate" class="field-error" role="alert">{{ errors.birthDate }}</p>
        </BirthDateSelect>
        <div class="field-row">
        <FormField :label="t.students.form.gender" optional :error="errors.gender" width="short" v-slot="f">
          <select :id="f.id" v-model="form.gender" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="g in GENDERS" :key="g" :value="g">{{ t.students.form.genders[g] }}</option>
          </select>
        </FormField>
        <FormField :label="t.students.form.grade" optional :error="errors.schoolGrade" width="short" v-slot="f">
          <select :id="f.id" v-model="form.schoolGrade" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="g in GRADES" :key="g" :value="String(g)">{{ t.students.form.gradeOption(g) }}</option>
          </select>
        </FormField>
        </div>
      </div>
    </section>

    <section aria-labelledby="stu-guardian">
      <h2 id="stu-guardian">{{ t.students.form.guardian }}</h2>
      <div class="surface">
        <p v-if="minor" class="muted note">{{ t.students.form.guardianMinor }}</p>
        <p v-else-if="adult" class="muted note">{{ t.students.form.guardianAdult }}</p>
        <div class="field-row">
        <FormField width="short" :label="t.students.form.guardianFirstName" :optional="!minor" :error="errors.guardianFirstName" v-slot="f">
          <input :id="f.id" v-model="form.guardianFirstName" type="text" autocomplete="off" maxlength="100" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField width="short" :label="t.students.form.guardianLastName" :optional="!minor" :error="errors.guardianLastName" v-slot="f">
          <input :id="f.id" v-model="form.guardianLastName" type="text" autocomplete="off" maxlength="100" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="t.students.form.relationship" optional :error="errors.guardianRelationship" width="short" v-slot="f">
          <select :id="f.id" v-model="form.guardianRelationship" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
            <option value="">{{ t.provider.choose }}</option>
            <option v-for="r in RELATIONSHIPS" :key="r" :value="r">{{ t.students.form.relationships[r] }}</option>
          </select>
        </FormField>
        <FormField width="short" :label="t.students.form.guardianPhone" optional :error="errors.guardianPhone" v-slot="f">
          <input :id="f.id" v-model="form.guardianPhone" type="tel" inputmode="tel" autocomplete="off" :maxlength="STUDENT_LIMITS.phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        </div>
        <FormField :label="t.students.form.guardianEmail" optional :error="errors.guardianEmail" v-slot="f">
          <input :id="f.id" v-model="form.guardianEmail" type="email" autocomplete="off" :maxlength="STUDENT_LIMITS.email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </div>
    </section>

    <section v-if="showContact" aria-labelledby="stu-contact">
      <h2 id="stu-contact">{{ t.students.form.contact }}</h2>
      <div class="surface">
        <FormField :label="t.students.form.studentPhone" optional width="short" :error="errors.studentPhone" v-slot="f">
          <input :id="f.id" v-model="form.studentPhone" type="tel" inputmode="tel" autocomplete="off" :maxlength="STUDENT_LIMITS.phone" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
        <FormField :label="t.students.form.studentEmail" optional :error="errors.studentEmail" v-slot="f">
          <input :id="f.id" v-model="form.studentEmail" type="email" autocomplete="off" :maxlength="STUDENT_LIMITS.email" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
        </FormField>
      </div>
    </section>
    <p v-else-if="minor" class="muted note">{{ t.students.form.contactAdultOnly }}</p>

    <section class="surface">
      <FormField :label="t.students.form.note" optional :error="errors.note" v-slot="f">
        <textarea :id="f.id" v-model="form.note" rows="4" :maxlength="STUDENT_LIMITS.note" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
      </FormField>
    </section>
  </fieldset>
</template>

<style scoped>
.bare { border: 0; padding: 0; margin: 0; min-width: 0; }
section { margin-bottom: var(--s4); }
section { --accent: var(--d3-type-education); }
section h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s3); font-size: var(--fs-item); }
section h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); } /* a small dot in the section's type colour */
.field-row { margin-bottom: var(--s4); }
section > :last-child { margin-bottom: 0; }
.note { margin: 0 0 var(--s3); font-size: var(--fs-small); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 0; }
</style>
