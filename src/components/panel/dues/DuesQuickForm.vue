<script setup lang="ts">
/**
 * The small form under a "not recorded" row: "Ödendi olarak kaydet". The amount is pre-filled (the student's own price, else the
 * course's regular price) and can be changed with "Farklı tutar gir"; the paid-on day starts at today; the note is optional.
 * Kaydet hands the values to the tab, which sends them. Nothing is charged: this only writes a record.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import DuesFields from './DuesFields.vue'
import { t } from '@/i18n'
import { useDuesFields } from '@/panel/useDuesFields'
import type { DuesFieldValues } from '@/panel/useDuesFields'

const props = defineProps<{ studentName: string; prefill: number | null; busy: boolean; error?: string }>()
const emit = defineEmits<{ save: [values: DuesFieldValues]; cancel: [] }>()

const fields = useDuesFields({ prefill: () => props.prefill })

function submit(): void {
  if (props.busy) return
  const values = fields.validate()
  if (values) emit('save', values)
}
</script>

<template>
  <form class="quick" novalidate data-test="quick-form" @submit.prevent="submit">
    <h3>{{ t.dues.quick.title(studentName) }}</h3>
    <p v-if="error" class="alert error" role="alert" data-test="quick-error">{{ error }}</p>
    <DuesFields :fields="fields" :prefill="prefill" />
    <div class="btn-row">
      <button type="submit" class="btn" :disabled="busy" data-test="quick-save"><AppIcon name="check" />{{ busy ? t.dues.actions.saving : t.dues.actions.save }}</button>
      <button type="button" class="btn quiet" :disabled="busy" data-test="quick-cancel" @click="emit('cancel')">{{ t.dues.actions.cancel }}</button>
    </div>
  </form>
</template>

<style scoped>
.quick { max-width: var(--w-form); margin: var(--s3) 0 var(--s4); padding: var(--s3) var(--s4); background: var(--bg); border-radius: var(--radius); }
.quick h3 { margin: 0 0 var(--s3); font-size: var(--fs-item); overflow-wrap: anywhere; }
</style>
