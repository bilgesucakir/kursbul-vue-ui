<script setup lang="ts">
/** Başvurular tab of one course (docs/tabs/panel-courses.md): the same list as /panel/applications, for this course only. */
import ApplicationList from '@/components/panel/ApplicationList.vue'
import { t } from '@/i18n'
import { useCourseEditor } from '@/panel/courseEditor'
import { useProviderId } from '@/panel/useProviderId'

const { course } = useCourseEditor()
const pid = useProviderId()
</script>

<template>
  <div v-if="course && pid" class="tab">
    <p class="muted intro">{{ t.panelApps.courseIntro }}</p>
    <ApplicationList :provider-id="pid" :course-id="course.id" />
  </div>
</template>

<style scoped>
.intro { margin: 0 0 var(--s3); }
</style>
