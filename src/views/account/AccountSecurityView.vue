<script setup lang="ts">
import EmailChangeForm from '@/components/account/EmailChangeForm.vue'
import PasswordForm from '@/components/account/PasswordForm.vue'
import SessionList from '@/components/account/SessionList.vue'
import { useAccountContext } from '@/account/context'

const ctx = useAccountContext()
</script>

<template>
  <div v-if="ctx.account.value">
    <PasswordForm :has-password="ctx.account.value.hasPassword" />
    <!-- key: after the address changed the form starts over -->
    <EmailChangeForm :key="ctx.account.value.email" :has-password="ctx.account.value.hasPassword" :email="ctx.account.value.email" />
    <SessionList />
  </div>
</template>
