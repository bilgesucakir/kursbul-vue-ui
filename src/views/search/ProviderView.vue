<script setup lang="ts">
/**
 * The public page of a kurum (docs/tabs/course-search.md section 4, API doc 18 `GET /providers/{id}/public`): about, logo, contact
 * (public on purpose, labelled as such), working hours, locations and its published courses as the same rows as the search.
 * Texts the kurum wrote are shown as text. A kurum that is not public is a calm 404.
 */
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { searchApi } from '@/api/search'
import type { PublicPlace, PublicProvider } from '@/api/types'
import MessageEntry from '@/components/entry/MessageEntry.vue'
import ReportLink from '@/components/entry/ReportLink.vue'
import VenueMap from '@/components/map/VenueMap.vue'
import CourseRow from '@/components/search/CourseRow.vue'
import SocialIcon from '@/components/search/SocialIcon.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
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
/** The map: every venue that shows its exact address has a point; a venue that shows only its district never does (privacy rule). */
const venuePoints = computed<VenuePoint[]>(() =>
  (p.value?.venues ?? []).flatMap((v) => (v.exact && v.exact.latitude !== null && v.exact.longitude !== null ? [{ lat: v.exact.latitude, lng: v.exact.longitude, label: v.exact.label }] : [])),
)
const hasMap = computed(() => venuePoints.value.length > 0)
const hasContact = computed(() => !!p.value?.contact && !!(p.value.contact.phone || p.value.contact.email))
const hasProfile = computed(() => !!p.value && (ages.value !== '' || !!p.value.activitiesText || p.value.activeAthleteCount !== null || !!p.value.staffExperienceText))
</script>

<template>
  <section class="provider">
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <SkeletonRows v-if="status === 'loading'" :rows="4" />
    <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
    <EmptyState v-else-if="status === 'notfound'" :title="t.providerPage.notFoundTitle" :text="t.providerPage.notFoundText" :level="1">
      <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.providerPage.findCourses }}</RouterLink>
    </EmptyState>

    <article v-else-if="p">
      <header class="head">
        <img v-if="p.logo && !logoFailed" @error="logoFailed = true" :src="p.logo.urls.medium" :alt="t.providerPage.logoAlt(p.name)" :width="p.logo.width" :height="p.logo.height" class="logo" decoding="async" />
        <div class="who">
          <h1>{{ p.name }}</h1>
          <p class="muted kind">{{ t.provider.types[p.providerType] }}</p>
        </div>
      </header>

      <!-- Wide screens: the information and the course list in the main column on the left (same edges), contact and working hours at the top right; narrow screens: one column with them first, under the title -->
      <div class="layout has-side">
        <!-- Pattern "Decision card" (as on the course page): the actions first (Mesaj gönder + Şikayet et side by side), then the contact details; sticky on wide screens -->
        <aside class="side">
          <div class="decide surface">
            <div class="btn-row fill">
              <MessageEntry :provider-id="p.id" icon />
              <ReportLink target-type="PROVIDER" :target-id="p.id" @sent="reported" />
            </div>
            <section v-if="hasContact || website || social.length" class="contact-info" aria-labelledby="contact-title">
              <h2 id="contact-title">{{ t.providerPage.contact }}</h2>
              <dl class="facts grid">
                <div v-if="p.contact?.phone" class="fact"><dt>{{ t.providerPage.phone }}</dt><dd><a :href="phoneHref" class="tap" data-test="phone">{{ formatPhone(p.contact.phone) }}</a></dd></div>
                <div v-if="p.contact?.email" class="fact"><dt>{{ t.providerPage.email }}</dt><dd><a :href="emailHref" class="tap" data-test="email">{{ p.contact.email }}</a></dd></div>
                <div v-if="website" class="fact"><dt>{{ t.providerPage.website }}</dt><dd><a :href="website" class="tap" rel="noopener noreferrer" target="_blank" data-test="website">{{ website }}</a></dd></div>
                <div v-if="social.length" class="fact">
                  <dt>{{ t.providerPage.social }}</dt>
                  <dd class="links">
                    <a v-for="s in social" :key="s.key" :href="s.href" class="tap social" rel="noopener noreferrer" target="_blank" :data-test="`social-${s.key}`">
                      <SocialIcon :name="s.key" /><span class="visually-hidden">{{ s.label }}: </span>{{ s.handle }}
                    </a>
                  </dd>
                </div>
              </dl>
            </section>
          </div>
          <VenueMap v-if="hasMap" :points="venuePoints" :title="t.providerPage.mapTitle" />
        </aside>
        <div class="main">
          <section v-if="p.description" class="block" aria-labelledby="about-title">
            <h2 id="about-title">{{ t.providerPage.about }}</h2>
            <div class="surface">
              <p class="text">{{ p.description }}</p>
            </div>
          </section>

          <section v-if="hours.length || p.workingHoursText" class="block" aria-labelledby="hours-title">
            <h2 id="hours-title">{{ t.providerPage.hours }}</h2>
            <div class="surface">
              <ul v-if="hours.length" class="plain">
                <li v-for="h in hours" :key="h.key" class="day"><strong>{{ h.name }}</strong> <span>{{ h.open ? h.time : t.providerPage.closed }}</span></li>
              </ul>
              <p v-if="p.workingHours?.publicHolidaysClosed" class="muted">{{ t.providerPage.holidaysClosed }}</p>
              <p v-if="p.workingHoursText" class="text">{{ p.workingHoursText }}</p>
            </div>
          </section>

          <section v-if="hasProfile" class="block" aria-labelledby="profile-title">
            <h2 id="profile-title">{{ t.providerPage.profileTitle }}</h2>
            <div class="surface">
              <dl class="facts">
                <div v-if="ages" class="fact"><dt>{{ t.providerPage.ageRange }}</dt><dd>{{ ages }}</dd></div>
                <div v-if="p.activitiesText" class="fact"><dt>{{ t.providerPage.activities }}</dt><dd class="text">{{ p.activitiesText }}</dd></div>
                <div v-if="p.activeAthleteCount !== null" class="fact"><dt>{{ t.providerPage.athletes }}</dt><dd>{{ p.activeAthleteCount }}</dd></div>
                <div v-if="p.staffExperienceText" class="fact"><dt>{{ t.providerPage.staff }}</dt><dd class="text">{{ p.staffExperienceText }}</dd></div>
              </dl>
            </div>
          </section>

          <section v-if="p.worksWithDisabilities" class="block" aria-labelledby="dis-title">
            <h2 id="dis-title">{{ t.providerPage.disability }}</h2>
            <div class="surface">
              <p>{{ t.providerPage.disabilityYes }}</p>
              <p v-if="p.disabilityApproach" class="text">{{ t.provider.info.approaches[p.disabilityApproach] }}</p>
              <p v-if="disabilityTypes" class="text">{{ disabilityTypes }}</p>
              <p v-if="p.disabilityNotes" class="text"><strong>{{ t.providerPage.disabilityNotes }}:</strong> {{ p.disabilityNotes }}</p>
            </div>
          </section>

          <section v-if="p.venues.length || p.serviceAreas.length" class="block" aria-labelledby="loc-title">
            <h2 id="loc-title">{{ t.providerPage.locations }}</h2>
            <div class="surface">
              <ul v-if="p.venues.length" class="plain">
                <li v-for="(v, i) in p.venues" :key="i" class="venue">
                  <strong v-if="v.exact?.label" class="text">{{ v.exact.label }}</strong>
                  <span v-if="v.exact?.addressLine" class="text">{{ v.exact.addressLine }}</span>
                  <span class="text">{{ placeText(v.place) }}</span>
                  <span v-if="v.primary" class="muted">{{ t.providerPage.primary }}</span>
                </li>
              </ul>
              <template v-if="p.serviceAreas.length">
                <h3>{{ t.providerPage.serviceAreas }}</h3>
                <ul class="plain"><li v-for="(a, i) in p.serviceAreas" :key="i" class="text">{{ placeText(a) }}</li></ul>
              </template>
            </div>
          </section>

          <section class="courses" aria-labelledby="courses-title">
            <h2 id="courses-title">{{ t.providerPage.courses }}</h2>
            <p v-if="p.courses.length === 0" data-test="no-courses">{{ t.providerPage.noCourses }}</p>
            <ul v-else class="list">
              <CourseRow v-for="c in p.courses" :key="c.id" :card="c" :level="3" @failed="show('error', $event)" @changed="clear" />
            </ul>
            <p v-if="p.publishedCourseCount > p.courses.length" class="muted">{{ t.providerPage.firstOnly(p.courses.length) }}</p>
          </section>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.provider { padding-bottom: var(--gap-section); }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3) var(--s4); margin-bottom: var(--gap-section); }
.who { flex: 1 1 var(--w-col); min-width: 0; }
.who h1 { margin: 0; min-width: 0; }
.logo { display: block; width: var(--w-thumb); height: auto; border-radius: var(--radius); background: var(--sunk); }
.kind { margin: 0; }
.block { margin-bottom: var(--gap-section); }
.block h2 { margin-bottom: var(--gap-head); }
.block h3 { margin-top: var(--s4); }
.contact-info { margin-top: var(--s5); } /* not ".contact": that also hit the Mesaj gönder button root and pushed it down */
.contact-info h2 { font-size: var(--fs-small); font-weight: var(--fw-label); color: var(--muted); margin-bottom: var(--s1); }
.text { white-space: pre-line; overflow-wrap: anywhere; }
.links { display: flex; flex-wrap: wrap; gap: 0 var(--s5); margin: 0; font-size: inherit; justify-content: flex-start; } /* not the global .links (sign-in card links) */
.social { gap: var(--s2); }
.tap { display: inline-flex; align-items: center; min-height: var(--target); }
.plain { list-style: none; margin: 0 0 var(--s2); padding: 0; }
.day { display: flex; gap: var(--s4); padding: var(--s1) 0; }
.day strong { min-width: var(--w-day); }
.venue { display: grid; gap: 0; padding: var(--s2) 0; }
/* One column on phones (the card first); from 960px the page on the left, the card and the map sticky on the right */
.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap-section); }
.side { display: grid; gap: var(--gap-block); align-content: start; }
@media (min-width: 960px) {
  .layout.has-side { grid-template-columns: minmax(0, 1fr) var(--w-aside); grid-template-areas: 'main side'; column-gap: var(--s6); align-items: start; }
  .layout.has-side .main { grid-area: main; }
  .layout.has-side .side { grid-area: side; position: sticky; top: var(--s4); }
}
.courses { margin-bottom: var(--gap-block); }
.courses h2 { margin-bottom: var(--gap-head); }
.list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--s3); }
</style>
