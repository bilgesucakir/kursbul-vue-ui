/**
 * The number of pending joins of the open course, shown on the Üyeler tab. The course page loads it and provides it;
 * the Üyeler tab asks for a new count after it accepts or rejects a join.
 */
import type { InjectionKey, Ref } from 'vue'
import { inject } from 'vue'

export interface JoinCount {
  pending: Ref<number | null>
  refresh: () => Promise<void>
}

export const JOIN_COUNT: InjectionKey<JoinCount> = Symbol('joinCount')

/** Outside the course page (a test, another page) there is no count and refreshing does nothing. */
export function useJoinCount(): JoinCount | null {
  return inject(JOIN_COUNT, null)
}
