<script setup lang="ts">
/**
 * The calm notice on the Aidat screens when the plan has no DUES (API doc 33 section 11: reads, the history and the Excel file stay
 * open, writes are refused). The buttons that would fail are hidden by the screens themselves.
 */
import { t } from '@/i18n'
</script>

<template>
  <div class="alert info plan-notice" role="note" data-test="plan-notice">
    <p>{{ t.dues.planNotice }}</p>
    <p><RouterLink to="/panel/provider/membership">{{ t.dues.planLink }}</RouterLink></p>
  </div>
</template>

<style scoped>
.plan-notice p { margin: 0 0 var(--s2); }
.plan-notice p:last-child { margin-bottom: 0; }
</style>
