<script setup lang="ts">
import PageMessage from '@/components/ui/PageMessage.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { t } from '@/i18n'

// After deleting the account the person lands here once with a message.
const flashKey = takeFlash()
const flash = flashKey ? flashText(flashKey) : null
</script>

<template>
  <section class="landing">
    <PageMessage kind="success" :message="flash" />
    <h1>{{ t.landing.title }}</h1>
    <p class="intro">{{ t.landing.intro }}</p>
    <RouterLink to="/courses" class="btn">{{ t.landing.cta }}</RouterLink>
  </section>
</template>

<style scoped>
.landing { max-width: var(--w-text); padding-block: var(--s6); }
.intro { font-size: var(--fs-item); margin: 0 0 var(--s5); }
</style>
