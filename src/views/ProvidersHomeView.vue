<script setup lang="ts">
/**
 * Kurumlar için (/kurumlar-icin), Design 3.0: the home page's other half, for people who offer courses. Hero, what a kurum can do, how to
 * start, and the two plans (no prices: the stores own them) with the stores they are bought in. "Kurum hesabı aç" opens sign-up with the kurum account chosen.
 */
import { computed } from 'vue'
import HomeArt from '@/components/home/HomeArt.vue'
import HomeSwitch from '@/components/home/HomeSwitch.vue'
import StoreLinks from '@/components/home/StoreLinks.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import CourtLines from '@/components/ui/CourtLines.vue'
import { session } from '@/auth/session'
import { usePageTitle } from '@/composables/usePageTitle'
import { APP_STORE_URL, GOOGLE_PLAY_URL } from '@/constants'
import { t } from '@/i18n'

usePageTitle(() => t.landing.providers.link)

const FEATURES: { key: 'courses' | 'applications' | 'attendance' | 'dues' | 'equipment'; icon: IconName }[] = [
  { key: 'courses', icon: 'calendar' },
  { key: 'applications', icon: 'apply' },
  { key: 'attendance', icon: 'check-double' },
  { key: 'dues', icon: 'tag' },
  { key: 'equipment', icon: 'list' },
]
const MORE: { key: string; icon: IconName; tone: string }[] = [
  { key: 'students', icon: 'user', tone: 'sports' },
  { key: 'messages', icon: 'send', tone: 'education' },
  { key: 'announcements', icon: 'bell', tone: 'music' },
  { key: 'stats', icon: 'sort', tone: 'art' },
  { key: 'reports', icon: 'download', tone: 'crafts' },
  { key: 'team', icon: 'plus', tone: 'sports' },
]
const STEP_TONES = ['sports', 'music', 'crafts', 'education']

const signUp = { path: '/register', query: { account: 'provider' } }
const role = computed(() => (!session.isAuthenticated.value ? 'guest' : session.isProviderManager.value ? 'manager' : 'user'))
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band hero-band">
      <CourtLines class="court" />
      <div class="wrap hero-grid">
        <HomeSwitch class="switch" />
        <section class="hero" aria-labelledby="providers-title">
          <h1 id="providers-title" data-test="providers-title">{{ t.landing.providers.titleA }} <span class="mark">{{ t.landing.providers.titleB }}</span> {{ t.landing.providers.titleC }}</h1>
          <p class="lead">{{ t.landing.providers.introA }}</p>
          <p class="soft">{{ t.landing.providers.introB }}</p>
          <p class="actions">
            <RouterLink v-if="role === 'guest'" :to="signUp" class="go" data-test="providers-open">{{ t.landing.providers.open }}</RouterLink>
            <RouterLink v-else-if="role === 'manager'" to="/panel" class="go" data-test="providers-panel">{{ t.landing.providers.panel }}</RouterLink>
            <span v-else class="soft" data-test="providers-other-account">{{ t.landing.providers.otherAccount }}</span>
          </p>
        </section>
        <div class="art-wrap"><HomeArt /></div>
      </div>
    </div>

    <section class="section wrap" aria-labelledby="providers-features">
      <h2 id="providers-features">{{ t.landing.providers.featuresTitle }}</h2>
      <div class="feat-grid" data-test="providers-features">
        <article v-for="f in FEATURES" :key="f.key" :class="['feat', `f-${f.key}`]">
          <span class="badge" aria-hidden="true"><AppIcon :name="f.icon" /></span>
          <h3>{{ t.landing.providers[f.key].title }}</h3>
          <p>{{ t.landing.providers[f.key].text }}</p>
        </article>
        <article class="feat f-more">
          <h3>{{ t.landing.providers.moreTitle }}</h3>
          <ul class="more">
            <li v-for="m in MORE" :key="m.key">
              <span :class="['dot', `tone-${m.tone}`]" aria-hidden="true"><AppIcon :name="m.icon" /></span>
              <div>
                <h4>{{ t.landing.providers.more[m.key].title }}</h4>
                <p>{{ t.landing.providers.more[m.key].text }}</p>
              </div>
            </li>
          </ul>
        </article>
      </div>
    </section>

    <section class="band d3-band" aria-labelledby="providers-steps">
      <div class="wrap section">
        <h2 id="providers-steps">{{ t.landing.providers.stepsTitle }}</h2>
        <ol class="steps" data-test="providers-steps">
          <li v-for="(step, i) in t.landing.providers.steps" :key="step.title">
            <span :class="['num', `tone-${STEP_TONES[i]}`]" aria-hidden="true">{{ i + 1 }}</span>
            <div>
              <h3>{{ step.title }}</h3>
              <p>{{ step.text }}</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <section class="wrap plans-section" aria-labelledby="providers-plans">
      <h2 id="providers-plans">{{ t.landing.providers.plansTitle }}</h2>
      <p class="sec-text">{{ t.landing.providers.plansText }}</p>
      <StoreLinks on-page :app-store="APP_STORE_URL" :google-play="GOOGLE_PLAY_URL" />
      <div class="plans" data-test="providers-plans">
        <article v-for="p in t.landing.providers.plans" :key="p.name" class="feat">
          <h3>{{ p.name }}</h3>
          <ul>
            <li v-for="item in p.items" :key="item"><AppIcon name="check" />{{ item }}</li>
          </ul>
        </article>
      </div>
      <p v-if="role === 'guest'" class="actions"><RouterLink :to="signUp" class="go">{{ t.landing.providers.open }}</RouterLink></p>
    </section>
  </div>
</template>

<style scoped>
/* The same frame, type sizes and colours as the home page (HomeView.vue) */
.d3-page { background: var(--d3-page); color: var(--ink); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.section { padding-block: calc(var(--s7) * 1.5); }
h2 { margin: 0; font-size: var(--d3-fs-home-h2); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1.05; }
h3 { margin: 0; font-size: var(--d3-fs-home-feat); font-weight: 900; letter-spacing: -0.02em; line-height: 1.1; }
.sec-text { margin: var(--s3) 0 0; max-width: var(--d3-w-home-text); font-size: var(--d3-fs-home-lead); color: var(--muted); }

.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); }
.band .wrap { position: relative; }
.hero-band { padding-bottom: var(--s7); }
.hero-band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.hero-grid { display: grid; grid-template-columns: minmax(0, 1fr) var(--d3-w-home-art); column-gap: var(--s7); align-items: center; }
.switch { grid-column: 1 / -1; margin-top: var(--s4); }
.hero { padding-block: var(--s6); }
h1 { margin: 0; font-size: var(--d3-fs-home-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 0.98; color: var(--d3-on-band); }
.mark { color: var(--d3-type-music); }
.lead { margin: var(--s4) 0 0; max-width: var(--d3-w-home-text); font-size: var(--d3-fs-home-lead); font-weight: 600; color: var(--d3-on-band); }
.soft { margin: var(--s2) 0 0; color: var(--d3-on-band-soft); }
.art-wrap { padding-block: var(--s5); }
.actions { margin: var(--s5) 0 0; }
.go { display: inline-flex; align-items: center; justify-content: center; min-height: var(--d3-h-field); padding: 0 var(--s6); border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font-weight: 800; text-decoration: none; }
.go:hover { background: var(--d3-action-hover); color: var(--d3-on-action); }
.band .go:focus-visible { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }

.feat-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--s4); margin-top: var(--s5); }
.feat { padding: var(--s6); border-radius: var(--d3-radius-card); background: var(--d3-surface); }
.feat p { margin: var(--s2) 0 0; }
.badge { display: grid; place-items: center; width: var(--d3-size-home-badge); height: var(--d3-size-home-badge); margin-bottom: var(--s4); border-radius: 50%; background: var(--d3-on-type); color: var(--c); }
.badge :deep(.icon) { width: var(--d3-size-home-badge-icon); height: var(--d3-size-home-badge-icon); stroke-width: 2.2; }
.f-courses { grid-column: span 7; background: var(--d3-band); color: var(--d3-on-band); }
.f-courses .badge { background: var(--d3-type-education); color: var(--d3-on-type); }
.f-applications { grid-column: span 5; --c: var(--d3-type-music); }
.f-attendance { grid-column: span 4; --c: var(--d3-type-sports); }
.f-dues { grid-column: span 4; --c: var(--d3-type-art); }
.f-equipment { grid-column: span 4; --c: var(--d3-type-crafts); }
.f-applications, .f-attendance, .f-dues, .f-equipment { background: var(--c); color: var(--d3-on-type); }
.f-more { grid-column: span 12; }
.more { list-style: none; margin: var(--s4) 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s5) var(--s6); }
.more li { display: flex; gap: var(--s4); align-items: flex-start; }
.more h4 { margin: 0; font-size: var(--d3-fs-row); font-weight: 900; }
.more p { margin: var(--s1) 0 0; color: var(--muted); }
.tone-sports { --c: var(--d3-type-sports); }
.tone-art { --c: var(--d3-type-art); }
.tone-music { --c: var(--d3-type-music); }
.tone-crafts { --c: var(--d3-type-crafts); }
.tone-education { --c: var(--d3-type-education); }
.dot { flex: none; display: grid; place-items: center; width: var(--d3-size-home-dot); height: var(--d3-size-home-dot); border-radius: 50%; background: var(--c); color: var(--d3-on-type); }
.dot :deep(.icon) { width: var(--d3-size-home-dot-icon); height: var(--d3-size-home-dot-icon); }

.steps { list-style: none; margin: var(--s6) 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s5); }
.num { display: grid; place-items: center; width: var(--d3-size-home-num); height: var(--d3-size-home-num); margin-bottom: var(--s4); border-radius: 50%; background: var(--c); color: var(--d3-on-type); font-size: var(--d3-fs-home-feat); font-weight: 900; }
.steps h3 { font-size: var(--d3-fs-row); }
.steps p { margin: var(--s2) 0 0; color: var(--d3-on-band-soft); }

.plans-section { padding-block: calc(var(--s7) * 1.5) calc(var(--s7) * 2); }
.plans { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s4); margin-top: var(--s5); }
.plans ul { list-style: none; margin: var(--s4) 0 0; padding: 0; display: grid; gap: var(--s3); }
.plans li { display: flex; align-items: flex-start; gap: var(--s3); }
.plans :deep(.icon) { flex: none; margin-top: 0.15em; color: var(--d3-link); }

@media (max-width: 959px) {
  .hero-grid { grid-template-columns: minmax(0, 1fr); }
  .art-wrap { display: none; }
  .f-courses, .f-applications, .f-attendance, .f-dues, .f-equipment { grid-column: span 12; }
  .more, .steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 599px) {
  .section { padding-block: var(--s7); }
  .plans-section { padding-top: var(--s7); }
  h1 { font-size: var(--d3-fs-home-h1-phone); }
  h2 { font-size: var(--d3-fs-home-h2-phone); }
  .feat { padding: var(--s5); }
  .badge { width: var(--d3-size-home-badge-phone); height: var(--d3-size-home-badge-phone); }
  .badge :deep(.icon) { width: var(--d3-size-home-badge-icon-phone); height: var(--d3-size-home-badge-icon-phone); }
  .more, .steps, .plans { grid-template-columns: minmax(0, 1fr); }
  .steps li { display: flex; gap: var(--s4); }
  .num { flex: none; margin: 0; }
  .go { width: 100%; }
}
</style>
