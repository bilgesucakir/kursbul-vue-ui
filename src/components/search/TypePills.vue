<script setup lang="ts">
/**
 * Design 3.0, Kurs ara: the five course types as pills on the navy band. Each has its icon in a circle in the type's colour; a chosen type is
 * filled with that colour and dark text (never white), and says so with aria-pressed, so colour is never the only signal. Pressing a pill adds or
 * removes that type; a type's branches chosen in the filters sheet are dropped when the types change (the same rule as the sheet's own type chips).
 * On a phone the row scrolls sideways.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import type { CourseType } from '@/api/types'
import { t } from '@/i18n'
import { COURSE_TYPES } from '@/search/filters'

const props = defineProps<{ types: CourseType[] | undefined }>()
const emit = defineEmits<{ change: [types: CourseType[]] }>()

const ICONS: Record<CourseType, IconName> = {
  SPORTS: 'type-sports',
  ART: 'type-art',
  MUSIC: 'type-music',
  CRAFTS_HOBBIES: 'type-crafts',
  EDUCATION: 'type-education',
}
const has = (type: CourseType): boolean => props.types?.includes(type) ?? false
function toggle(type: CourseType): void {
  const now = new Set(props.types ?? [])
  if (now.has(type)) now.delete(type)
  else now.add(type)
  emit('change', COURSE_TYPES.filter((x) => now.has(x)))
}
</script>

<template>
  <div class="types" role="group" :aria-label="t.search.typesLabel" data-test="type-pills">
    <button
      v-for="type in COURSE_TYPES"
      :key="type"
      type="button"
      :class="['type', `type-${type.toLowerCase()}`]"
      :aria-pressed="has(type) ? 'true' : 'false'"
      :data-test="`type-${type}`"
      @click="toggle(type)"
    >
      <span class="dot" aria-hidden="true"><AppIcon :name="ICONS[type]" /></span>{{ t.courses.types[type] }}
    </button>
  </div>
</template>

<style scoped>
.types { display: flex; flex-wrap: wrap; gap: var(--s2); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
.type {
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  min-height: var(--d3-h-type);
  padding: 0 var(--s4) 0 var(--s2);
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--d3-glass);
  color: var(--d3-on-band);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.type:hover { background: var(--d3-glass-hover); }
.dot { display: grid; place-items: center; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--c); color: var(--d3-on-type); }
.dot :deep(.icon) { width: var(--d3-size-dot-icon); height: var(--d3-size-dot-icon); stroke-width: 2.2; }
.type[aria-pressed='true'] { background: var(--c); color: var(--d3-on-type); }
.type[aria-pressed='true'] .dot { background: var(--d3-on-type); color: var(--c); }
@media (max-width: 599px) {
  .types { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: calc(-1 * var(--s4)); padding-inline: var(--s4); }
  .type { flex: none; }
}
</style>
