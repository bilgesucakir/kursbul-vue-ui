<script setup lang="ts">
/**
 * One course as a row (docs/tabs/course-search.md section 1, DESIGN.md section 4): the photo (4:3) on the left, the name as the link,
 * the kurum and place with distance, then type, branch, format, ages or grades and days as separate spans (no middle dots),
 * the price on the right with the heart. Everything the kurum wrote is shown as text.
 */
import { computed } from 'vue'
import type { CourseCard } from '@/api/types'
import SaveButton from '@/components/search/SaveButton.vue'
import PriceText from '@/components/search/PriceText.vue'
import { t } from '@/i18n'
import { agesText, branchText, distanceText, placeText, scheduleSummary } from '@/search/courseText'

const props = withDefaults(defineProps<{ card: CourseCard; level?: 2 | 3; showHeart?: boolean }>(), { level: 2, showHeart: true })
const emit = defineEmits<{ failed: [text: string]; changed: [saved: boolean] }>()

const place = computed(() => placeText(props.card))
const distance = computed(() => distanceText(props.card.distanceKm))
const days = computed(() => scheduleSummary(props.card.schedule))
const facts = computed(() =>
  [t.courses.types[props.card.type] ?? '', branchText(props.card), t.courses.formats[props.card.lessonFormat] ?? '', agesText(props.card)].filter((x) => x !== ''),
)
</script>

<template>
  <li class="row" :data-course="card.id">
    <RouterLink :to="`/courses/${card.id}`" class="thumb" tabindex="-1" aria-hidden="true">
      <img v-if="card.thumbnailUrl" :src="card.thumbnailUrl" :alt="t.search.photoAlt(card.name)" width="320" height="240" loading="lazy" decoding="async" />
      <span v-else class="empty" />
    </RouterLink>

    <div class="main">
      <component :is="`h${level}`" class="name"><RouterLink :to="`/courses/${card.id}`">{{ card.name }}</RouterLink></component>
      <p class="meta where">
        <RouterLink :to="`/providers/${card.provider.id}`" class="provider">
          <span class="visually-hidden">{{ t.search.providerLabel }}: </span>{{ card.provider.name }}
        </RouterLink>
        <span v-for="p in place" :key="p">{{ p }}</span>
        <span v-if="distance" data-test="distance">{{ distance }}</span>
      </p>
      <p class="meta facts">
        <span v-for="f in facts" :key="f">{{ f }}</span>
        <span v-for="g in days.groups" :key="g">{{ g }}</span>
        <span v-if="days.more > 0">{{ t.search.scheduleMore(days.more) }}</span>
        <span v-if="!card.acceptingApplications" class="closed">{{ t.search.notAccepting }}</span>
      </p>
    </div>

    <div class="side">
      <PriceText :price="card" />
      <SaveButton v-if="showHeart" :course-id="card.id" :course-name="card.name" @failed="emit('failed', $event)" @changed="emit('changed', $event)" />
    </div>
  </li>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: var(--w-thumb) minmax(0, 1fr) auto;
  gap: var(--s2) var(--s4);
  align-items: start;
  padding: var(--s4) 0;
  border-bottom: 1px solid var(--line);
  list-style: none;
}
.thumb { display: block; aspect-ratio: 4 / 3; background: var(--sunk); border-radius: var(--radius); overflow: hidden; }
.thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.thumb .empty { display: block; width: 100%; height: 100%; }
.name { font-size: var(--fs-item); margin: 0 0 var(--s1); }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s4); margin: 0; }
.where { color: var(--muted); }
.provider { display: inline-flex; align-items: center; min-height: var(--target); }
.facts { padding-bottom: var(--s1); }
.closed { font-weight: 600; }
.side { display: grid; justify-items: end; gap: var(--s2); text-align: right; }
@media (max-width: 599px) {
  .row { grid-template-columns: var(--w-thumb) minmax(0, 1fr); }
  .side { grid-column: 1 / -1; grid-template-columns: 1fr auto; align-items: center; justify-items: start; text-align: left; }
}
</style>
