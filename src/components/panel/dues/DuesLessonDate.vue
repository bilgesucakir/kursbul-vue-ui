<script setup lang="ts">
/** The lesson a PER_SESSION course is paid for, as a filter in the List tools of the Aidat tab (owner 2026-12-28). It always has a day; the tab keeps it in the address. */
import DateField from '@/components/ui/DateField.vue'
import { t } from '@/i18n'
import { EARLIEST_PERIOD, latestPeriod } from '@/panel/duesPeriod'

defineProps<{ day: string; today: string }>()
defineEmits<{ change: [day: string] }>()
</script>

<template>
  <div class="field lesson">
    <label class="visually-hidden" for="dues-lesson">{{ t.dues.period.lessonDate }}</label>
    <DateField id="dues-lesson" :model-value="day" :prefix="t.dues.period.lesson" :min="EARLIEST_PERIOD" :max="latestPeriod(today)" data-test="period-date" @update:model-value="$emit('change', $event)" />
  </div>
</template>

<style scoped>
.lesson :deep(.picker-wrap) { width: auto; } /* as wide as its words, like the selects beside it */
@media (max-width: 599px) {
  .lesson { grid-column: 1 / -1; }
  .lesson :deep(.picker-wrap) { width: 100%; }
}
</style>
