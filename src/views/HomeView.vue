<script setup lang="ts">
/**
 * Home (/), Design 3.0: what Kursbul is, in the user's words (what a kurum can do is on /kurumlar-icin; HomeSwitch goes between the two). Top to bottom: the navy hero with the big
 * search and the course finder, the five course types, what a person can do, how applying works, where a course is and the stops near it,
 * and a closing block. The search sends to /courses?q=..., a type block to /courses?types=...; the address is built by the same code
 * as Kurs ara (src/search/filters.ts), so the two pages agree.
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import HomeApps from '@/components/home/HomeApps.vue'
import HomeArt from '@/components/home/HomeArt.vue'
import HomeSwitch from '@/components/home/HomeSwitch.vue'
import CourseFinder from '@/components/search/CourseFinder.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import CourtLines from '@/components/ui/CourtLines.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import { flashText, takeFlash } from '@/auth/flash'
import { session } from '@/auth/session'
import { APP_STORE_URL, GOOGLE_PLAY_URL } from '@/constants'
import { t } from '@/i18n'
import type { CourseType } from '@/api/types'
import { COURSE_TYPES, MAX_QUERY_LENGTH, serializeSearch } from '@/search/filters'
import { FINDER_STEPS } from '@/search/finder'

const router = useRouter()

// After deleting the account the person lands here once with a message.
const flashKey = takeFlash()
const flash = flashKey ? flashText(flashKey) : null

const q = ref('')
function search(): void {
  const text = q.value.trim()
  void router.push({ path: '/courses', query: serializeSearch({ filters: text === '' ? {} : { q: text }, view: 'list', page: 1 }) })
}

const TYPE_ICONS: Record<CourseType, IconName> = {
  SPORTS: 'type-sports',
  ART: 'type-art',
  MUSIC: 'type-music',
  CRAFTS_HOBBIES: 'type-crafts',
  EDUCATION: 'type-education',
}
const typeLink = (type: CourseType) => ({ path: '/courses', query: serializeSearch({ filters: { types: [type] }, view: 'list', page: 1 }) })

const SPACE_ITEMS: { key: string; icon: IconName }[] = [
  { key: 'schedule', icon: 'calendar' },
  { key: 'attendance', icon: 'check-double' },
  { key: 'dues', icon: 'tag' },
  { key: 'announcements', icon: 'bell' },
  { key: 'events', icon: 'flag' },
]
const MORE: { key: 'saved' | 'apply' | 'messages' | 'join' | 'notifications'; icon: IconName; tone: string }[] = [
  { key: 'saved', icon: 'bookmark', tone: 'sports' },
  { key: 'apply', icon: 'apply', tone: 'art' },
  { key: 'messages', icon: 'send', tone: 'education' },
  { key: 'join', icon: 'plus', tone: 'crafts' },
  { key: 'notifications', icon: 'bell', tone: 'music' },
]
const STEP_TONES = ['sports', 'music', 'crafts', 'education']
const MODES: { mode: string; icon: IconName }[] = [
  { mode: 'BUS', icon: 'transit-bus' },
  { mode: 'METRO', icon: 'transit-metro' },
  { mode: 'TRAM', icon: 'transit-tram' },
  { mode: 'FERRY', icon: 'transit-ferry' },
  { mode: 'TRAIN', icon: 'transit-train' },
]

// A kurum manager has their own panel; the person-side links are for everyone else who is signed in.
const showAccountLinks = computed(() => session.isAuthenticated.value && !session.isProviderManager.value)
</script>

<template>
  <div class="d3-theme d3-page home">
    <!-- 1. Hero -->
    <div class="band d3-band hero-band">
      <CourtLines class="court" />
      <div class="wrap hero-grid">
        <PageMessage class="flash" kind="success" :message="flash" />
        <HomeSwitch class="switch" />
        <section class="hero" aria-labelledby="home-title">
          <h1 id="home-title" data-test="home-title">{{ t.landing.titleA }} <span class="mark">{{ t.landing.titleB }}</span> {{ t.landing.titleC }}</h1>
          <p class="lead" data-test="home-intro">{{ t.landing.introA }}</p>
          <p class="lead soft">{{ t.landing.introB }}</p>
          <form class="searchbar" role="search" data-test="home-search" @submit.prevent="search">
            <div class="field-big">
              <button type="submit" class="field-icon" :aria-label="t.search.submit" data-test="submit-icon"><AppIcon name="search" /></button>
              <label for="home-q" class="visually-hidden">{{ t.search.queryLabel }}</label>
              <input id="home-q" v-model="q" type="search" :maxlength="MAX_QUERY_LENGTH" autocomplete="off" :placeholder="t.search.queryPlaceholder" />
            </div>
            <button type="submit" class="ara" data-test="submit">{{ t.search.submit }}</button>
          </form>
          <div class="hero-actions"><CourseFinder d3 /></div>
        </section>
        <div class="art-wrap"><HomeArt /></div>
      </div>
    </div>

    <!-- 2. The five course types -->
    <section class="section wrap" aria-labelledby="home-types-title">
      <h2 id="home-types-title">{{ t.landing.types.title }}</h2>
      <p class="sec-text">{{ t.landing.types.lead }}</p>
      <ul class="tiles" data-test="home-types">
        <li v-for="type in COURSE_TYPES" :key="type" :class="['tile-cell', `cell-${type.toLowerCase()}`]">
          <RouterLink :to="typeLink(type)" :class="['tile', `tone-${type.toLowerCase()}`]" :data-test="`home-type-${type}`">
            <span class="badge" aria-hidden="true"><AppIcon :name="TYPE_ICONS[type]" /></span>
            <span class="tile-name">{{ t.courses.types[type] }}</span>
            <span class="tile-about">{{ t.landing.types.about[type] }}</span>
            <span class="tile-go">{{ t.landing.types.see }}<AppIcon name="chevron-right" /></span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <!-- 3. What you can do -->
    <section class="section wrap" aria-labelledby="home-features-title">
      <h2 id="home-features-title">{{ t.landing.features.title }}</h2>
      <p class="sec-text">{{ t.landing.features.text }}</p>
      <div class="feat-grid">
        <article class="feat f-search">
          <span class="feat-badge"><AppIcon name="search" /></span>
          <h3>{{ t.landing.features.search.title }}</h3>
          <p>{{ t.landing.features.search.text }}</p>
          <div class="pills"><span class="pill"><AppIcon name="list" />{{ t.search.viewList }}</span><span class="pill"><AppIcon name="map" />{{ t.search.viewMap }}</span></div>
        </article>
        <article class="feat f-place">
          <span class="feat-badge"><AppIcon name="map-pin" /></span>
          <h3>{{ t.landing.features.place.title }}</h3>
          <p>{{ t.landing.features.place.text }}</p>
          <ul class="pills modes">
            <li v-for="m in MODES" :key="m.mode" class="pill"><AppIcon :name="m.icon" />{{ t.course.transitMode[m.mode] }}</li>
          </ul>
        </article>
        <article class="feat f-finder">
          <span class="feat-badge"><AppIcon name="circle-dot" /></span>
          <h3>{{ t.landing.features.finder.title }}</h3>
          <p>{{ t.landing.features.finder.text }}</p>
          <ul class="pills">
            <li v-for="s in FINDER_STEPS" :key="s" class="pill">{{ t.finder.stepNames[s] }}</li>
          </ul>
        </article>
        <article class="feat f-space">
          <div class="space-text">
            <span class="feat-badge"><AppIcon name="calendar" /></span>
            <h3>{{ t.landing.features.space.title }}</h3>
            <p>{{ t.landing.features.space.text }}</p>
          </div>
          <ul class="space-list">
            <li v-for="item in SPACE_ITEMS" :key="item.key"><AppIcon :name="item.icon" />{{ t.landing.features.space.items[item.key] }}</li>
          </ul>
        </article>
        <article class="feat f-more">
          <h3>{{ t.landing.features.moreTitle }}</h3>
          <ul class="more">
            <li v-for="m in MORE" :key="m.key" data-test="home-more">
              <span :class="['dot', `tone-${m.tone}`]" aria-hidden="true"><AppIcon :name="m.icon" /></span>
              <div>
                <h4>{{ t.landing.features[m.key].title }}</h4>
                <p>{{ t.landing.features[m.key].text }}</p>
              </div>
            </li>
          </ul>
        </article>
      </div>
    </section>

    <!-- 4. How applying works -->
    <section class="band d3-band steps-band" aria-labelledby="home-steps-title">
      <div class="wrap section">
        <h2 id="home-steps-title">{{ t.landing.steps.title }}</h2>
        <p class="sec-text">{{ t.landing.steps.text }}</p>
        <ol class="steps" data-test="home-steps">
          <li v-for="(step, i) in t.landing.steps.list" :key="step.title" class="step">
            <span :class="['num', `tone-${STEP_TONES[i]}`]" aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ step.title }}</h3>
            <p>{{ step.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- 5. The phone apps -->
    <HomeApps :app-store="APP_STORE_URL" :google-play="GOOGLE_PLAY_URL" />

    <!-- 6. Closing -->
    <section class="section wrap closing" aria-labelledby="home-closing-title">
      <div>
        <h2 id="home-closing-title">{{ t.landing.closing.title }}</h2>
        <p v-if="!session.isAuthenticated.value" class="sec-text" data-test="home-closing-text">{{ t.landing.closing.text }}</p>
        <p v-else-if="showAccountLinks" class="sec-text" data-test="home-closing-text">{{ t.landing.closing.textSignedIn }}</p>
        <div class="actions">
          <RouterLink to="/courses" class="go" data-test="home-cta">{{ t.landing.cta }}</RouterLink>
          <CourseFinder d3 />
          <template v-if="!session.isAuthenticated.value">
            <RouterLink to="/register" class="go ghost" data-test="home-register">{{ t.nav.register }}</RouterLink>
            <RouterLink to="/login" class="go ghost" data-test="home-login">{{ t.nav.login }}</RouterLink>
          </template>
          <template v-else-if="showAccountLinks">
            <RouterLink to="/my-courses" class="go ghost" data-test="home-my-courses">{{ t.landing.closing.myCourses }}</RouterLink>
            <RouterLink to="/applications" class="go ghost" data-test="home-applications">{{ t.landing.closing.applications }}</RouterLink>
          </template>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* Design 3.0 (tokens.css --d3-*): sizes come from tokens; the shared pieces inside follow .d3-theme. */
.d3-page { background: var(--d3-page); color: var(--ink); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.section { padding-block: calc(var(--s7) * 1.5); }
h2 { margin: 0; font-size: var(--d3-fs-home-h2); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1.05; }
h3 { margin: 0; font-weight: 900; letter-spacing: -0.02em; }
.sec-text { margin: var(--s3) 0 0; max-width: var(--d3-w-home-text); font-size: var(--d3-fs-home-lead); color: var(--muted); }

/* ---- the band: shared by the hero and the steps ---- */
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); }
.hero-band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band .sec-text { color: var(--d3-on-band-soft); }
.band :deep(button:focus-visible), .band :deep(input:focus-visible), .band a:focus-visible { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }

/* ---- 1. hero ---- */
.hero-band { padding-bottom: var(--s7); }
.hero-grid { display: grid; grid-template-columns: minmax(0, 1fr) var(--d3-w-home-art); column-gap: var(--s7); align-items: center; }
.flash { grid-column: 1 / -1; margin-top: var(--s4); }
.flash:not(:empty) { margin-bottom: var(--s4); }
.switch { grid-column: 1 / -1; }
.hero { position: relative; padding: var(--s6) 0 0 var(--s6); margin: var(--s4) 0 var(--s5); }
.hero::before, .hero::after { content: ''; position: absolute; left: 0; width: var(--d3-frame); border-left: var(--d3-frame-line) solid var(--d3-type-art); pointer-events: none; }
.hero::before { top: 0; height: var(--d3-frame); border-top: var(--d3-frame-line) solid var(--d3-type-art); }
.hero::after { bottom: calc(-1 * var(--s2)); height: calc(var(--d3-frame) / 2.5); border-bottom: var(--d3-frame-line) solid var(--d3-type-art); }
h1 { margin: 0; font-size: var(--d3-fs-home-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 0.98; color: var(--d3-on-band); }
.mark { color: var(--d3-type-music); }
.lead { margin: var(--s4) 0 0; max-width: var(--d3-w-home-text); font-size: var(--d3-fs-home-lead); font-weight: 600; color: var(--d3-on-band); }
.lead + .lead { margin-top: var(--s2); }
.soft { color: var(--d3-on-band-soft); font-weight: 400; font-size: var(--fs-text); } /* the second hero line is smaller than the first (owner) */
.searchbar { display: flex; gap: var(--s2); margin-top: var(--s5); max-width: var(--d3-w-search); }
.field-big { position: relative; flex: 1 1 auto; min-width: 0; }
.field-big input { width: 100%; min-height: var(--d3-h-field); padding-inline: calc(var(--s5) + var(--icon) + var(--s3)) var(--s5); border-radius: var(--radius-pill); background: var(--d3-field-light); color: var(--d3-ink-light); font-size: var(--fs-text); }
.field-big input::placeholder { color: var(--d3-faint-light); }
.field-big input:hover:not(:focus) { background: var(--d3-field-light); }
.field-big input:focus { border-color: transparent; }
.field-icon { position: absolute; inset-inline-start: var(--s4); top: 50%; translate: 0 -50%; display: grid; place-items: center; padding: 0; border: 0; background: none; color: var(--d3-ink-light); cursor: pointer; border-radius: 50%; }
.ara { min-height: var(--d3-h-field); padding: 0 var(--s6); border: 0; border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font: inherit; font-weight: 800; white-space: nowrap; cursor: pointer; }
.ara:hover { background: var(--d3-action-hover); }
.hero-actions { margin-top: var(--s3); }
.hero-actions :deep(.finder-open), .actions :deep(.finder-open) { min-height: var(--d3-h-field); padding: 0 var(--s5); border: 0; border-radius: var(--radius-pill); background: var(--d3-glass-strong); color: var(--d3-on-band); font-weight: 800; }
.hero-actions :deep(.finder-open:hover), .actions :deep(.finder-open:hover) { background: var(--d3-glass-hover); color: var(--d3-on-band); }
.art-wrap { padding-block: var(--s5); }

/* ---- 2. the five types ---- */
.tiles { list-style: none; margin: var(--s5) 0 0; padding: 0; display: grid; align-items: stretch; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--s4); }
.tile-cell { grid-column: span 2; display: flex; align-items: stretch; }
.cell-sports, .cell-art { grid-column: span 3; }
.tile { position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: flex-start; align-self: stretch; width: 100%; min-height: var(--d3-h-home-tile); padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--c); color: var(--d3-on-type); text-decoration: none; }
.tile::after { content: ''; position: absolute; right: calc(var(--d3-size-home-orb) / -3); bottom: calc(var(--d3-size-home-orb) / -3); width: var(--d3-size-home-orb); height: var(--d3-size-home-orb); border-radius: 50%; background: var(--d3-ink-on-type-soft); pointer-events: none; }
.tile > * { position: relative; z-index: 1; }
.tone-sports { --c: var(--d3-type-sports); }
.tone-art { --c: var(--d3-type-art); }
.tone-music { --c: var(--d3-type-music); }
.tone-crafts_hobbies, .tone-crafts { --c: var(--d3-type-crafts); }
.tone-education { --c: var(--d3-type-education); }
.badge { display: grid; place-items: center; width: var(--d3-size-home-badge); height: var(--d3-size-home-badge); border-radius: 50%; background: var(--d3-on-type); color: var(--c); }
.badge :deep(.icon) { width: var(--d3-size-home-badge-icon); height: var(--d3-size-home-badge-icon); stroke-width: 2.2; }
.tile-name { margin-top: auto; padding-top: var(--s5); font-size: var(--d3-fs-home-tile); font-weight: 900; letter-spacing: -0.03em; line-height: 1.05; }
.tile-about { margin-top: var(--s1); font-weight: 600; }
.tile-go { display: inline-flex; align-items: center; gap: var(--s1); margin-top: var(--s3); font-weight: 800; }
.tile:hover .tile-go { text-decoration: underline; }
.tile:focus-visible { outline: var(--ring) solid var(--d3-band); outline-offset: var(--ring-offset); }
.tile:hover, .tile:focus-visible { box-shadow: var(--d3-shadow-lift); }
/* Hover and keyboard focus: the block lifts, its icon turns a little (the ball spins, the note hops), the corner circle grows and the arrow
   slides. Transform only, so nothing around it moves; reduced motion keeps only the shadow and the underline. */
@media (prefers-reduced-motion: no-preference) {
  .tile, .badge, .tile::after, .tile-go :deep(.icon) { transition: transform var(--d3-dur-hover) ease-out, box-shadow var(--d3-dur-hover) ease-out; }
  .tile:hover, .tile:focus-visible { transform: translateY(calc(-1 * var(--s1))); }
  .tile:hover .badge, .tile:focus-visible .badge { transform: scale(1.12) rotate(-8deg); }
  .tone-sports:hover .badge, .tone-sports:focus-visible .badge { transform: scale(1.12) rotate(180deg); }
  .tone-music:hover .badge, .tone-music:focus-visible .badge { transform: translateY(calc(-1 * var(--s1))) scale(1.12); }
  .tile:hover::after, .tile:focus-visible::after { transform: scale(1.15); }
  .tile:hover .tile-go :deep(.icon), .tile:focus-visible .tile-go :deep(.icon) { transform: translateX(var(--s1)); }
}

/* ---- 3. what you can do ---- */
.feat-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--s4); margin-top: var(--s5); }
.feat { padding: var(--s6); border-radius: var(--d3-radius-card); background: var(--surface); }
.feat h3 { font-size: var(--d3-fs-home-feat); line-height: 1.1; margin-top: var(--s4); }
.feat p { margin: var(--s2) 0 0; }
.feat-badge { display: grid; place-items: center; width: var(--d3-size-home-badge); height: var(--d3-size-home-badge); border-radius: 50%; background: var(--d3-on-type); color: var(--c, var(--d3-type-music)); }
.feat-badge :deep(.icon) { width: var(--d3-size-home-badge-icon); height: var(--d3-size-home-badge-icon); stroke-width: 2.2; }
.f-search { grid-column: span 7; background: var(--d3-band); color: var(--d3-on-band); --c: var(--d3-type-education); }
.f-search .feat-badge { background: var(--d3-type-education); color: var(--d3-on-type); }
.f-finder { grid-column: span 5; background: var(--d3-type-music); color: var(--d3-on-type); --c: var(--d3-type-music); }
.f-space { grid-column: span 7; background: var(--d3-type-art); color: var(--d3-on-type); --c: var(--d3-type-art); }
.f-space .space-list { margin-top: var(--s4); }
.f-place { grid-column: span 5; background: var(--d3-type-sports); color: var(--d3-on-type); --c: var(--d3-type-sports); }
.f-place .pill { background: var(--d3-ink-on-type-soft); color: var(--d3-on-type); }
.f-more { grid-column: span 12; }
.f-more h3 { margin-top: 0; }
.pills { list-style: none; display: flex; flex-wrap: wrap; gap: var(--s2); margin: var(--s4) 0 0; padding: 0; }
.pill { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--d3-size-home-dot); padding: 0 var(--s4); border-radius: var(--radius-pill); font-weight: 800; background: var(--d3-glass-strong); }
.f-finder .pill { background: var(--d3-ink-on-type-soft); color: var(--d3-on-type); }
.space-list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--s2); }
.space-list li { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--d3-h-field); padding: 0 var(--s5) 0 var(--s4); border-radius: var(--radius-pill); background: var(--d3-on-type); color: var(--d3-on-band); font-size: var(--d3-fs-home-lead); font-weight: 800; }
.more { list-style: none; margin: var(--s4) 0 0; padding: 0; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--s5) var(--s6); }
.more li { grid-column: span 2; display: flex; gap: var(--s4); align-items: flex-start; }
.more li:nth-child(n+4) { grid-column: span 3; }
.more h4 { margin: 0; font-size: var(--d3-fs-row); font-weight: 900; }
.more p { margin: var(--s1) 0 0; color: var(--muted); }
.dot { flex: none; display: grid; place-items: center; width: var(--d3-size-home-dot); height: var(--d3-size-home-dot); border-radius: 50%; background: var(--c); color: var(--d3-on-type); }
.dot :deep(.icon) { width: var(--d3-size-home-dot-icon); height: var(--d3-size-home-dot-icon); }

/* ---- 4. steps ---- */
.steps { list-style: none; margin: var(--s6) 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s5); }
.step { position: relative; }
.step:not(:last-child)::after { content: ''; position: absolute; top: calc(var(--d3-size-home-num) / 2 - var(--d3-home-line) / 2); left: calc(var(--d3-size-home-num) + var(--s3)); right: calc(-1 * var(--s5) + var(--s3)); height: var(--d3-home-line); border-radius: var(--s1); background: var(--d3-glass-hover); }
.num { display: grid; place-items: center; width: var(--d3-size-home-num); height: var(--d3-size-home-num); border-radius: 50%; background: var(--c); color: var(--d3-on-type); font-size: var(--d3-fs-home-feat); font-weight: 900; }
.step h3 { margin-top: var(--s4); font-size: var(--d3-fs-row); }
.step p { margin: var(--s2) 0 0; color: var(--d3-on-band-soft); }

/* ---- 6. closing ---- */
.closing { padding-block: calc(var(--s7) * 1.5) calc(var(--s7) * 2); }
.actions { display: flex; flex-wrap: wrap; gap: var(--s3); margin-top: var(--s5); }
.go { display: inline-flex; align-items: center; justify-content: center; min-height: var(--d3-h-field); padding: 0 var(--s6); border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font-weight: 800; text-decoration: none; white-space: nowrap; }
.go:hover { background: var(--d3-action-hover); color: var(--d3-on-action); }
.go.ghost { background: var(--d3-action-soft); color: var(--d3-link); }
.go.ghost:hover { background: var(--d3-action-soft-hover); color: var(--d3-link); }
.actions :deep(.finder-open) { background: var(--d3-action-soft); color: var(--d3-link); }
.actions :deep(.finder-open:hover) { background: var(--d3-action-soft-hover); color: var(--d3-link); }

@media (max-width: 959px) {
  .hero-grid { grid-template-columns: minmax(0, 1fr); }
  .art-wrap { width: var(--d3-w-home-art-strip); margin-inline: auto; padding-top: 0; }
  .steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .step:nth-child(2)::after { display: none; }
  .f-search, .f-finder { grid-column: span 12; }
  .f-space, .f-place { grid-column: span 12; }
}
@media (max-width: 599px) {
  .section { padding-block: var(--s7); }
  h1 { font-size: var(--d3-fs-home-h1-phone); }
  h2 { font-size: var(--d3-fs-home-h2-phone); }
  .hero { padding: var(--s5) 0 var(--s4) var(--s4); } /* room so the bracket's bottom line ends under the finder button, not across it */
  .hero::before, .hero::after { width: var(--d3-frame-phone); border-left-width: var(--d3-frame-line-phone); }
  .hero::before { height: var(--d3-frame-phone); border-top-width: var(--d3-frame-line-phone); }
  .hero::after { height: calc(var(--d3-frame-phone) / 2.2); border-bottom-width: var(--d3-frame-line-phone); }
  .ara { display: none; } /* a phone submits with Enter or the search icon, as on Kurs ara */
  .art-wrap { display: none; } /* on a phone the shapes crowd the hero (owner); the search comes first */
  .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); }
  .tile-cell, .cell-art { grid-column: span 1; }
  .cell-sports { grid-column: span 2; }
  .tile { min-height: var(--d3-h-home-tile-phone); padding: var(--s4); }
  .badge, .feat-badge { width: var(--d3-size-home-badge-phone); height: var(--d3-size-home-badge-phone); }
  .badge :deep(.icon), .feat-badge :deep(.icon) { width: var(--d3-size-home-badge-icon-phone); height: var(--d3-size-home-badge-icon-phone); }
  .tile-name { font-size: var(--d3-fs-home-tile-phone); }
  .feat { padding: var(--s5); }
  .more { grid-template-columns: minmax(0, 1fr); }
  .more li, .more li:nth-child(n+4) { grid-column: auto; }
  .steps { grid-template-columns: minmax(0, 1fr); gap: var(--s6); }
  .step { padding-left: calc(var(--d3-size-home-num) + var(--s4)); }
  .step .num { position: absolute; left: 0; top: 0; }
  .step h3 { margin-top: 0; }
  .step:not(:last-child)::after { top: calc(var(--d3-size-home-num) + var(--s2)); bottom: calc(-1 * var(--s6) + var(--s2)); left: calc(var(--d3-size-home-num) / 2 - var(--d3-home-line) / 2); right: auto; width: var(--d3-home-line); height: auto; }
  .step:nth-child(2)::after { display: block; }
  .actions > * { flex: 1 1 100%; }
  .go, .actions :deep(.finder-open) { width: 100%; }
}
</style>
