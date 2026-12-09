<script setup lang="ts">
/**
 * One course as a card on its own surface (docs/tabs/course-search.md section 1, DESIGN.md section 4): the photo (4:3) on the left; the
 * branch, the name as the link, the kurum, then one line of small facts with icons (place and distance, days and times, ages and format);
 * a status pill bottom-left, the price bottom-right, the heart top-right. Everything the kurum wrote is shown as text.
 * `action` replaces the heart (the saved page puts "Kaldır" there); `note` adds a small line next to the pill.
 */
import { computed, ref } from 'vue'
import type { CourseCard } from '@/api/types'
import SaveButton from '@/components/search/SaveButton.vue'
import PriceText from '@/components/search/PriceText.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'
import { agesText, branchText, distanceText, placeText, scheduleSummary } from '@/search/courseText'

const props = withDefaults(defineProps<{ card: CourseCard; level?: 2 | 3; showHeart?: boolean }>(), { level: 2, showHeart: true })
const emit = defineEmits<{ failed: [text: string]; changed: [saved: boolean] }>()

const branch = computed(() => branchText(props.card))
/** A photo that does not load shows the empty tile, not a broken image. */
const photoFailed = ref(false)
const place = computed(() => placeText(props.card).join(', '))
const distance = computed(() => distanceText(props.card.distanceKm))
const days = computed(() => scheduleSummary(props.card.schedule))
const people = computed(() => [agesText(props.card), t.courses.formats[props.card.lessonFormat] ?? ''].filter((x) => x !== '').join(', '))
</script>

<template>
  <li class="row" :data-course="card.id">
    <RouterLink :to="`/courses/${card.id}`" class="thumb" tabindex="-1" aria-hidden="true">
      <img v-if="card.thumbnailUrl && !photoFailed" @error="photoFailed = true" :src="card.thumbnailUrl" :alt="t.search.photoAlt(card.name)" width="320" height="240" loading="lazy" decoding="async" />
      <span v-else class="empty" />
    </RouterLink>

    <div class="main">
      <p v-if="branch" class="branch">{{ branch }}</p>
      <component :is="`h${level}`" class="name"><RouterLink :to="`/courses/${card.id}`">{{ card.name }}</RouterLink></component>
      <p class="by">
        <RouterLink :to="`/providers/${card.provider.id}`" class="provider">
          <span class="visually-hidden">{{ t.search.providerLabel }}: </span>{{ card.provider.name }}
        </RouterLink>
      </p>
      <p class="facts">
        <span v-if="place || distance" class="fact">
          <AppIcon name="map-pin" />
          <span v-if="place">{{ place }}</span>
          <span v-if="distance" data-test="distance">{{ distance }}</span>
        </span>
        <span v-if="days.groups.length" class="fact">
          <AppIcon name="clock" />
          <span v-for="g in days.groups" :key="g">{{ g }}</span>
          <span v-if="days.more > 0">{{ t.search.scheduleMore(days.more) }}</span>
        </span>
        <span v-if="people" class="fact"><AppIcon name="user" /><span>{{ people }}</span></span>
      </p>
    </div>

    <div class="action">
      <slot name="action">
        <SaveButton v-if="showHeart" compact :course-id="card.id" :course-name="card.name" @failed="emit('failed', $event)" @changed="emit('changed', $event)" />
      </slot>
    </div>

    <div class="foot">
      <div class="state">
        <span v-if="!card.acceptingApplications" class="pill"><span class="dot" aria-hidden="true" /><span>{{ t.search.notAccepting }}</span></span>
        <span v-else-if="card.badges.freeTrial" class="pill ok"><span class="dot" aria-hidden="true" /><span>{{ t.search.freeTrial }}</span></span>
        <slot name="note" />
      </div>
      <PriceText :price="card" />
    </div>
  </li>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: var(--w-thumb) minmax(0, 1fr) auto;
  grid-template-areas: 'thumb main action' 'thumb foot foot';
  gap: var(--s2) var(--s4);
  align-items: start;
  padding: var(--s4);
  background: var(--surface);
  border-radius: var(--radius-card);
  list-style: none;
  transition: background-color 0.12s;
}
.row:hover { background: var(--sunk); }
.thumb { grid-area: thumb; display: block; aspect-ratio: 4 / 3; background: var(--sunk); border-radius: var(--radius); overflow: hidden; }
.row:hover .thumb { background: var(--field-hover); }
.thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.thumb .empty { display: block; width: 100%; height: 100%; }
.main { grid-area: main; min-width: 0; }
.branch { margin: 0; font-size: var(--fs-small); font-weight: 650; color: var(--primary-text); }
.name { font-size: var(--fs-item); margin: var(--s1) 0 0; letter-spacing: -0.01em; }
.name a { color: var(--ink); }
.by { margin: 0; color: var(--muted); }
.provider { color: inherit; }
.facts { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); margin: var(--s2) 0 0; color: var(--muted); font-size: var(--fs-small); }
.fact { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s2); }
.fact .icon { color: var(--faint); width: var(--fs-base); height: var(--fs-base); }
.action { grid-area: action; justify-self: end; }
.foot { grid-area: foot; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--s2) var(--s4); }
.state { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
@media (max-width: 599px) {
  .row { grid-template-columns: var(--w-thumb) minmax(0, 1fr) auto; grid-template-areas: 'thumb main action' 'foot foot foot'; }
}
</style>
