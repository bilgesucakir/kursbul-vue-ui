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
      <div class="row-facts">
        <!-- Each line is one line: a long text ends in an ellipsis and the whole text is the hover title -->
        <p v-if="where" class="row-fact" :title="where" data-test="fact-place">
          <AppIcon name="map-pin" /><span class="txt"><template v-if="place">{{ place }}</template><template v-if="place && distance"> · </template><span v-if="distance" data-test="distance">{{ distance }}</span></span>
        </p>
        <p v-if="people" class="row-fact" :title="people" data-test="fact-people"><AppIcon name="user" /><span class="txt">{{ people }}</span></p>
        <p v-if="when" class="row-fact time" :title="when" data-test="fact-time"><AppIcon name="clock" /><span class="txt">{{ when }}</span></p>
      </div>
    </div>

    <div class="state">
      <span v-if="!card.acceptingApplications" class="pill"><span class="dot" aria-hidden="true" /><span>{{ t.search.notAccepting }}</span></span>
      <span v-else-if="card.badges.freeTrial" class="pill ok"><span class="dot" aria-hidden="true" /><span>{{ t.search.freeTrial }}</span></span>
      <slot name="note" />
    </div>

    <!-- the price has its own column on wide screens, bottom right on phones -->
    <div class="aside">
      <div class="action">
        <slot name="action">
          <SaveButton v-if="showHeart" compact :course-id="card.id" :course-name="card.name" @failed="emit('failed', $event)" @changed="emit('changed', $event)" />
        </slot>
      </div>
      <PriceText :price="card" class="price-col" />
    </div>
  </li>
</template>

<style scoped>
/* Pattern "Result row": the whole row is the link (the name's link stretches over it); the heart, the kurum link and the "Kaldır" action stay on top. */
.row {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'main aside' 'state aside';
  gap: var(--s2) var(--s5);
  align-items: start;
  padding: var(--card-pad);
  background: var(--card-bg);
  border-radius: var(--card-radius);
  list-style: none;
  transition: background-color 0.12s;
}
.row:hover { background: var(--sunk); }
.main { grid-area: main; min-width: 0; }
.branch { margin: 0; font-size: var(--fs-small); font-weight: var(--fw-label); color: var(--primary-text); }
.name { font-size: var(--fs-section); margin: var(--s1) 0 0; letter-spacing: var(--tracking-title); }
.name a { color: var(--ink); }
.name a::after { content: ''; position: absolute; inset: 0; border-radius: var(--card-radius); }
.by { margin: 0; color: var(--muted); }
.provider { position: relative; z-index: 1; color: inherit; }
.row-facts { display: flex; flex-direction: column; gap: var(--s1); margin: var(--s2) 0 0; color: var(--muted); font-size: var(--fs-small); }
.row-fact { display: flex; align-items: center; gap: var(--s2); margin: 0; max-width: min(100%, var(--w-meta)); }
.row-fact.time { margin-top: 0; } /* the three fact lines sit close together (owner, 2026-12-18) */
.row-fact .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row-fact .icon { color: var(--faint); width: var(--fs-base); height: var(--fs-base); }
.state { grid-area: state; display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
.aside { grid-area: aside; align-self: stretch; display: flex; flex-direction: column; align-items: flex-end; justify-content: space-between; gap: var(--s2); }
.action { position: relative; z-index: 1; }
@media (max-width: 599px) {
  .row { grid-template-areas: 'main action' 'state price'; gap: var(--s2) var(--s4); }
  .aside { display: contents; }
  .action { grid-area: action; justify-self: end; }
  .price-col { grid-area: price; align-self: end; }
}
</style>
