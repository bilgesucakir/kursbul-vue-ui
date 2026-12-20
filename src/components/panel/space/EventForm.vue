<script setup lang="ts">
/** The event form of the Kurs alanı tab: new, or an existing one filled in (in place). Checks (end not before start, a real link), then emits `save`. */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, reactive, ref } from 'vue'
import DateField from '@/components/ui/DateField.vue'
import FormField from '@/components/ui/FormField.vue'
import TimeField from '@/components/ui/TimeField.vue'
import { t } from '@/i18n'
import { checkEvent, LIMITS, remaining } from '@/panel/spaceForm'
import type { EventErrors, EventValues } from '@/panel/spaceForm'

const props = defineProps<{ initial: EventValues; editing: boolean; busy: boolean; error: string }>()
const emit = defineEmits<{ save: [form: EventValues]; cancel: [] }>()

const form = reactive<EventValues>({ ...props.initial })
const errors = ref<EventErrors>({})
const root = ref<HTMLElement | null>(null)

const titleLeft = computed(() => remaining(form.title.length, LIMITS.title, 20))
const descLeft = computed(() => remaining(form.description.length, LIMITS.description, 200))
const e = t.panelSpace.event

const startError = computed(() => (errors.value.start === 'invalid' ? e.startInvalid : errors.value.start ? e.startRequired : null))
const endError = computed(() => {
  const p = errors.value.end
  return p === 'beforeStart' ? e.endBeforeStart : p === 'incomplete' ? e.endIncomplete : p ? e.endInvalid : null
})

function clearEnd(): void {
  form.endDate = ''
  form.endTime = ''
}

function submit(): void {
  errors.value = checkEvent(form)
  if (Object.keys(errors.value).length) {
    queueMicrotask(() => root.value?.querySelector<HTMLElement>('[aria-invalid="true"], .invalid')?.focus())
    return
  }
  emit('save', { ...form })
}
</script>

<template>
  <form ref="root" class="space-form" novalidate :aria-label="editing ? e.editTitle : e.newTitle" @submit.prevent="submit">
    <h3>{{ editing ? e.editTitle : e.newTitle }}</h3>
    <p v-if="error" class="alert error" role="alert" data-test="form-error">{{ error }}</p>

    <FormField :label="e.title" :error="errors.title ? e.titleRequired : null" :hint="titleLeft !== null ? t.panelSpace.charsLeft(titleLeft) : undefined" v-slot="f">
      <input :id="f.id" v-model="form.title" type="text" :maxlength="LIMITS.title" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="e-title" />
    </FormField>

    <div class="field-row">
      <FormField :label="e.startDate" :error="startError" width="date" v-slot="f">
        <DateField v-model="form.startDate" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" data-test="e-start-date" />
      </FormField>
      <FormField :label="e.startTime" width="time" v-slot="f">
        <TimeField v-model="form.startTime" min="00:00" :id="f.id" :invalid="!!errors.start" :describedby="f.describedby" data-test="e-start-time" />
      </FormField>
    </div>

    <div class="field-row">
      <FormField :label="e.endDate" optional :error="endError" width="date" v-slot="f">
        <DateField v-model="form.endDate" :min="form.startDate" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" data-test="e-end-date" />
      </FormField>
      <FormField :label="e.endTime" optional width="time" v-slot="f">
        <TimeField v-model="form.endTime" min="00:00" :id="f.id" :invalid="!!errors.end" :describedby="f.describedby" data-test="e-end-time" />
      </FormField>
      <button v-if="form.endDate || form.endTime" type="button" class="btn quiet clear" data-test="e-end-clear" @click="clearEnd">{{ e.clearEnd }}</button>
    </div>

    <FormField :label="e.place" optional v-slot="f">
      <input :id="f.id" v-model="form.place" type="text" :maxlength="LIMITS.place" autocomplete="off" :aria-describedby="f.describedby" data-test="e-place" />
    </FormField>

    <FormField :label="e.description" optional :hint="descLeft !== null ? t.panelSpace.charsLeft(descLeft) : undefined" width="full" v-slot="f">
      <textarea :id="f.id" v-model="form.description" rows="4" :maxlength="LIMITS.description" :aria-describedby="f.describedby" data-test="e-description" />
    </FormField>

    <FormField :label="e.link" optional :hint="e.linkHint" :error="errors.link ? e.linkInvalid : null" v-slot="f">
      <input :id="f.id" v-model="form.link" type="text" inputmode="url" :maxlength="LIMITS.link" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="e-link" />
    </FormField>

    <p class="muted note" data-test="e-note">{{ e.note }}</p>

    <div class="btn-row">
      <button type="submit" class="btn" :disabled="busy" data-test="e-save"><AppIcon :name="editing ? 'check' : 'plus'" />{{ editing ? t.panelSpace.save : e.add }}</button>
      <button type="button" class="btn quiet" :disabled="busy" data-test="e-cancel" @click="emit('cancel')">{{ t.panelSpace.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.space-form h3 { margin-top: 0; }
.space-form textarea { width: 100%; max-width: var(--w-field-search); }
.note { margin: 0 0 var(--s4); }
.field-row { margin-bottom: var(--s4); }
</style>
