<script setup lang="ts">
/**
 * The calm notice on every student screen when the plan has no student management (API doc 27: reads stay open, writes are
 * refused). It names the plan and where to look; the buttons that would fail are hidden by the screens themselves.
 */
import { t } from '@/i18n'
</script>

<template>
  <div class="alert info plan-notice" role="note" data-test="plan-notice">
    <p>{{ t.students.planNotice }}</p>
    <p><RouterLink to="/panel/provider/membership">{{ t.students.planLink }}</RouterLink></p>
  </div>
</template>

<style scoped>
.plan-notice p { margin: 0 0 var(--s2); }
.plan-notice p:last-child { margin-bottom: 0; }
</style>
