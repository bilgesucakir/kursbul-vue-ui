<script setup lang="ts">
/** "Bu kursun öğrencileri" on the Üyeler tab: the students with an open enrolment in this course (API doc 30, `courseId` filter). */
import { onMounted, ref, watch } from 'vue'
import { studentApi } from '@/api/students'
import type { StudentSummary } from '@/api/types'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { errorMessage, t } from '@/i18n'

const props = defineProps<{ providerId: string; courseId: string; reloadKey?: number }>()

const PAGE = 100
const items = ref<StudentSummary[]>([])
const total = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)

async function load(): Promise<void> {
  state.value = 'loading'
  try {
    const res = await studentApi.list(props.providerId, { courseId: props.courseId, sort: 'NAME_ASC', size: PAGE })
    items.value = res.items
    total.value = res.totalElements
    state.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(load)
watch(() => [props.providerId, props.courseId, props.reloadKey], load)
</script>

<template>
  <section aria-labelledby="course-students">
    <h2 id="course-students" class="hdot tone-ok">{{ t.students.course.studentsTitle }}</h2>
    <div class="surface">
      <SkeletonRows v-if="state === 'loading'" :rows="2" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <p v-else-if="items.length === 0" class="muted">{{ t.students.course.studentsNone }}</p>
      <template v-else>
        <ul class="list" :aria-label="t.students.course.studentsLabel">
          <li v-for="s in items" :key="s.id">
            <RouterLink :to="`/panel/students/${encodeURIComponent(s.id)}`" class="name">{{ s.firstName }} {{ s.lastName }}</RouterLink>
            <span class="muted">{{ t.students.course.age }}: {{ s.age }}</span>
          </li>
        </ul>
        <p v-if="total > items.length" class="muted">
          {{ t.students.course.studentsMore }}
          <RouterLink :to="{ path: '/panel/students', query: { course: courseId } }">{{ t.students.course.studentsAll }}</RouterLink>
        </p>
      </template>
    </div>
  </section>
</template>

<style scoped>
section { margin-bottom: var(--s4); }
section h2 { margin-bottom: var(--s3); }
.list { list-style: none; margin: 0 0 var(--s3); padding: 0; display: grid; gap: var(--s1); }
.list li { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--s1) var(--s4); padding: var(--s2) var(--s3); border-radius: var(--radius); }
.list li:hover { background: var(--sunk); }
.name { font-size: var(--fs-item); font-weight: var(--fw-label); overflow-wrap: anywhere; }
</style>
