<script setup lang="ts">
/**
 * Bekleyen katılımlar on the Üyeler tab (API doc 31): each pending join with the account's name, when it was asked, the
 * student the person filled in and the suggested matches. "Kabul et" matches an existing student or creates a new one (plus
 * the kept-discount tick when the course has an active İndirim); "Reddet" asks first and may give a reason.
 * The API only suggests; the choice is the kurum's. Unanswered joins close after 30 days; the API says the last day (`expiresAt`).
 */
import { computed, onMounted, ref, watch } from 'vue'
import { courseJoinApi } from '@/api/courseJoins'
import type { CourseJoin } from '@/api/types'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { formatDate, formatDateTime, formatDay, formatLira } from '@/format'
import { errorMessage, t } from '@/i18n'
import {
  emptyAcceptForm,
  matchableSuggestions,
  toAcceptRequest,
  validateAccept,
  whyNotMatchable,
} from '@/panel/studentForm'
import type { AcceptForm } from '@/panel/studentForm'

const props = defineProps<{
  providerId: string
  courseId: string
  /** The course has an active İndirim: accepting shows the kept-discount tick. */
  hasDiscount: boolean
  discountedPrice: number | null
  canWrite: boolean
}>()
const emit = defineEmits<{ notice: [kind: 'success' | 'error', text: string]; answered: [] }>()

const PAGE = 50
const joins = ref<CourseJoin[]>([])
const total = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const busy = ref(false)

async function load(): Promise<void> {
  state.value = 'loading'
  try {
    const res = await courseJoinApi.list(props.providerId, { courseId: props.courseId, status: 'PENDING', size: PAGE })
    joins.value = res.items
    total.value = res.totalElements
    state.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(load)
watch(() => [props.providerId, props.courseId], load)

const studentName = (j: CourseJoin) => `${j.studentFirstName} ${j.studentLastName}`
const guardianName = (j: CourseJoin) => [j.guardian?.firstName, j.guardian?.lastName].filter(Boolean).join(' ')

// ---- accept ----

const accepting = ref<string | null>(null)
const acceptForm = ref<AcceptForm>({ mode: 'new', studentId: '', keepDiscountedPrice: false })
const acceptError = ref<string | null>(null)

function startAccept(j: CourseJoin): void {
  accepting.value = j.id
  acceptForm.value = emptyAcceptForm(j)
  acceptError.value = null
}

async function accept(j: CourseJoin): Promise<void> {
  if (busy.value) return
  acceptError.value = validateAccept(acceptForm.value, j)
  if (acceptError.value) return
  busy.value = true
  try {
    await courseJoinApi.accept(props.providerId, j.id, toAcceptRequest(acceptForm.value, props.hasDiscount))
    accepting.value = null
    emit('notice', 'success', t.students.course.accepted)
    await load()
    emit('answered')
  } catch (e) {
    // COURSE_FULL, NO_ACTIVE_DISCOUNT, STUDENT_LINKED_TO_OTHER_ACCOUNT, JOIN_NOT_PENDING ... said in words at the top
    emit('notice', 'error', errorMessage(e))
  } finally {
    busy.value = false
  }
}

// ---- reject ----

const rejecting = ref<CourseJoin | null>(null)
const reason = ref('')

async function reject(): Promise<void> {
  const j = rejecting.value
  if (!j || busy.value) return
  busy.value = true
  try {
    await courseJoinApi.reject(props.providerId, j.id, reason.value.trim() || undefined)
    rejecting.value = null
    reason.value = ''
    emit('notice', 'success', t.students.course.rejected)
    await load()
    emit('answered')
  } catch (e) {
    rejecting.value = null
    emit('notice', 'error', errorMessage(e))
  } finally {
    busy.value = false
  }
}

const keepHint = computed(() => t.students.form.keepDiscountHint(props.discountedPrice !== null ? formatLira(props.discountedPrice) : ''))
</script>

<template>
  <section aria-labelledby="pending-joins">
    <h2 id="pending-joins">{{ t.students.course.pendingTitle }}</h2>
    <div class="surface">
      <p class="muted">{{ t.students.course.pendingExpire }}</p>

      <SkeletonRows v-if="state === 'loading'" :rows="2" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <p v-else-if="joins.length === 0" class="muted" data-test="pending-none">{{ t.students.course.pendingNone }}</p>

      <ul v-else class="list" :aria-label="t.students.course.pendingTitle">
        <li v-for="j in joins" :key="j.id" class="join" :data-test="`join-${j.id}`">
          <h3>{{ studentName(j) }}</h3>
          <dl class="facts">
            <dt>{{ t.students.course.requestedBy }}</dt>
            <dd>{{ j.requesterName }}</dd>
            <dt>{{ t.students.course.birthDate }}</dt>
            <dd>{{ formatDay(j.studentBirthDate) }} ({{ t.students.form.age(j.studentAge) }})</dd>
            <template v-if="j.studentGender">
              <dt>{{ t.students.course.gender }}</dt>
              <dd>{{ t.students.form.genders[j.studentGender] }}</dd>
            </template>
            <template v-if="j.studentGrade">
              <dt>{{ t.students.course.grade }}</dt>
              <dd>{{ t.students.form.gradeOption(j.studentGrade) }}</dd>
            </template>
            <template v-if="j.guardian && (guardianName(j) || j.guardian.phone)">
              <dt>{{ t.students.course.guardian }}</dt>
              <dd>
                {{ guardianName(j) }}
                <template v-if="j.guardian.relationship">, {{ t.students.form.relationships[j.guardian.relationship] }}</template>
                <span v-if="j.guardian.phone" class="block">{{ j.guardian.phone }}</span>
              </dd>
            </template>
          </dl>
          <p class="muted when">
            {{ t.students.course.requestedAt(formatDateTime(j.createdAt)) }}
            <template v-if="j.expiresAt">{{ t.students.course.answerBy(formatDate(j.expiresAt)) }}</template>
          </p>

          <div v-if="j.suggestedMatches.length" class="matches">
            <h4>{{ t.students.course.matches }}</h4>
            <p class="muted">{{ t.students.course.matchesHint }}</p>
            <ul>
              <li v-for="m in j.suggestedMatches" :key="m.studentId">
                <RouterLink :to="`/panel/students/${encodeURIComponent(m.studentId)}`">{{ m.firstName }} {{ m.lastName }}</RouterLink>
                {{ formatDay(m.birthDate) }}
                <span class="muted block">{{ m.matchedBy.map((b) => t.students.course.matchBy[b]).filter(Boolean).join(', ') }}</span>
                <span v-if="whyNotMatchable(m)" class="muted block">{{ whyNotMatchable(m) === 'linked' ? t.students.course.notLinked : t.students.course.notPassive }}</span>
              </li>
            </ul>
          </div>

          <!-- accept -->
          <form v-if="accepting === j.id" class="accept" novalidate @submit.prevent="accept(j)">
            <fieldset class="bare">
              <legend>{{ t.students.course.acceptHow }}</legend>
              <label class="check">
                <input v-model="acceptForm.mode" type="radio" :name="`mode-${j.id}`" value="new" />
                <span>{{ t.students.course.modeNew }}</span>
              </label>
              <label class="check">
                <input v-model="acceptForm.mode" type="radio" :name="`mode-${j.id}`" value="match" :disabled="matchableSuggestions(j).length === 0" />
                <span>{{ t.students.course.modeMatch }}</span>
              </label>
              <p v-if="matchableSuggestions(j).length === 0" class="muted">{{ t.students.course.noMatches }}</p>
              <div v-if="acceptForm.mode === 'match'" class="choose">
                <label v-for="m in matchableSuggestions(j)" :key="m.studentId" class="check">
                  <input v-model="acceptForm.studentId" type="radio" :name="`student-${j.id}`" :value="m.studentId" />
                  <span>{{ m.firstName }} {{ m.lastName }}, {{ formatDay(m.birthDate) }}</span>
                </label>
              </div>
              <p v-if="acceptError" class="field-error" role="alert">{{ acceptError }}</p>
            </fieldset>
            <label v-if="hasDiscount" class="check">
              <input v-model="acceptForm.keepDiscountedPrice" type="checkbox" />
              <span>
                {{ t.students.form.keepDiscount }}
                <span class="muted block">{{ keepHint }}</span>
              </span>
            </label>
            <div class="btn-row">
              <button type="submit" class="btn small" :disabled="busy">{{ busy ? t.students.course.accepting : t.students.course.acceptConfirm }}</button>
              <button type="button" class="btn quiet small" :disabled="busy" @click="accepting = null">{{ t.students.course.acceptCancel }}</button>
            </div>
          </form>
          <div v-else-if="canWrite" class="btn-row">
            <button type="button" class="btn small" :aria-label="`${t.students.course.accept}: ${studentName(j)}`" @click="startAccept(j)">{{ t.students.course.accept }}</button>
            <button type="button" class="btn secondary small" :aria-label="`${t.students.course.reject}: ${studentName(j)}`" @click="rejecting = j">{{ t.students.course.reject }}</button>
          </div>
        </li>
      </ul>
      <p v-if="total > joins.length" class="muted">{{ t.students.course.pendingMore }}</p>

      <ConfirmDialog
        :open="rejecting !== null"
        :title="rejecting ? t.students.course.rejectTitle(studentName(rejecting)) : ''"
        :text="t.students.course.rejectText"
        :confirm-label="t.students.course.rejectConfirm"
        :busy="busy"
        @confirm="reject"
        @cancel="rejecting = null"
      >
        <FormField :label="t.students.course.rejectReason" optional :hint="t.students.course.rejectReasonHint" v-slot="f">
          <textarea :id="f.id" v-model="reason" rows="3" maxlength="500" :aria-describedby="f.describedby" />
        </FormField>
      </ConfirmDialog>
    </div>
  </section>
</template>

<style scoped>
section { margin-bottom: var(--s4); }
section h2 { margin-bottom: var(--s2); }
.list { list-style: none; margin: var(--s3) 0; padding: 0; display: grid; gap: var(--s3); }
.join { padding: var(--s4); background: var(--sunk); border-radius: var(--radius-card); }
.join h3 { margin-bottom: var(--s2); overflow-wrap: anywhere; }
.facts { display: grid; grid-template-columns: minmax(7rem, max-content) minmax(0, 1fr); gap: var(--s1) var(--s4); margin: 0 0 var(--s2); }
.facts dt { color: var(--muted); }
.facts dd { margin: 0; overflow-wrap: anywhere; }
.block { display: block; }
.when { margin: 0 0 var(--s3); }
.matches { margin-bottom: var(--s3); }
.matches h4 { margin: 0 0 var(--s1); font-size: var(--fs-base); }
.matches ul { margin: 0; padding-inline-start: var(--s5); }
.matches li { margin-bottom: var(--s2); }
.accept { max-width: var(--w-form); margin-top: var(--s3); padding: var(--s4); background: var(--surface); border-radius: var(--radius-card); }
.bare { border: 0; padding: 0; margin: 0 0 var(--s3); min-width: 0; }
.bare legend { font-weight: var(--fw-label); padding: 0; margin-bottom: var(--s2); }
.choose { margin-inline-start: var(--s5); }
.field-error { color: var(--error); font-weight: var(--fw-label); font-size: var(--fs-small); margin: var(--s2) 0 0; }
@media (max-width: 599px) {
  .facts { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .facts dd { margin-bottom: var(--s2); }
}
</style>
