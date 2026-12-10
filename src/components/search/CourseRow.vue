<script setup lang="ts">
/**
 * One course as a card on its own surface (docs/tabs/course-search.md section 1, DESIGN.md section 4): the
 * branch, the name as the link, the kurum, then one line of small facts with icons (place and distance, days and times, ages and format);
 * a status pill bottom-left, the price bottom-right, the heart top-right. Everything the kurum wrote is shown as text.
 * Courses have no photo or logo (owner, 2026-12-10). TODO: kurums get a logo and photos later; they belong to the kurum and go on its page.
 * `action` replaces the heart (the saved page puts "Kaldır" there); `note` adds a small line next to the pill.
 */
import { computed } from 'vue'
import type { CourseCard } from '@/api/types'
import SaveButton from '@/components/search/SaveButton.vue'
import PriceText from '@/components/search/PriceText.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'
import { agesText, branchText, distanceText, placeText, scheduleSummary } from '@/search/courseText'

const props = withDefaults(defineProps<{ card: CourseCard; level?: 2 | 3; showHeart?: boolean }>(), { level: 2, showHeart: true })
const emit = defineEmits<{ failed: [text: string]; changed: [saved: boolean] }>()

const branch = computed(() => branchText(props.card))
const place = computed(() => placeText(props.card).join(', '))
const distance = computed(() => distanceText(props.card.distanceKm))
const schedule = computed(() => scheduleSummary(props.card.schedule))
const where = computed(() => [place.value, distance.value].filter((x) => x !== '').join(' · '))
const when = computed(() => [...schedule.value.groups, ...(schedule.value.more > 0 ? [t.search.scheduleMore(schedule.value.more)] : [])].join(' · '))
const people = computed(() => [agesText(props.card), t.courses.formats[props.card.lessonFormat] ?? ''].filter((x) => x !== '').join(', '))
</script>

<template>
  <li class="row" :data-course="card.id">
    <div class="main">
      <p v-if="branch" class="branch">{{ branch }}</p>
      <component :is="`h${level}`" class="name"><RouterLink :to="`/courses/${card.id}`">{{ card.name }}</RouterLink></component>
      <p class="by">
        <RouterLink :to="`/providers/${card.provider.id}`" class="provider">
          <span class="visually-hidden">{{ t.search.providerLabel }}: </span>{{ card.provider.name }}
        </RouterLink>
      </p>
      <div class="facts">
        <!-- Each line is one line: a long text ends in an ellipsis and the whole text is the hover title -->
        <p v-if="where" class="fact" :title="where" data-test="fact-place">
          <AppIcon name="map-pin" /><span class="txt"><template v-if="place">{{ place }}</template><template v-if="place && distance"> · </template><span v-if="distance" data-test="distance">{{ distance }}</span></span>
        </p>
        <p v-if="people" class="fact" :title="people" data-test="fact-people"><AppIcon name="user" /><span class="txt">{{ people }}</span></p>
        <p v-if="when" class="fact time" :title="when" data-test="fact-time"><AppIcon name="clock" /><span class="txt">{{ when }}</span></p>
      </div>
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
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'main action' 'foot foot';
  gap: var(--s2) var(--s4);
  align-items: start;
  padding: var(--s4);
  background: var(--surface);
  border-radius: var(--radius-card);
  list-style: none;
  transition: background-color 0.12s;
}
.row:hover { background: var(--sunk); }
.main { grid-area: main; min-width: 0; }
.branch { margin: 0; font-size: var(--fs-small); font-weight: 650; color: var(--primary-text); }
.name { font-size: var(--fs-item); margin: var(--s1) 0 0; letter-spacing: -0.01em; }
.name a { color: var(--ink); }
.by { margin: 0; color: var(--muted); }
.provider { color: inherit; }
.facts { display: flex; flex-direction: column; gap: var(--s1); margin: var(--s2) 0 0; color: var(--muted); font-size: var(--fs-small); }
.fact { display: flex; align-items: center; gap: var(--s2); margin: 0; max-width: min(100%, var(--w-meta)); }
.fact.time { margin-top: var(--s1); }
.fact .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fact .icon { color: var(--faint); width: var(--fs-base); height: var(--fs-base); }
.action { grid-area: action; justify-self: end; }
.foot { grid-area: foot; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--s2) var(--s4); }
.state { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
</style>
