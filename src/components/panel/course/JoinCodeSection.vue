<script setup lang="ts">
/**
 * Katılım kodu on the Üyeler tab (API doc 31): the code with copy, its end date, on / off, renew, and create when there is none
 * (end date required, at most 180 days). Giving the code to the velis is the kurum's job: Kursbul sends no SMS or email.
 * Reads work on every plan; changing needs STUDENT_MANAGEMENT, so the buttons are left out without it.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import { courseJoinApi } from '@/api/courseJoins'
import type { JoinCode } from '@/api/types'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { formatDay, todayIso } from '@/format'
import { errorMessage, t } from '@/i18n'
import { checkCodeExpiry, codeExpiryInstant, codeExpiryToInput, maxCodeDate } from '@/panel/studentForm'

const props = defineProps<{ providerId: string; courseId: string; archived: boolean; canWrite: boolean }>()
const emit = defineEmits<{ notice: [kind: 'success' | 'error', text: string] }>()

const code = ref<JoinCode | null>(null)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const expiry = ref('')
const expiryError = ref<string | null>(null)
const busy = ref(false)
const renewOpen = ref(false)

async function load(): Promise<void> {
  if (props.archived) {
    state.value = 'ready'
    return
  }
  state.value = 'loading'
  try {
    code.value = await courseJoinApi.getCode(props.providerId, props.courseId)
    expiry.value = codeExpiryToInput(code.value.expiresAt)
    state.value = 'ready'
  } catch (e) {
    if (e instanceof ApiError && e.status === 404 && e.code === 'JOIN_CODE_NOT_FOUND') {
      code.value = null
      expiry.value = ''
      state.value = 'ready'
    } else {
      loadError.value = errorMessage(e)
      state.value = 'error'
    }
  }
}
onMounted(load)
watch(() => [props.providerId, props.courseId, props.archived], load)

const maxDate = computed(() => maxCodeDate())
const stateLabel = computed(() => {
  const c = code.value
  if (!c) return ''
  if (!c.enabled) return t.students.course.stateOff
  return c.usable ? t.students.course.stateOn : t.students.course.stateExpired
})
const expired = computed(() => !!code.value && new Date(code.value.expiresAt).getTime() < Date.now())

/** Runs a write; its message goes to the top of the tab, a wrong end date stays under the field. */
async function run(fn: () => Promise<JoinCode>, okText: string): Promise<void> {
  if (busy.value) return
  busy.value = true
  try {
    code.value = await fn()
    expiry.value = codeExpiryToInput(code.value.expiresAt)
    expiryError.value = null
    emit('notice', 'success', okText)
  } catch (e) {
    const c = e instanceof ApiError ? e.code : ''
    if (c === 'JOIN_CODE_EXPIRY_INVALID' || c === 'JOIN_CODE_EXPIRY_TOO_FAR') expiryError.value = errorMessage(e)
    else emit('notice', 'error', errorMessage(e))
  } finally {
    busy.value = false
  }
}

function validExpiry(): boolean {
  expiryError.value = checkCodeExpiry(expiry.value)
  return !expiryError.value
}

function create(): void {
  if (!validExpiry()) return
  void run(() => courseJoinApi.saveCode(props.providerId, props.courseId, { expiresAt: codeExpiryInstant(expiry.value), enabled: true }), t.students.course.created)
}

function saveExpiry(): void {
  const c = code.value
  if (!c || !validExpiry()) return
  void run(() => courseJoinApi.saveCode(props.providerId, props.courseId, { expiresAt: codeExpiryInstant(expiry.value), enabled: c.enabled }), t.students.course.saved)
}

function toggle(): void {
  const c = code.value
  if (!c) return
  if (c.enabled) {
    void run(() => courseJoinApi.saveCode(props.providerId, props.courseId, { expiresAt: c.expiresAt, enabled: false }), t.students.course.turnedOff)
    return
  }
  // An expired code needs a new end date before it can be turned on again.
  if (expired.value && !validExpiry()) return
  const at = expired.value ? codeExpiryInstant(expiry.value) : c.expiresAt
  void run(() => courseJoinApi.saveCode(props.providerId, props.courseId, { expiresAt: at, enabled: true }), t.students.course.turnedOn)
}

async function renew(): Promise<void> {
  renewOpen.value = false
  await run(() => courseJoinApi.renewCode(props.providerId, props.courseId), t.students.course.renewed)
}

async function copy(): Promise<void> {
  if (!code.value) return
  try {
    await navigator.clipboard.writeText(code.value.code)
    emit('notice', 'success', t.students.course.copied)
  } catch {
    emit('notice', 'error', t.students.course.copyFailed)
  }
}
</script>

<template>
  <section aria-labelledby="join-code">
    <h2 id="join-code" class="hdot tone-info">{{ t.students.course.codeTitle }}</h2>
    <div class="surface">
      <p>{{ t.students.course.codeIntro }}</p>

      <p v-if="archived" class="muted">{{ t.students.course.codeArchived }}</p>
      <SkeletonRows v-else-if="state === 'loading'" :rows="1" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />

      <!-- no code yet -->
      <template v-else-if="!code">
        <p class="muted">{{ t.students.course.codeNone }}</p>
        <form v-if="canWrite" class="form" novalidate @submit.prevent="create">
          <FormField :label="t.students.course.expiry" :hint="t.students.course.expiryHint(formatDay(maxDate))" :error="expiryError" width="date" v-slot="f">
            <DateField v-model="expiry" :id="f.id" :min="todayIso()" :max="maxDate" :invalid="!!f.invalid" :describedby="f.describedby" />
          </FormField>
          <button type="submit" class="btn" :disabled="busy"><AppIcon name="plus" />{{ busy ? t.students.course.creating : t.students.course.create }}</button>
        </form>
      </template>

      <!-- a code -->
      <template v-else>
        <div class="code-row">
          <div>
            <span class="muted label">{{ t.students.course.codeLabel }}</span>
            <code class="code" data-test="join-code">{{ code.code }}</code>
          </div>
          <button type="button" class="btn secondary" @click="copy">{{ t.students.course.copy }}</button>
        </div>
        <p class="meta">
          <strong data-test="code-state">{{ stateLabel }}</strong>
          <span>{{ t.students.course.ends(formatDay(codeExpiryToInput(code.expiresAt))) }}</span>
        </p>

        <template v-if="canWrite">
          <form class="form" novalidate @submit.prevent="saveExpiry">
            <FormField :label="t.students.course.expiry" :hint="t.students.course.expiryHint(formatDay(maxDate))" :error="expiryError" width="date" v-slot="f">
              <DateField v-model="expiry" :id="f.id" :min="todayIso()" :max="maxDate" :invalid="!!f.invalid" :describedby="f.describedby" />
            </FormField>
            <div class="btn-row">
              <button type="submit" class="btn secondary" :disabled="busy"><AppIcon name="check" />{{ t.students.course.saveExpiry }}</button>
              <button type="button" class="btn secondary" :disabled="busy" @click="toggle">{{ code.enabled ? t.students.course.turnOff : t.students.course.turnOn }}</button>
              <button type="button" class="btn quiet" :disabled="busy" @click="renewOpen = true">{{ t.students.course.renew }}</button>
            </div>
          </form>
        </template>
      </template>

      <ConfirmDialog
        :open="renewOpen"
        :title="t.students.course.renewTitle"
        :text="t.students.course.renewText"
        :confirm-label="t.students.course.renewConfirm"
        :busy="busy"
        @confirm="renew"
        @cancel="renewOpen = false"
      />
    </div>
  </section>
</template>

<style scoped>
section { margin-bottom: var(--s4); }
section h2 { margin-bottom: var(--s2); font-size: var(--fs-item); }
.code-row { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--s3) var(--s4); max-width: var(--w-form); margin-bottom: var(--s2); padding: var(--s3) var(--s4); background: var(--inset-bg); border-radius: var(--card-radius); }
.label { display: block; }
.code { display: block; font-family: inherit; font-size: var(--fs-item); font-weight: var(--fw-strong); letter-spacing: 0.2em; user-select: all; overflow-wrap: anywhere; }
.meta { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); margin: 0 0 var(--s4); }
.form { max-width: var(--w-form); }
</style>
