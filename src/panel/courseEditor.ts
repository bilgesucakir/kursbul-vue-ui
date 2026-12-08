/**
 * What the course shell (header, tabs, save bar) shares with the two form tabs: the one form, its errors and the lists
 * the form needs. The shell provides it; the tabs inject it. One form means one `PUT` for both tabs (a full replace).
 */
import type { InjectionKey, Ref } from 'vue'
import { inject } from 'vue'
import type { Course, ProviderLocation, ProviderType } from '@/api/types'
import type { CourseErrors, CourseForm } from './courseForm'

export interface CourseEditor {
  /** The saved course (null on the new-course page). The Üyeler tab reads its id, status and İndirim from it. */
  course: Ref<Course | null>
  form: CourseForm
  errors: Ref<CourseErrors>
  /** An archived course, or a person who may not edit: every control is disabled. */
  readOnly: Ref<boolean>
  providerType: Ref<ProviderType | null>
  locations: Ref<ProviderLocation[]>
  locationsStatus: Ref<'loading' | 'ready' | 'error'>
  /** Submit from the Enter key in a field. */
  save: () => void
}

export const COURSE_EDITOR: InjectionKey<CourseEditor> = Symbol('courseEditor')

export function useCourseEditor(): CourseEditor {
  const editor = inject(COURSE_EDITOR)
  if (!editor) throw new Error('The course form parts only work inside the course page.')
  return editor
}
