<script setup lang="ts">
/**
 * The public course page (docs/tabs/course-search.md section 4, API doc 18 `GET /courses/{id}/public`): open to everyone.
 * Everything the kurum wrote is shown as text (line breaks kept with CSS), never as markup. Main action: Başvur (users and signed-out
 * people; managers see none), plus the heart. A course that is not public is a calm 404 with "Kurs ara".
 */
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { searchApi } from '@/api/search'
import type { ContactTapKind, PublicCourse } from '@/api/types'
import MessageEntry from '@/components/entry/MessageEntry.vue'
import ReportLink from '@/components/entry/ReportLink.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import VenueMap from '@/components/map/VenueMap.vue'
import { transitIcon } from '@/components/map/transitIcon'
import PriceText from '@/components/search/PriceText.vue'
import SaveButton from '@/components/search/SaveButton.vue'
import SignInPrompt from '@/components/entry/SignInPrompt.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { useSaveSide } from '@/composables/useSaveSide'
import { formatDay, formatLira, formatPhone } from '@/format'
import { errorMessage, lang, t } from '@/i18n'
import { agesText, branchText, placeText, waitInWords } from '@/search/courseText'
import { ACCESSIBILITY_FEATURES } from '@/search/filters'
import type { VenuePoint } from '@/components/map/VenueMap.vue'

const route = useRoute()
const mode = useSaveSide()
const { notice, show, clear, focusTitle } = useNotice()

/** After a saved report: the message is at the top of the page, so take the person there. */
function reported(): void {
  show('success', t.report.sent)
  void focusTitle()
}

const course = ref<PublicCourse | null>(null)
const status = ref<'loading' | 'ready' | 'notfound' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

const courseId = computed(() => String(route.params.id ?? ''))
usePageTitle(() => course.value?.name ?? null)

async function load(): Promise<void> {
  const mine = ++token
  status.value = 'loading'
  course.value = null
  try {
    const res = await searchApi.course(courseId.value)
    if (mine !== token) return
    course.value = res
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
watch(courseId, () => void load(), { immediate: true })

/** One tap is counted anonymously by the API (no cookie, no storage); the page never waits for it and ignores a failure. */
function count(kind: ContactTapKind): void {
  void searchApi.contactTap(courseId.value, kind).catch(() => undefined)
}

const applyPath = computed(() => `/courses/${courseId.value}/apply`)
/** Signed out, Başvur opens the sign-in prompt instead (Giriş yap goes on to the form afterwards). */
const applyPrompt = ref(false)
const canApply = computed(() => mode.value === 'login' || mode.value === 'save' || mode.value === 'verify')

const c = computed(() => course.value)

const kindFacts = computed(() => {
  const x = c.value
  if (!x) return []
  const rows: { label: string; value: string }[] = []
  const add = (label: string, value: string | null | undefined): void => {
    if (value) rows.push({ label, value })
  }
  add(t.course.type, t.courses.types[x.type])
  add(t.course.branch, branchText(x))
  add(t.course.subBranches, x.subBranches.map((b) => (lang.value === 'en' ? b.nameEn : b.nameTr)).join(', '))
  add(t.course.format, t.courses.formats[x.lessonFormat])
  add(t.course.level, x.level ? t.courses.levels[x.level] : '')
  add(t.course.gender, x.gender && x.gender !== 'ALL' ? t.courses.genders[x.gender] : '')
  add(x.type === 'EDUCATION' ? t.course.grades : t.course.ages, agesText(x))
  const instructors = [x.instructorCount !== null ? t.course.instructorCount(x.instructorCount) : '', x.instructorNames ?? ''].filter(Boolean).join(': ')
  add(t.course.instructors, instructors)
  add(t.course.capacity, x.capacity !== null ? t.course.capacityValue(x.capacity) : '')
  add(t.course.period, t.courses.periodShort[x.periodType])
  if (x.startDate && x.endDate) add(t.course.dates, t.course.datesRange(formatDay(x.startDate), formatDay(x.endDate)))
  else if (x.startDate) add(t.course.dates, formatDay(x.startDate))
  return rows
})

const badges = computed(() => {
  const x = c.value
  if (!x) return []
  return [
    x.badges.freeTrial ? t.course.freeTrial : '',
    x.badges.tryoutRequired ? t.course.tryout : '',
    x.badges.para ? t.course.para : '',
  ].filter(Boolean)
})

/** The lessons by day, in the order of the week. */
const lessons = computed(() => {
  const x = c.value
  if (!x) return []
  return [...x.schedule]
    .filter((s) => s.dayOfWeek >= 1 && s.dayOfWeek <= 7)
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
    .map((s) => ({ key: `${s.dayOfWeek}-${s.startTime}`, day: t.courses.days[s.dayOfWeek - 1] ?? '', time: `${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}` }))
})
const hoursText = computed(() => new Intl.NumberFormat(lang.value === 'en' ? 'en-GB' : 'tr-TR', { maximumFractionDigits: 2 }).format(c.value?.hoursPerWeek ?? 0))

const monthly = computed(() => {
  const x = c.value
  if (!x || x.free || x.monthlyPrice === null || x.billingPeriod === 'MONTHLY') return ''
  return t.course.monthlyEquivalent(formatLira(x.monthlyPrice))
})

const equipment = computed(() => {
  const x = c.value
  if (!x) return { needed: false, how: [] as string[] }
  const how = [x.equipmentProvided ? t.course.equipmentProvided : '', x.equipmentBuy ? t.course.equipmentBuy : '', x.equipmentRent ? t.course.equipmentRent : ''].filter(Boolean)
  return { needed: x.equipmentNeeded, how }
})

const placeLines = computed(() => {
  const x = c.value
  if (!x) return []
  const area = [x.neighborhoodName, x.districtName, x.cityName].filter((v): v is string => !!v).join(', ')
  return [...placeText({ locationMode: x.locationMode, districtName: null }), ...(area ? [area] : [])]
})

const disabilityTypes = computed(() => {
  const x = c.value
  if (!x) return ''
  const labels = x.disabilityTypes.filter((d) => d !== 'OTHER').map((d) => t.provider.info.disabilityTypeLabels[d] ?? d)
  if (x.disabilityTypes.includes('OTHER')) labels.push(x.disabilityOtherText || (t.provider.info.disabilityTypeLabels.OTHER ?? ''))
  return labels.join(', ')
})
const venueAccess = computed(() => {
  const answers = c.value?.venueAccessibility
  if (!answers) return []
  return ACCESSIBILITY_FEATURES.filter((f) => typeof answers[f] === 'boolean').map((f) => ({ key: f, label: t.provider.locations.features[f] ?? f, yes: answers[f] === true }))
})
const approach = computed(() => {
  const a = c.value?.badges.disabilityApproach
  return a && a !== 'STANDARD' ? (t.courses.approaches[a] ?? '') : ''
})
const hasAccess = computed(() => {
  const x = c.value
  return !!x && (approach.value !== '' || disabilityTypes.value !== '' || !!x.adaptationsText || x.companionAllowed !== null || venueAccess.value.length > 0 || !!x.otherAccessibilityText)
})
const hasHealth = computed(() => !!c.value && (!!c.value.healthWarnings || c.value.healthReportRequired))

const phoneHref = computed(() => `tel:${(c.value?.providerContact?.phone ?? '').replace(/[^\d+]/g, '')}`)
const hasContact = computed(() => !!c.value?.providerContact && !!(c.value.providerContact.phone || c.value.providerContact.email))
/** The map of the venue: only a venue course that shows its exact address has a point (privacy rule: district-only courses get no map). */
const venuePoints = computed<VenuePoint[]>(() => {
  const v = c.value?.exactVenue
  if (!c.value || c.value.locationMode !== 'VENUE' || !v || v.latitude === null || v.longitude === null) return []
  return [{ lat: v.latitude, lng: v.longitude, label: v.label }]
})
const hasMap = computed(() => venuePoints.value.length > 0)
const hasTransit = computed(() => (c.value?.transitStops.length ?? 0) > 0)
const hasSide = computed(() => hasContact.value || hasMap.value || hasTransit.value)
const emailHref = computed(() => `mailto:${encodeURI(c.value?.providerContact?.email ?? '')}`)

function photoSrc(p: PublicCourse['photos'][number], i: number): string {
  return i === 0 ? p.urls.large : p.urls.medium
}
</script>

<template>
  <section class="course">
    <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

    <SkeletonRows v-if="status === 'loading'" :rows="5" />
    <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
    <EmptyState v-else-if="status === 'notfound'" :title="t.course.notFoundTitle" :text="t.course.notFoundText" :level="1">
      <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.course.findCourses }}</RouterLink>
    </EmptyState>

    <article v-else-if="c">
      <header class="head">
        <!-- the name on the left, the actions at the right end of the same row; on a narrow screen they wrap under the name -->
        <div class="title-row">
          <div class="name">
            <h1>{{ c.name }}</h1>
            <SaveButton compact :course-id="c.id" :course-name="c.name" @failed="show('error', $event)" @changed="clear" />
          </div>
          <div class="actions">
            <button v-if="canApply && c.acceptingApplications && mode === 'login'" type="button" class="btn" aria-haspopup="dialog" data-test="apply" @click="applyPrompt = true"><AppIcon name="apply" />{{ t.course.apply }}</button>
            <RouterLink v-else-if="canApply && c.acceptingApplications" :to="applyPath" class="btn" data-test="apply"><AppIcon name="apply" />{{ t.course.apply }}</RouterLink>
            <SignInPrompt :open="applyPrompt" action="apply" :return-to="applyPath" @close="applyPrompt = false" />
            <MessageEntry :provider-id="c.provider.id" :course-id="c.id" icon />
            <ReportLink target-type="COURSE" :target-id="c.id" @sent="reported" />
          </div>
        </div>
        <p class="by">
          <RouterLink :to="`/providers/${c.provider.id}`" class="provider" data-test="provider-link"><span class="visually-hidden">{{ t.course.provider }}: </span>{{ c.provider.name }}</RouterLink>
        </p>
        <p v-if="!c.acceptingApplications" class="closed" data-test="not-accepting"><span class="pill"><span class="dot" aria-hidden="true" /><span>{{ t.course.notAccepting }}</span></span></p>
      </header>

      <!-- Wide screens: the information on the left, the contact card (and for a kurum the hours) at the top right; narrow screens: one column with the contact first, under the title -->
      <div class="layout" :class="{ 'has-side': hasSide }">
        <aside v-if="hasSide" class="side">
          <section v-if="hasContact" class="block" aria-labelledby="contact-title">
            <h2 id="contact-title">{{ t.course.contact }}</h2>
            <div class="box">
              <dl class="facts">
                <div v-if="c.providerContact?.phone" class="fact">
                  <dt>{{ t.course.phone }}</dt>
                  <dd><a :href="phoneHref" class="tap" data-test="phone" @click="count('PHONE')">{{ formatPhone(c.providerContact.phone) }}</a></dd>
                </div>
                <div v-if="c.providerContact?.email" class="fact">
                  <dt>{{ t.course.email }}</dt>
                  <dd><a :href="emailHref" class="tap" data-test="email" @click="count('EMAIL')">{{ c.providerContact.email }}</a></dd>
                </div>
              </dl>
            </div>
          </section>
          <VenueMap v-if="hasMap" :points="venuePoints" :title="t.course.mapTitle" />
          <!-- the stops sit directly under the map, in the same column (on a narrow screen straight after it) -->
          <section v-if="hasTransit" class="block transit" aria-labelledby="transit-title" data-test="transit">
            <h2 id="transit-title">{{ t.course.transit }}</h2>
            <div class="box">
              <ul class="plain">
                <li v-for="s in c.transitStops" :key="`${s.mode}-${s.stopName}`" class="stop" data-test="stop">
                  <span class="stop-main">
                    <AppIcon :name="transitIcon(s.mode)" :label="t.course.transitMode[s.mode]" class="stop-icon" />
                    <span class="text stop-name">{{ s.stopName }}</span>
                    <span v-if="s.distanceM !== null" class="muted stop-dist">{{ t.course.transitDistance(s.distanceM) }}</span>
                  </span>
                  <span v-if="s.lineRefs.length" class="muted stop-note">{{ t.course.transitLines(s.lineRefs.join(', ')) }}</span>
                  <span v-if="t.course.transitWheelchair[s.wheelchair]" class="muted stop-note">{{ t.course.transitWheelchair[s.wheelchair] }}</span>
                </li>
              </ul>
            </div>
          </section>
        </aside>
        <div class="main">
          <!-- TODO: courses have no photos or logos of their own (owner, 2026-12-10); kurums get a logo and photos later. This block only shows photos the API still sends. -->
          <section v-if="c.photos.length" class="gallery-block" aria-labelledby="photos-title">
            <h2 id="photos-title" class="visually-hidden">{{ t.course.photos }}</h2>
            <ul class="gallery">
              <li v-for="(p, i) in c.photos" :key="p.id" :class="{ first: i === 0 }">
                <img :src="photoSrc(p, i)" :alt="t.course.photoAlt(i + 1, c.name)" :width="p.width" :height="p.height" :loading="i === 0 ? undefined : 'lazy'" decoding="async" />
              </li>
            </ul>
          </section>

          <section v-if="c.description" class="block" aria-labelledby="about-title">
            <h2 id="about-title">{{ t.course.about }}</h2>
            <div class="box">
              <p class="text">{{ c.description }}</p>
            </div>
          </section>

          <section class="block" aria-labelledby="facts-title">
            <h2 id="facts-title">{{ t.course.facts }}</h2>
            <div class="box">
              <dl class="facts">
                <div v-for="row in kindFacts" :key="row.label" class="fact">
                  <dt>{{ row.label }}</dt>
                  <dd class="text">{{ row.value }}</dd>
                </div>
              </dl>
              <ul v-if="badges.length" class="words" :aria-label="t.course.badgesLabel">
                <li v-for="b in badges" :key="b" class="pill info"><span class="dot" aria-hidden="true" /><span>{{ b }}</span></li>
              </ul>
            </div>
          </section>

          <section class="block" aria-labelledby="schedule-title">
            <h2 id="schedule-title">{{ t.course.schedule }}</h2>
            <div class="box">
              <p v-if="lessons.length === 0" class="muted">{{ t.course.scheduleNone }}</p>
              <template v-else>
                <p class="muted sessions">{{ t.course.sessions(c.sessionsPerWeek, hoursText) }}</p>
                <ul class="lessons">
                  <li v-for="l in lessons" :key="l.key"><strong>{{ l.day }}</strong> <span>{{ l.time }}</span></li>
                </ul>
              </template>
            </div>
          </section>

          <section class="block" aria-labelledby="price-title">
            <h2 id="price-title">{{ t.course.price }}</h2>
            <div class="box">
              <PriceText :price="c" class="bigprice" />
              <p v-if="monthly" class="muted">{{ monthly }}</p>
              <p v-if="c.priceNotes" class="text"><strong>{{ t.course.priceNotes }}:</strong> {{ c.priceNotes }}</p>

              <template v-if="c.hasOtherFees && c.otherFees.length">
                <h3>{{ t.course.fees }}</h3>
                <ul class="plain">
                  <li v-for="fee in c.otherFees" :key="fee" class="text">{{ fee }}</li>
                </ul>
                <p class="muted">{{ t.course.feesNote }}</p>
              </template>
            </div>
          </section>

          <section class="block" aria-labelledby="equipment-title">
            <h2 id="equipment-title">{{ t.course.equipment }}</h2>
            <div class="box">
              <p v-if="!equipment.needed">{{ t.course.equipmentNone }}</p>
              <template v-else>
                <p>{{ t.course.equipmentNeeded }} <span v-if="equipment.how.length">{{ equipment.how.join(', ') }}.</span></p>
                <p v-if="c.equipmentDescription" class="text"><strong>{{ t.course.equipmentWhat }}:</strong> {{ c.equipmentDescription }}</p>
                <p v-if="c.equipmentCostNote" class="text"><strong>{{ t.course.equipmentCost }}:</strong> {{ c.equipmentCostNote }}</p>
              </template>
            </div>
          </section>

          <section class="block" aria-labelledby="place-title">
            <h2 id="place-title">{{ t.course.place }}</h2>
            <div class="box">
              <!-- the venue name as a small heading, the address lines under it as one tight, quieter block -->
              <p v-if="c.exactVenue?.label" class="venue-name"><strong>{{ c.exactVenue.label }}</strong></p>
              <div v-if="c.exactVenue?.addressLine || placeLines.length" class="address">
                <p v-if="c.exactVenue?.addressLine" class="text" data-test="address">{{ c.exactVenue.addressLine }}</p>
                <p v-if="placeLines.length" class="text" data-test="area">{{ placeLines.join(', ') }}</p>
              </div>
              <p v-if="c.locationMode === 'VENUE' && !c.exactVenue" class="muted" data-test="only-district">{{ t.course.placeOnlyDistrict }}</p>


              <template v-if="c.venuePhotos.length">
                <h3>{{ t.course.venuePhotos }}</h3>
                <ul class="gallery small">
                  <li v-for="(p, i) in c.venuePhotos" :key="p.id">
                    <img :src="p.urls.medium" :alt="t.course.venuePhotoAlt(i + 1)" :width="p.width" :height="p.height" loading="lazy" decoding="async" />
                  </li>
                </ul>
              </template>
            </div>
          </section>

          <section v-if="hasAccess" class="block" aria-labelledby="access-title">
            <h2 id="access-title">{{ t.course.access }}</h2>
            <div class="box access-box">
              <p v-if="approach" class="text"><strong>{{ t.course.accessApproach }}:</strong> {{ approach }}</p>
              <p v-if="disabilityTypes" class="text"><strong>{{ t.course.accessTypes }}:</strong> {{ disabilityTypes }}</p>
              <p v-if="c.adaptationsText" class="text"><strong>{{ t.course.accessAdaptations }}:</strong> {{ c.adaptationsText }}</p>
              <template v-if="c.companionAllowed !== null">
                <h3 data-test="companion-title">{{ t.course.accessCompanionTitle }}</h3>
                <p>{{ c.companionAllowed ? t.course.companionYes : t.course.companionNo }}</p>
              </template>
              <template v-if="venueAccess.length">
                <h3>{{ t.course.accessVenue }}</h3>
                <ul class="plain">
                  <li v-for="a in venueAccess" :key="a.key" class="access"><span>{{ a.label }}</span> <strong>{{ a.yes ? t.course.accessYes : t.course.accessNo }}</strong></li>
                </ul>
              </template>
              <p v-if="c.otherAccessibilityText" class="text"><strong>{{ t.course.accessOther }}:</strong> {{ c.otherAccessibilityText }}</p>
            </div>
          </section>

          <section v-if="hasHealth" class="block" aria-labelledby="health-title">
            <h2 id="health-title">{{ t.course.health }}</h2>
            <div class="box">
              <div v-if="c.healthWarnings" class="alert warning" role="note" data-test="health-warnings">
                <strong>{{ t.course.healthWarnings }}</strong>
                <p class="text">{{ c.healthWarnings }}</p>
              </div>
              <p v-if="c.healthReportRequired">{{ t.course.healthReport }}</p>
            </div>
          </section>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.course { padding-bottom: var(--s6); }
.head { margin-bottom: var(--s5); }
.title-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2) var(--s4); }
.name { flex: 1 1 18rem; min-width: 0; display: flex; align-items: center; gap: var(--s1); } /* the heart sits right after the name */
.name h1 { margin: 0; min-width: 0; }
.by { margin: var(--s1) 0 0; }
.provider { display: inline-flex; align-items: center; min-height: var(--target); font-weight: 700; }
.actions { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3); } /* Başvur, Mesaj gönder and the flag: one row, one height */
.sessions { margin: 0 0 var(--s2); }
.closed { margin: var(--s3) 0 0; }
.gallery-block { margin-bottom: var(--s4); }
/* Two columns from 900px: the information on the left, the contact card at the top right (it stays in view while scrolling). One column below, contact first. */
.layout { display: grid; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 900px) {
  .layout.has-side { grid-template-columns: minmax(0, 1fr) 20rem; grid-template-areas: 'main side'; column-gap: var(--s5); align-items: start; }
  .layout.has-side .main { grid-area: main; }
  .layout.has-side .side { grid-area: side; position: sticky; top: var(--s4); }
  .side .fact { grid-template-columns: 1fr; gap: 0; }
}
.block { margin-bottom: var(--s4); }
.box { padding: var(--s5); background: var(--surface); border-radius: var(--radius-card); }
.block h2 { margin-bottom: var(--s3); }
.block h3 { margin-top: var(--s4); }
.text { white-space: pre-line; overflow-wrap: anywhere; }
.venue-name { margin: 0 0 var(--s1); font-size: var(--fs-item); }
.address { display: grid; gap: 0; color: var(--muted); }
.address .text { margin: 0; }
/* Erişilebilirlik: a clear gap above each small heading, tight lines under it */
.access-box h3 { margin: var(--s5) 0 var(--s2); font-size: var(--fs-item); }
.access-box > :first-child { margin-top: 0; }
.access-box p { margin: 0 0 var(--s1); }
.access-box .plain li { margin: 0 0 var(--s1); }
.facts { margin: 0; }
.fact { display: grid; grid-template-columns: 10rem minmax(0, 1fr); gap: var(--s3); padding: var(--s1) 0; }
.fact dt { color: var(--muted); }
.fact dd { margin: 0; }
.words { list-style: none; display: flex; flex-wrap: wrap; gap: var(--s2); margin: var(--s3) 0 0; padding: 0; }
.lessons, .plain { list-style: none; margin: 0 0 var(--s2); padding: 0; }
.lessons li { display: flex; gap: var(--s4); padding: var(--s1) 0; }
.lessons strong { min-width: 7rem; }
.bigprice { margin-bottom: var(--s2); text-align: start; }
.bigprice :deep(.line) { justify-content: flex-start; }
.transit { margin-top: var(--s4); }
.stop { display: grid; gap: 0; padding: var(--s1) 0; }
.stop-main { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.stop-icon { flex: none; }
.stop-name { flex: 1; min-width: 0; }
.stop-dist { flex: none; white-space: nowrap; text-align: end; }
.stop-note { padding-inline-start: calc(var(--icon) + var(--s2)); font-size: var(--fs-small); }
.access { display: flex; gap: var(--s4); padding: 0; }
.tap { display: inline-flex; align-items: center; min-height: var(--target); }
.gallery { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--s3); }
.gallery li { flex: 0 1 calc(50% - var(--s3)); min-width: 0; }
.gallery li.first { flex-basis: 100%; }
.gallery img { display: block; width: 100%; height: auto; border-radius: var(--radius-card); background: var(--sunk); }
.gallery.small li { flex-basis: calc(50% - var(--s3)); }
@media (max-width: 599px) { .fact { grid-template-columns: 1fr; gap: 0; } .box { padding: var(--s4); } }
</style>
