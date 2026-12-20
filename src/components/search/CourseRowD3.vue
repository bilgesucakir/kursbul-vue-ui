<script setup lang="ts">
/**
 * One result row in Design 3.0 (Kurs ara only; the other pages keep CourseRow): a square in the course type's colour with the kurum's
 * initials (the search answer carries no logo yet, so initials always; TODO: the kurum logo when the API sends it), the branch as a pill,
 * the name as the link, the kurum, the days and times in bold with the place, then the price (a green "Ücretsiz" pill when free) and the heart.
 * The whole row is the link (the name's link stretches over it); the heart and the kurum link stay on top. Colour is never the only signal:
 * the branch and the kurum are written out.
 */
import { computed } from 'vue'
import type { CourseCard } from '@/api/types'
import PriceText from '@/components/search/PriceText.vue'
import SaveButton from '@/components/search/SaveButton.vue'
import { t } from '@/i18n'
import { agesText, branchText, distanceText, placeText, priceView, scheduleSummary } from '@/search/courseText'

const props = withDefaults(defineProps<{ card: CourseCard; level?: 2 | 3 }>(), { level: 2 })
const emit = defineEmits<{ failed: [text: string]; changed: [saved: boolean] }>()

const branch = computed(() => branchText(props.card))
const place = computed(() => placeText(props.card).join(', '))
const distance = computed(() => distanceText(props.card.distanceKm))
const where = computed(() => [place.value, distance.value].filter((x) => x !== '').join(' · '))
const schedule = computed(() => scheduleSummary(props.card.schedule))
const when = computed(() => [...schedule.value.groups, ...(schedule.value.more > 0 ? [t.search.scheduleMore(schedule.value.more)] : [])].join(' · '))
const people = computed(() => [agesText(props.card), t.courses.formats[props.card.lessonFormat] ?? ''].filter((x) => x !== '').join(', '))
const free = computed(() => priceView(props.card).free)
const initials = computed(() =>
  props.card.provider.name
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join('')
    .toLocaleUpperCase('tr-TR'),
)
</script>

<template>
  <li :class="['row', `type-${card.type.toLowerCase()}`]" :data-course="card.id" data-test="d3-row">
    <span class="logo" aria-hidden="true">{{ initials }}</span>
    <div class="main">
      <p v-if="branch" class="tag">{{ branch }}</p>
      <component :is="`h${level}`" class="name"><RouterLink :to="`/courses/${card.id}`">{{ card.name }}</RouterLink></component>
      <p class="meta">
        <RouterLink :to="`/providers/${card.provider.id}`" class="provider">
          <span class="visually-hidden">{{ t.search.providerLabel }}: </span>{{ card.provider.name }}
        </RouterLink>
      </p>
      <!-- Each part is one line of text: a long text ends in an ellipsis and the whole text is the hover title -->
      <p v-if="when || where" class="meta when">
        <b v-if="when" :title="when" data-test="fact-time">{{ when }}</b><template v-if="when && where"> · </template
        ><span v-if="where" :title="where" data-test="fact-place"><template v-if="place">{{ place }}</template><template v-if="place && distance"> · </template><span v-if="distance" data-test="distance">{{ distance }}</span></span>
      </p>
      <p v-if="people" class="meta" :title="people" data-test="fact-people">{{ people }}</p>
      <p v-if="!card.acceptingApplications || card.badges.freeTrial" class="states">
        <span v-if="!card.acceptingApplications" class="pill"><span class="dot" aria-hidden="true" /><span>{{ t.search.notAccepting }}</span></span>
        <span v-else class="pill ok"><span class="dot" aria-hidden="true" /><span>{{ t.search.freeTrial }}</span></span>
      </p>
    </div>
    <div class="side">
      <span v-if="free" class="free" data-test="price">{{ t.search.free }}</span>
      <PriceText v-else :price="card" />
      <span class="heart-slot"><SaveButton compact :course-id="card.id" :course-name="card.name" @failed="emit('failed', $event)" @changed="emit('changed', $event)" /></span>
    </div>
  </li>
</template>

<style scoped>
.row {
  position: relative;
  display: grid;
  grid-template-columns: var(--d3-size-logo) minmax(0, 1fr) auto;
  gap: var(--s4);
  align-items: center;
  padding: var(--s3);
  border-radius: var(--d3-radius-card);
  list-style: none;
  transition: background-color 0.12s;
}
.row:hover { background: var(--field); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }
.logo { display: grid; place-items: center; width: var(--d3-size-logo); height: var(--d3-size-logo); border-radius: var(--d3-radius-logo); background: var(--c); color: var(--d3-on-type); font-weight: 900; font-size: var(--d3-fs-lead); }
.main { min-width: 0; }
.tag { display: inline-flex; align-items: center; margin: 0; min-height: var(--s6); padding: 0 var(--s3); border-radius: var(--radius-pill); background: color-mix(in srgb, var(--d3-action) 18%, transparent); color: var(--primary-text); font-weight: 800; font-size: var(--fs-small); } /* the branch: blue on every row (owner, 2026-12-18) */
.name { margin: var(--s1) 0 0; font-size: var(--d3-fs-row); font-weight: 800; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.name a { color: var(--ink); }
.name a:hover { text-decoration: none; }
.name a::after { content: ''; position: absolute; inset: 0; border-radius: var(--d3-radius-card); }
.name a:focus-visible { outline: none; }
.name a:focus-visible::after { outline: var(--ring) solid var(--focus); outline-offset: calc(-1 * var(--ring)); }
.meta { margin: 0; color: var(--muted); font-size: var(--fs-small); }
.meta b { color: var(--ink); font-weight: 700; }
.meta.when { overflow-wrap: anywhere; }
.provider { position: relative; z-index: 1; color: inherit; }
.states { margin: var(--s1) 0 0; }
.side { display: flex; align-items: center; gap: var(--s2); }
.side :deep(.price) { font-size: var(--d3-fs-price); }
.side :deep(.now) { font-weight: 900; font-size: var(--d3-fs-price); }
.free { display: inline-flex; align-items: center; min-height: var(--s6); padding: 0 var(--s4); border-radius: var(--radius-pill); background: var(--d3-type-sports); color: var(--d3-on-type); font-weight: 900; }
.heart-slot { position: relative; z-index: 1; }
@media (max-width: 599px) {
  .row { grid-template-columns: var(--d3-size-logo-phone) minmax(0, 1fr); gap: var(--s3); align-items: start; }
  .logo { width: var(--d3-size-logo-phone); height: var(--d3-size-logo-phone); font-size: var(--fs-text); }
  .side { grid-column: 2; justify-content: space-between; }
}
</style>
