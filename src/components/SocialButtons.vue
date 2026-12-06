<script setup lang="ts">
import { ref } from 'vue'
import AppleSignInButton from './AppleSignInButton.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import GoogleSignInButton from './GoogleSignInButton.vue'
import { t } from '@/i18n'

const error = ref<string | null>(null)
</script>

<template>
  <div class="divider">{{ t.common.or }}</div>
  <PageMessage kind="error" :message="error" />
  <div class="social">
    <GoogleSignInButton @error="error = $event" />
    <AppleSignInButton @error="error = $event" />
  </div>
</template>
