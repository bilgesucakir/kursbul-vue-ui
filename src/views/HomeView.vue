<script setup lang="ts">
import CourseFinder from '@/components/search/CourseFinder.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { t } from '@/i18n'

// After deleting the account the person lands here once with a message.
const flashKey = takeFlash()
const flash = flashKey ? flashText(flashKey) : null
</script>

<template>
  <section class="landing surface">
    <PageMessage kind="success" :message="flash" />
    <h1>{{ t.landing.title }}</h1>
    <p class="intro">{{ t.landing.intro }}</p>
    <div class="btn-row">
      <RouterLink to="/courses" class="btn">{{ t.landing.cta }}</RouterLink>
      <CourseFinder />
    </div>
  </section>
</template>

<style scoped>
.landing { max-width: var(--w-text); margin-block: var(--s6); padding: var(--s6); }
.landing h1 { font-size: var(--fs-display); }
.intro { font-size: var(--fs-item); color: var(--muted); margin: 0 0 var(--s5); }
@media (max-width: 599px) { .landing { padding: var(--s5); margin-block: var(--s4); } .landing h1 { font-size: var(--fs-title); } }
</style>
