<script setup lang="ts">
/** The announcement form of the Kurs alanı tab: new, or an existing one filled in (in place). Checks, then emits `save`. */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, reactive, ref } from 'vue'
import FormField from '@/components/ui/FormField.vue'
import { t } from '@/i18n'
import { checkAnnouncement, LIMITS, remaining } from '@/panel/spaceForm'
import type { AnnouncementErrors, AnnouncementValues } from '@/panel/spaceForm'

const props = defineProps<{ initial: AnnouncementValues; editing: boolean; busy: boolean; error: string }>()
const emit = defineEmits<{ save: [form: AnnouncementValues]; cancel: [] }>()

const form = reactive<AnnouncementValues>({ ...props.initial })
const errors = ref<AnnouncementErrors>({})
const root = ref<HTMLElement | null>(null)

const titleLeft = computed(() => remaining(form.title.length, LIMITS.title, 20))
const bodyLeft = computed(() => remaining(form.body.length, LIMITS.body, 200))

function submit(): void {
  errors.value = checkAnnouncement(form)
  if (Object.keys(errors.value).length) {
    queueMicrotask(() => root.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  emit('save', { ...form })
}
</script>

<template>
  <form ref="root" class="space-form" novalidate :aria-label="editing ? t.panelSpace.announcement.editTitle : t.panelSpace.announcement.newTitle" @submit.prevent="submit">
    <h3>{{ editing ? t.panelSpace.announcement.editTitle : t.panelSpace.announcement.newTitle }}</h3>
    <p v-if="error" class="alert error" role="alert" data-test="form-error">{{ error }}</p>

    <FormField
      :label="t.panelSpace.announcement.title"
      :error="errors.title ? t.panelSpace.announcement.titleRequired : null"
      :hint="titleLeft !== null ? t.panelSpace.charsLeft(titleLeft) : undefined"
      v-slot="f"
    >
      <input :id="f.id" v-model="form.title" type="text" :maxlength="LIMITS.title" autocomplete="off" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="a-title" />
    </FormField>

    <FormField
      :label="t.panelSpace.announcement.body"
      :error="errors.body ? t.panelSpace.announcement.bodyRequired : null"
      :hint="bodyLeft !== null ? t.panelSpace.charsLeft(bodyLeft) : undefined"
      width="full"
      v-slot="f"
    >
      <textarea :id="f.id" v-model="form.body" rows="6" :maxlength="LIMITS.body" :aria-describedby="f.describedby" :aria-invalid="f.invalid" data-test="a-body" />
    </FormField>

    <div class="checks">
      <label class="check">
        <input v-model="form.pinned" type="checkbox" data-test="a-pinned" />
        <span>{{ t.panelSpace.announcement.pinned }}</span>
      </label>
    </div>

    <p class="muted note" data-test="a-note">{{ t.panelSpace.announcement.note }}</p>

    <div class="btn-row">
      <button type="submit" class="btn" :disabled="busy" data-test="a-save"><AppIcon name="check" />{{ editing ? t.panelSpace.save : t.panelSpace.announcement.publish }}</button>
      <button type="button" class="btn quiet" :disabled="busy" data-test="a-cancel" @click="emit('cancel')">{{ t.panelSpace.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.space-form h3 { margin-top: 0; }
.space-form textarea { width: 100%; max-width: var(--w-field-search); }
.note { margin: 0 0 var(--s4); }
</style>
