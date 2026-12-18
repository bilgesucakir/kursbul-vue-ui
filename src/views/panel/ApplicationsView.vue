<script setup lang="ts">
/** Başvurular (docs/tabs/panel-applications.md): everything the kurum received, for OWNER and STAFF alike. */
import ApplicationList from '@/components/panel/ApplicationList.vue'
import { usePageTitle } from '@/composables/usePageTitle'
import { t } from '@/i18n'
import { useProviderId } from '@/panel/useProviderId'

const pid = useProviderId()
usePageTitle(() => t.pages.panelApplications)
</script>

<template>
  <ApplicationList v-if="pid" :provider-id="pid" :title="t.pages.panelApplications" />
</template>
