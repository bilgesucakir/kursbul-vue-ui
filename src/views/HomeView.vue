<script setup lang="ts">
import { t } from '@/i18n'
</script>

<template>
  <section class="landing">
    <h1>{{ t.landing.title }}</h1>
    <p class="intro">{{ t.landing.intro }}</p>
    <RouterLink to="/courses" class="btn">{{ t.landing.cta }}</RouterLink>
  </section>
</template>

<style scoped>
.landing { max-width: var(--w-text); padding-block: var(--s6); }
.intro { font-size: var(--fs-item); margin: 0 0 var(--s5); }
</style>
