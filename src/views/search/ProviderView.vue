<script setup lang="ts">
/**
 * The public page of a kurum (docs/tabs/course-search.md section 4, API doc 18 `GET /providers/{id}/public`): about, logo, contact
 * (public on purpose, labelled as such), working hours, locations and its published courses as the same rows as the search.
 * Texts the kurum wrote are shown as text. A kurum that is not public is a calm 404.
 * Design 3.0 (docs/STATUS.md): navy band head with the logo, white cards over it, a contact card on the right (sticky), the course list as Design 3.0 rows.
 */
import CourtLines from '@/components/ui/CourtLines.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { searchApi } from '@/api/search'
import type { PublicPlace, PublicProvider } from '@/api/types'
import MessageEntry from '@/components/entry/MessageEntry.vue'
import CopyLinkButton from '@/components/entry/CopyLinkButton.vue'
import ReportLink from '@/components/entry/ReportLink.vue'
import { directionsUrl } from '@/components/map/directions'
import VenueMap from '@/components/map/VenueMap.vue'
import { transitIcon } from '@/components/map/transitIcon'
import CourseRowD3 from '@/components/search/CourseRowD3.vue'
import SocialIcon from '@/components/search/SocialIcon.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { useSaveSide } from '@/composables/useSaveSide'
import { formatPhone } from '@/format'
import { errorMessage, t } from '@/i18n'
import { waitInWords } from '@/search/courseText'
import { externalUrl } from '@/search/safeLink'
import { socialLinks } from '@/search/socialLink'
import type { VenuePoint } from '@/components/map/VenueMap.vue'
import { SOCIAL_KEYS } from '@/panel/providerForm'

const route = useRoute()
useSaveSide()
const { notice, show, clear, focusTitle } = useNotice()

/** After a saved report: the message is at the top of the page, so take the person there. */
function reported(): void {
  show('success', t.report.sent)
  void focusTitle()
}

const provider = ref<PublicProvider | null>(null)
const status = ref<'loading' | 'ready' | 'notfound' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

const providerId = computed(() => String(route.params.id ?? ''))
usePageTitle(() => provider.value?.name ?? null)

async function load(): Promise<void> {
  const mine = ++token
  status.value = 'loading'
  provider.value = null
  try {
    const res = await searchApi.provider(providerId.value)
    if (mine !== token) return
    provider.value = res
    status.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    if (e instanceof ApiError && e.status === 404) status.value = 'notfound'
    else {
      loadError.value = e instanceof ApiError && e.status === 429 ? t.search.rateLimited(waitInWords(e.retryAfter)) : errorMessage(e)
      status.value = 'error'
    }
  }
}
watch(providerId, () => void load(), { immediate: true })

const p = computed(() => provider.value)
/** A logo file that does not load is left out rather than shown broken. */
const logoFailed = ref(false)
watch(providerId, () => (logoFailed.value = false))
const website = computed(() => externalUrl(p.value?.website))
const social = computed(() =>
  socialLinks(p.value?.socialLinks, SOCIAL_KEYS).map((l) => ({ ...l, label: t.provider.info.socialKeys[l.key] ?? l.key })),
)
/** The courses in pages of 10 (the API sends up to 50 at once), with the same page numbers as Kurs ara; back to page 1 for another kurum. */
const COURSES_PER_PAGE = 10
const coursePage = ref(1)
const courseCount = computed(() => p.value?.courses.length ?? 0)
const coursePages = computed(() => Math.max(1, Math.ceil(courseCount.value / COURSES_PER_PAGE)))
const pageCourses = computed(() => (p.value?.courses ?? []).slice((coursePage.value - 1) * COURSES_PER_PAGE, coursePage.value * COURSES_PER_PAGE))
const coursesTitle = ref<HTMLElement | null>(null)
watch(() => route.params.id, () => (coursePage.value = 1))
function goCoursePage(n: number): void {
  coursePage.value = n
  coursesTitle.value?.scrollIntoView?.({ block: 'start' })
}

const hours = computed(() => (p.value?.workingHours?.days ?? []).map((d, i) => ({ key: d.day, name: t.courses.days[i] ?? '', open: d.open, time: d.open ? `${(d.opensAt ?? '').slice(0, 5)}–${(d.closesAt ?? '').slice(0, 5)}` : '' })))
const ages = computed(() => (p.value ? t.search.ageRange(p.value.ageMin, p.value.ageMax) : ''))
const disabilityTypes = computed(() => {
  const x = p.value
  if (!x) return ''
  const labels = x.disabilityTypes.filter((d) => d !== 'OTHER').map((d) => t.provider.info.disabilityTypeLabels[d] ?? d)
  if (x.disabilityTypes.includes('OTHER')) labels.push(x.disabilityOtherText || (t.provider.info.disabilityTypeLabels.OTHER ?? ''))
  return labels.join(', ')
})
const placeText = (pl: PublicPlace): string => [pl.neighborhoodName, pl.districtName, pl.cityName].filter((v): v is string => !!v).join(', ')
const phoneHref = computed(() => `tel:${(p.value?.contact?.phone ?? '').replace(/[^\d+]/g, '')}`)
const emailHref = computed(() => `mailto:${encodeURI(p.value?.contact?.email ?? '')}`)
/** The address in two pieces, so a long one breaks before the @ and never inside a name (as on the course page) */
const emailParts = computed(() => { const e = p.value?.contact?.email ?? ''; const at = e.lastIndexOf('@'); return at > 0 ? [e.slice(0, at), e.slice(at + 1)] : [e] })
/** The kurum's square when it has no logo (or the file fails): its initials. */
const initials = computed(() =>
  (p.value?.name ?? '')
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join('')
    .toLocaleUpperCase('tr-TR'),
)
/** The band's place pill: district and city of the main (else first) venue; nothing when the kurum has no venue. */
const bandPlace = computed(() => {
  const v = p.value?.venues.find((x) => x.primary) ?? p.value?.venues[0]
  return v ? [v.place.districtName, v.place.cityName].filter((x): x is string => !!x).join(', ') : ''
})
/** The map: every venue that shows its exact address has a point; a venue that shows only its district never does (privacy rule). */
const venuePoints = computed<VenuePoint[]>(() =>
  (p.value?.venues ?? []).flatMap((v) => (v.exact && v.exact.latitude !== null && v.exact.longitude !== null ? [{ lat: v.exact.latitude, lng: v.exact.longitude, label: v.exact.label }] : [])),
)
const hasMap = computed(() => venuePoints.value.length > 0)
const hasContact = computed(() => !!p.value?.contact && !!(p.value.contact.phone || p.value.contact.email))
const hasProfile = computed(() => !!p.value && (ages.value !== '' || !!p.value.activitiesText || p.value.activeAthleteCount !== null || !!p.value.staffExperienceText))
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <!-- faint court lines, drawn: decoration only -->
      <CourtLines class="court" />
      <div class="wrap">
        <RouterLink to="/courses" class="back" data-test="back"><AppIcon name="chevron-left" />{{ t.providerPage.findCourses }}</RouterLink>

        <header v-if="p" class="head hero">
          <img v-if="p.logo && !logoFailed" @error="logoFailed = true" :src="p.logo.urls.medium" :alt="t.providerPage.logoAlt(p.name)" :width="p.logo.width" :height="p.logo.height" class="logo" decoding="async" />
          <span v-else class="logo initials" aria-hidden="true">{{ initials }}</span>
          <div class="who">
            <h1>{{ p.name }}</h1>
            <ul class="tags" :aria-label="p.name">
              <li class="glass" data-test="kind">{{ t.provider.types[p.providerType] }}</li>
              <li v-if="bandPlace" class="glass" data-test="band-place"><AppIcon name="map-pin" />{{ bandPlace }}</li>
              <li class="glass" data-test="course-count-pill">{{ t.providerPage.courseCount(p.publishedCourseCount) }}</li>
            </ul>
          </div>
        </header>
      </div>
    </div>

    <div class="wrap">
      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

      <div v-if="status !== 'ready'" class="state pane">
        <SkeletonRows v-if="status === 'loading'" :rows="4" />
        <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
        <EmptyState v-else-if="status === 'notfound'" :title="t.providerPage.notFoundTitle" :text="t.providerPage.notFoundText" :level="1">
          <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.providerPage.findCourses }}</RouterLink>
        </EmptyState>
      </div>

      <article v-else-if="p">
        <div class="layout">
          <!-- The contact card (Decision card pattern, as on the course page): Mesaj gönder + Şikayet et, then the public contact; sticky on wide screens -->
          <aside class="decide pane side">
            <div class="acts">
              <div class="btn-row fill">
                <MessageEntry :provider-id="p.id" icon />
                <ReportLink target-type="PROVIDER" :target-id="p.id" @sent="reported" />
              </div>
              <CopyLinkButton class="copy-link" @failed="show('error', $event)" />
            </div>
            <section v-if="hasContact || website || social.length" class="reach" aria-labelledby="contact-title">
              <h2 id="contact-title">{{ t.providerPage.contact }}</h2>
              <a v-if="p.contact?.phone" :href="phoneHref" class="tap" data-test="phone"><span class="dot" aria-hidden="true"><AppIcon name="phone" /></span>{{ formatPhone(p.contact.phone) }}</a>
              <a v-if="p.contact?.email" :href="emailHref" class="tap" data-test="email"><span class="dot" aria-hidden="true"><AppIcon name="send" /></span><span class="addr"><span>{{ emailParts[0] }}</span><span v-if="emailParts[1]">@{{ emailParts[1] }}</span></span></a>
              <a v-if="website" :href="website" class="tap" rel="noopener noreferrer" target="_blank" data-test="website"><span class="dot" aria-hidden="true"><AppIcon name="external" /></span><span class="addr"><span class="visually-hidden">{{ t.providerPage.website }}: </span>{{ website }}</span></a>
              <a v-for="s in social" :key="s.key" :href="s.href" class="tap" rel="noopener noreferrer" target="_blank" :data-test="`social-${s.key}`">
                <span class="dot" aria-hidden="true"><SocialIcon :name="s.key" /></span><span class="addr"><span class="visually-hidden">{{ s.label }}: </span>{{ s.handle }}</span>
              </a>
            </section>
          </aside>

          <div class="content main">
            <section v-if="p.description" class="pane" aria-labelledby="about-title">
              <h2 id="about-title" class="h c1">{{ t.providerPage.about }}</h2>
              <p class="text about">{{ p.description }}</p>
            </section>

            <section v-if="hasProfile" class="pane" aria-labelledby="profile-title">
              <h2 id="profile-title" class="h c3">{{ t.providerPage.profileTitle }}</h2>
              <dl class="infos">
                <div v-if="ages" class="info"><dt>{{ t.providerPage.ageRange }}</dt><dd>{{ ages }}</dd></div>
                <div v-if="p.activitiesText" class="info wide"><dt>{{ t.providerPage.activities }}</dt><dd class="text">{{ p.activitiesText }}</dd></div>
                <div v-if="p.activeAthleteCount !== null" class="info"><dt>{{ t.providerPage.athletes }}</dt><dd>{{ p.activeAthleteCount }}</dd></div>
                <div v-if="p.staffExperienceText" class="info wide"><dt>{{ t.providerPage.staff }}</dt><dd class="text">{{ p.staffExperienceText }}</dd></div>
              </dl>
            </section>

            <section v-if="p.venues.length || p.serviceAreas.length" class="pane" aria-labelledby="loc-title">
              <h2 id="loc-title" class="h c4">{{ t.providerPage.locations }}</h2>
              <ul v-if="p.venues.length" class="plain venues">
                <li v-for="(v, i) in p.venues" :key="i" class="venue">
                  <span class="dot" aria-hidden="true"><AppIcon name="map-pin" /></span>
                  <div class="venue-body">
                    <strong v-if="v.exact?.label" class="text">{{ v.exact.label }}</strong>
                    <span v-if="v.exact?.addressLine" class="text">{{ v.exact.addressLine }}</span>
                    <span class="text muted">{{ placeText(v.place) }}</span>
                    <span v-if="v.primary" class="muted">{{ t.providerPage.primary }}</span>
                    <a v-if="v.exact && v.exact.latitude !== null && v.exact.longitude !== null" class="way" :href="directionsUrl(v.exact.latitude, v.exact.longitude)" target="_blank" rel="noopener noreferrer" :aria-label="t.visit.directionsTo(v.exact.label || p.name)" data-test="directions"><AppIcon name="external" />{{ t.visit.directions }}</a>
                    <ul v-if="v.transitStops.length" class="plain transit" :aria-label="t.providerPage.transit">
                      <li v-for="s in v.transitStops" :key="`${s.mode}-${s.stopName}`" class="stop">
                        <AppIcon :name="transitIcon(s.mode)" :label="t.course.transitMode[s.mode]" class="stop-icon" />
                        <span class="text stop-name">{{ s.stopName }}</span>
                        <span v-if="s.distanceM !== null" class="muted stop-dist">{{ t.course.transitDistance(s.distanceM) }}</span>
                      </li>
                    </ul>
                  </div>
                </li>
              </ul>
              <VenueMap v-if="hasMap" class="venue-map" :points="venuePoints" :title="t.providerPage.mapTitle" />
              <template v-if="p.serviceAreas.length">
                <h3 class="sub">{{ t.providerPage.serviceAreas }}</h3>
                <ul class="plain"><li v-for="(a, i) in p.serviceAreas" :key="i" class="text">{{ placeText(a) }}</li></ul>
              </template>
            </section>

            <section v-if="hours.length || p.workingHoursText" class="pane" aria-labelledby="hours-title">
              <h2 id="hours-title" class="h c5">{{ t.providerPage.hours }}</h2>
              <ul v-if="hours.length" class="plain days">
                <li v-for="h in hours" :key="h.key"><span class="day">{{ h.name }}</span> <span :class="{ closed: !h.open }">{{ h.open ? h.time : t.providerPage.closed }}</span></li>
              </ul>
              <p v-if="p.workingHours?.publicHolidaysClosed" class="muted">{{ t.providerPage.holidaysClosed }}</p>
              <p v-if="p.workingHoursText" class="text">{{ p.workingHoursText }}</p>
            </section>

            <section v-if="p.worksWithDisabilities" class="pane" aria-labelledby="dis-title">
              <h2 id="dis-title" class="h c1">{{ t.providerPage.disability }}</h2>
              <p>{{ t.providerPage.disabilityYes }}</p>
              <p v-if="p.disabilityApproach" class="text">{{ t.provider.info.approaches[p.disabilityApproach] }}</p>
              <p v-if="disabilityTypes" class="text">{{ disabilityTypes }}</p>
              <p v-if="p.disabilityNotes" class="text"><strong>{{ t.providerPage.disabilityNotes }}:</strong> {{ p.disabilityNotes }}</p>
            </section>

            <!-- Last: the list has pages, so nothing sits under it (owner, 2026-12-27) -->
            <section class="pane courses" aria-labelledby="courses-title">
              <h2 id="courses-title" ref="coursesTitle" class="h c2">{{ t.providerPage.courses }}</h2>
              <p v-if="p.courses.length === 0" data-test="no-courses">{{ t.providerPage.noCourses }}</p>
              <ul v-else class="list">
                <CourseRowD3 v-for="c in pageCourses" :key="c.id" :card="c" :level="3" @failed="show('error', $event)" @changed="clear" />
              </ul>
              <PagerNav v-if="coursePages > 1" class="course-pager" :total-pages="coursePages" :page="coursePage" data-test="course-pager" @update:page="goCoursePage" />
              <p v-if="p.publishedCourseCount > p.courses.length" class="muted">{{ t.providerPage.firstOnly(p.courses.length) }}</p>
            </section>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* Design 3.0 (tokens.css --d3-*): values come from tokens; the shared pieces inside follow .d3-theme. */
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }

/* ---- the navy band ---- */
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding-bottom: var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible), .band :deep(button:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.back { display: inline-flex; align-items: center; gap: var(--s1); margin-top: var(--s4); min-height: var(--target); color: var(--d3-on-band); font-weight: 700; }
.back:hover { color: var(--d3-on-band); text-decoration: underline; }
.hero { position: relative; display: flex; align-items: center; gap: var(--s4); margin: var(--s3) 0 0; }
.who { flex: 1 1 auto; min-width: 0; }
.logo { display: block; flex: none; width: var(--d3-size-logo-hero); height: var(--d3-size-logo-hero); object-fit: cover; border-radius: var(--d3-radius-card); background: var(--d3-on-band); }
.logo.initials { display: grid; place-items: center; background: var(--d3-action); color: var(--d3-on-action); font-size: var(--d3-fs-h2); font-weight: 900; }
h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); overflow-wrap: anywhere; }
.tags { list-style: none; display: flex; flex-wrap: wrap; gap: var(--s2); margin: var(--s4) 0 0; padding: 0; }
.glass { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--s6); padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--d3-glass-strong); color: var(--d3-on-band); font-weight: 700; font-size: var(--fs-small); }

/* ---- the body: cards rising over the band ---- */
.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); align-items: start; margin-top: calc(-1 * var(--d3-overlap-phone)); position: relative; }
.state { margin-top: calc(-1 * var(--d3-overlap-phone)); position: relative; }
.pane { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.content { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); min-width: 0; }
.h { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: -0.025em; }
.h::before { content: ''; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--d3-action); }
/* One colour per section, the five type colours in turn (owner 2026-12-20: a page all in one colour was too much) */
.h.c1::before { background: var(--d3-type-sports); }
.h.c2::before { background: var(--d3-type-art); }
.h.c3::before { background: var(--d3-type-music); }
.h.c4::before { background: var(--d3-type-crafts); }
.h.c5::before { background: var(--d3-type-education); }
.sub { margin: var(--s4) 0 var(--s2); font-size: var(--fs-item); font-weight: 800; }
.text { white-space: pre-line; overflow-wrap: anywhere; }
.about { max-width: var(--w-text); line-height: var(--lh-text); font-size: var(--fs-item); margin: 0; }
.plain { list-style: none; margin: 0 0 var(--s2); padding: 0; }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s1); }
.course-pager { margin-top: var(--s4); }
#courses-title { scroll-margin-top: var(--s7); }
.infos { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--d3-w-card-head), 1fr)); gap: var(--s3); margin: 0; }
.info { padding: var(--s3) var(--s4); border-radius: var(--d3-radius-card); background: var(--field); min-width: 0; }
.info.wide { grid-column: 1 / -1; } /* long texts (Faaliyetler, Ekibin deneyimi) use the card's full width; short facts stay in the grid */
.info dt { color: var(--muted); font-size: var(--fs-small); }
.info dd { margin: 0; font-weight: 700; }
.dot { display: grid; place-items: center; flex: none; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--d3-action); color: var(--d3-on-action); }
.dot :deep(.icon) { width: var(--d3-size-dot-icon); height: var(--d3-size-dot-icon); stroke-width: 2.2; }
.venues { display: grid; gap: var(--s2); }
.venue { display: flex; align-items: flex-start; gap: var(--s3); padding: var(--s3); border-radius: var(--d3-radius-card); background: var(--field); }
.venue-body { display: grid; gap: 0; min-width: 0; flex: 1 1 auto; }
.transit { margin: var(--s2) 0 0; }
.stop { display: flex; align-items: center; gap: var(--s2); min-width: 0; padding: var(--s1) 0; }
.stop-icon { flex: none; }
.stop-name { flex: 1; min-width: 0; }
.stop-dist { flex: none; white-space: nowrap; text-align: end; }
.venue-map { margin: var(--s4) 0 0; }
/* the map's own heading looks like the card headings: the colour bar before the word, with a gap */
.venue-map :deep(h2) { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s3); font-size: var(--fs-item); font-weight: 900; }
.venue-map :deep(h2)::before { content: ''; flex: none; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--d3-action); }
.venue-map :deep(.map) { border-radius: var(--d3-radius-card); overflow: hidden; }
.days { display: grid; gap: var(--s2); }
.days li { display: flex; align-items: center; gap: var(--s3); }
.day { display: inline-flex; align-items: center; justify-content: center; min-width: var(--w-day); min-height: var(--d3-h-seg); padding: 0 var(--s4); border-radius: var(--radius-pill); background: var(--d3-action-soft); color: var(--primary-text); font-weight: 800; }
.closed { color: var(--muted); }

/* ---- the contact card ---- */
.decide { display: block; }
.acts { display: grid; gap: var(--s2); }
.acts :deep(.copy-link.btn) { font-weight: var(--fw-regular); }
.way { color: var(--primary-text); display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--target); font-weight: 700; justify-self: start; }
.acts :deep(.btn) { min-height: var(--d3-h-seg); }
/* "Mesaj gönder" (green) and "Şikayet et" side by side, not bold, so both fit (owner, 2026-12-18) */
.acts :deep(.btn.contact) { width: 100%; background: var(--d3-type-sports); color: var(--d3-on-type); }
.acts :deep(.btn.contact:hover:not(:disabled)) { background: color-mix(in srgb, var(--d3-type-sports) 85%, var(--d3-on-type)); color: var(--d3-on-type); }
.acts .btn-row.fill { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s2); }
.acts .btn-row.fill:has(> :only-child) { grid-template-columns: minmax(0, 1fr); } /* a kurum account has only Şikayet et: no empty second column */
.acts .btn-row.fill :deep(.btn) { font-weight: var(--fw-regular); padding-inline: var(--s2); gap: var(--s1); white-space: nowrap; }
.reach { margin-top: var(--s5); display: grid; gap: var(--s2); }
.reach h2 { margin: 0; font-size: var(--fs-small); font-weight: 800; color: var(--muted); }
.tap { display: flex; align-items: center; gap: var(--s3); min-height: var(--target); padding: var(--s1) var(--s3) var(--s1) var(--s1); border-radius: var(--radius-pill); background: var(--field); color: var(--ink); font-weight: 700; overflow-wrap: anywhere; }
.tap .addr { min-width: 0; font-size: var(--fs-small); font-weight: var(--fw-label); }
.tap .addr > span { display: inline-block; max-width: 100%; overflow-wrap: anywhere; }
.tap:hover { background: var(--d3-field-hover); color: var(--ink); text-decoration: none; }

@media (min-width: 960px) {
  .layout { grid-template-columns: minmax(0, 1fr) var(--d3-w-aside); column-gap: var(--s5); margin-top: calc(-1 * var(--d3-overlap)); }
  .state { margin-top: calc(-1 * var(--d3-overlap)); }
  .decide { position: sticky; top: var(--s4); order: 2; }
  .content { order: 1; }
}
@media (max-width: 599px) {
  .band { padding-bottom: calc(var(--d3-overlap-phone) + var(--s4)); }
  h1 { font-size: var(--d3-fs-h1-phone); }
  .logo { width: var(--d3-size-logo-hero-phone); height: var(--d3-size-logo-hero-phone); }
  .hero { gap: var(--s3); }
  .pane { padding: var(--s4); }
}
</style>
