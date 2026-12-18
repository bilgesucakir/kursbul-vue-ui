<script setup lang="ts">
/**
 * Üyeler tab of one course (docs/tabs/panel-courses.md, docs/tabs/panel-students.md section 5): the students of the course,
 * the Katılım kodu and the Bekleyen katılımlar. Reads work on every plan; the write buttons need STUDENT_MANAGEMENT.
 */
import { computed, ref } from 'vue'
import CourseStudentsSection from '@/components/panel/course/CourseStudentsSection.vue'
import JoinCodeSection from '@/components/panel/course/JoinCodeSection.vue'
import PendingJoinsSection from '@/components/panel/course/PendingJoinsSection.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import StudentPlanNotice from '@/components/panel/student/StudentPlanNotice.vue'
import { useNotice } from '@/composables/useNotice'
import { t } from '@/i18n'
import { useCourseEditor } from '@/panel/courseEditor'
import { useJoinCount } from '@/panel/joinCount'
import { currentProvider } from '@/panel/currentProvider'
import { canManageStudents } from '@/panel/permissions'
import { useStudentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const { course } = useCourseEditor()
const pid = useProviderId()
const plan = useStudentPlan()
const joinCount = useJoinCount()
const { notice, show, clear, focusTitle } = useNotice()

/** Bumped after a join is accepted so the list of students above loads again. */
const studentsKey = ref(0)
const archived = computed(() => course.value?.status === 'ARCHIVED')
const showPlanNotice = computed(() => plan.planBlocked.value && canManageStudents(currentProvider.role.value))

function onNotice(kind: 'success' | 'error', text: string): void {
  clear()
  show(kind, text)
  void focusTitle()
}
function onAnswered(): void {
  studentsKey.value++
  void joinCount?.refresh()
}
</script>

<template>
  <div v-if="course && pid" class="members">
    <NoticeBar :notice="notice" />
    <StudentPlanNotice v-if="showPlanNotice" />
    <p v-if="showPlanNotice" class="muted">{{ t.students.course.planNote }}</p>

    <CourseStudentsSection :provider-id="pid" :course-id="course.id" :reload-key="studentsKey" />
    <JoinCodeSection :provider-id="pid" :course-id="course.id" :archived="archived" :can-write="plan.canWrite.value" @notice="onNotice" />
    <PendingJoinsSection
      :provider-id="pid"
      :course-id="course.id"
      :has-discount="course.hasActiveDiscount"
      :discounted-price="course.discountedPriceAmount"
      :can-write="plan.canWrite.value"
      @notice="onNotice"
      @answered="onAnswered"
    />
  </div>
</template>

<style scoped>
.members :deep(section) { margin-bottom: var(--gap-section); }
</style>
