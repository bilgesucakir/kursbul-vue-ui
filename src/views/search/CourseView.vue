<script setup lang="ts">
/**
 * The public course page (docs/tabs/course-search.md section 4, API doc 18 `GET /courses/{id}/public`): open to everyone.
 * Everything the kurum wrote is shown as text (line breaks kept with CSS), never as markup. Layout: pattern "Decision card" (DESIGN.md 5): price + heart, days, place, who, Başvur, Mesaj gönder + Şikayet et, the kurum's contact; sticky on the right, a bottom bar on phones. Main action: Başvur (users and signed-out
 * people; managers see none). A course that is not public is a calm 404 with "Kurs ara".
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
import { agesText, branchText, placeText, priceView, waitInWords } from '@/search/courseText'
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
/** The decision card says the lesson days once per time: "Salı, Perşembe 17:30–19:00". */
const lessonSummary = computed(() => {
  const groups: { time: string; days: string[] }[] = []
  for (const l of lessons.value) {
    const g = groups.find((x) => x.time === l.time)
    if (g) g.days.push(l.day)
    else groups.push({ time: l.time, days: [l.day] })
  }
  return groups.map((g) => ({ key: g.time, text: `${g.days.join(', ')} ${g.time}` }))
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
/** The place line of the decision card: the venue's name (or the first place word), the area under it. */
const placeMain = computed(() => c.value?.exactVenue?.label || placeLines.value[0] || '')
const placeSub = computed(() => placeLines.value.slice(c.value?.exactVenue?.label ? 0 : 1).join(', '))
/** Who it is for: the ages, the format and the level in one line. */
const audience = computed(() => {
  const x = c.value
  if (!x) return ''
  return [agesText(x), t.courses.formats[x.lessonFormat], x.level ? t.courses.levels[x.level] : ''].filter(Boolean).join(', ')
})
const barPrice = computed(() => {
  const v = c.value ? priceView(c.value) : null
  if (!v) return ''
  return v.free ? t.search.free : [v.now, v.unit].filter(Boolean).join(' ')
})
const applyVisible = computed(() => !!c.value && canApply.value && c.value.acceptingApplications)
const venuePoints = computed<VenuePoint[]>(() => {
  const v = c.value?.exactVenue
  if (!c.value || c.value.locationMode !== 'VENUE' || !v || v.latitude === null || v.longitude === null) return []
  return [{ lat: v.latitude, lng: v.longitude, label: v.label }]
})
const hasMap = computed(() => venuePoints.value.length > 0)
const hasTransit = computed(() => (c.value?.transitStops.length ?? 0) > 0)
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
      <header class="hero">
        <h1>{{ c.name }}</h1>
        <p class="by">
          <RouterLink :to="`/providers/${c.provider.id}`" class="provider" data-test="provider-link"><span class="visually-hidden">{{ t.course.provider }}: </span>{{ c.provider.name }}</RouterLink>
        </p>
        <ul v-if="badges.length || !c.acceptingApplications" class="tags" :aria-label="t.course.badgesLabel">
          <li v-for="b in badges" :key="b" class="pill info"><span class="dot" aria-hidden="true" /><span>{{ b }}</span></li>
          <li v-if="!c.acceptingApplications" class="closed" data-test="not-accepting"><span class="pill"><span class="dot" aria-hidden="true" /><span>{{ t.course.notAccepting }}</span></span></li>
        </ul>
      </header>

      <!-- Pattern "Decision card" (DESIGN.md 5): what a parent needs first. Wide screens: right column, sticky; phones: first, with the bottom bar below. -->
      <div class="layout">
        <aside class="decide surface" :aria-label="t.course.summaryLabel">
          <div class="price-row">
            <PriceText :price="c" large />
            <SaveButton square :course-id="c.id" :course-name="c.name" @failed="show('error', $event)" @changed="clear" />
          </div>
          <p v-if="monthly" class="muted monthly">{{ monthly }}</p>
          <ul class="key">
            <li v-if="lessonSummary.length">
              <AppIcon name="clock" />
              <span>
                <span v-for="l in lessonSummary" :key="l.key" class="line">{{ l.text }}</span>
                <small>{{ t.course.sessions(c.sessionsPerWeek, hoursText) }}</small>
              </span>
            </li>
            <li v-if="placeMain">
              <AppIcon name="map-pin" />
              <span>{{ placeMain }}<small v-if="placeSub">{{ placeSub }}</small></span>
            </li>
            <li v-if="audience">
              <AppIcon name="user" />
              <span>{{ audience }}<small v-if="c.capacity !== null">{{ t.course.capacityValue(c.capacity) }}</small></span>
            </li>
          </ul>
          <div class="acts">
            <button v-if="applyVisible && mode === 'login'" type="button" class="btn block apply-main" aria-haspopup="dialog" data-test="apply" @click="applyPrompt = true"><AppIcon name="apply" />{{ t.course.apply }}</button>
            <RouterLink v-else-if="applyVisible" :to="applyPath" class="btn block apply-main" data-test="apply"><AppIcon name="apply" />{{ t.course.apply }}</RouterLink>
            <SignInPrompt :open="applyPrompt" action="apply" :return-to="applyPath" @close="applyPrompt = false" />
            <div class="btn-row fill">
              <MessageEntry :provider-id="c.provider.id" :course-id="c.id" icon />
              <ReportLink target-type="COURSE" :target-id="c.id" @sent="reported" />
            </div>
          </div>
          <div v-if="hasContact" class="reach" aria-labelledby="contact-title" role="group">
            <h2 id="contact-title">{{ t.course.contact }}</h2>
            <a v-if="c.providerContact?.phone" :href="phoneHref" class="tap" data-test="phone" @click="count('PHONE')"><AppIcon name="phone" />{{ formatPhone(c.providerContact.phone) }}</a>
            <a v-if="c.providerContact?.email" :href="emailHref" class="tap" data-test="email" @click="count('EMAIL')">{{ c.providerContact.email }}</a>
          </div>
        </aside>

        <div class="content">
          <!-- TODO: courses have no photos or logos of their own (owner, 2026-12-10); kurums get a logo and photos later. This block only shows photos the API still sends. -->
          <section v-if="c.photos.length" aria-labelledby="photos-title">
            <h2 id="photos-title" class="visually-hidden">{{ t.course.photos }}</h2>
            <ul class="gallery">
              <li v-for="(p, i) in c.photos" :key="p.id" :class="{ first: i === 0 }">
                <img :src="photoSrc(p, i)" :alt="t.course.photoAlt(i + 1, c.name)" :width="p.width" :height="p.height" :loading="i === 0 ? undefined : 'lazy'" decoding="async" />
              </li>
            </ul>
          </section>

          <!-- the words sit on the page, not in a box -->
          <section v-if="c.description" aria-labelledby="about-title">
            <h2 id="about-title">{{ t.course.about }}</h2>
            <p class="text about">{{ c.description }}</p>
          </section>

          <!-- Program, price and equipment are one question ("what will it ask of me?"): one surface, quiet sub-headings -->
          <section aria-labelledby="plan-title">
            <h2 id="plan-title">{{ t.course.planTitle }}</h2>
            <div class="surface">
              <section aria-labelledby="schedule-title">
                <h3 id="schedule-title" class="sub">{{ t.course.schedule }}</h3>
                <p v-if="lessons.length === 0" class="muted">{{ t.course.scheduleNone }}</p>
                <template v-else>
                  <p class="muted sessions">{{ t.course.sessions(c.sessionsPerWeek, hoursText) }}</p>
                  <ul class="lessons">
                    <li v-for="l in lessons" :key="l.key"><strong>{{ l.day }}</strong> <span>{{ l.time }}</span></li>
                  </ul>
                </template>
              </section>

              <section aria-labelledby="price-title">
                <h3 id="price-title" class="sub">{{ t.course.price }}</h3>
                <p v-if="monthly" class="muted">{{ monthly }}</p>
                <p v-if="c.priceNotes" class="text"><strong>{{ t.course.priceNotes }}:</strong> {{ c.priceNotes }}</p>
                <template v-if="c.hasOtherFees && c.otherFees.length">
                  <h4 class="sub-s">{{ t.course.fees }}</h4>
                  <ul class="plain">
                    <li v-for="fee in c.otherFees" :key="fee" class="text">{{ fee }}</li>
                  </ul>
                  <p class="muted">{{ t.course.feesNote }}</p>
                </template>
              </section>

              <section aria-labelledby="equipment-title">
                <h3 id="equipment-title" class="sub">{{ t.course.equipment }}</h3>
                <p v-if="!equipment.needed">{{ t.course.equipmentNone }}</p>
                <template v-else>
                  <p>{{ t.course.equipmentNeeded }} <span v-if="equipment.how.length">{{ equipment.how.join(', ') }}.</span></p>
                  <p v-if="c.equipmentDescription" class="text"><strong>{{ t.course.equipmentWhat }}:</strong> {{ c.equipmentDescription }}</p>
                  <p v-if="c.equipmentCostNote" class="text"><strong>{{ t.course.equipmentCost }}:</strong> {{ c.equipmentCostNote }}</p>
                </template>
              </section>
            </div>
          </section>

          <section aria-labelledby="facts-title">
            <h2 id="facts-title">{{ t.course.facts }}</h2>
            <div class="surface">
              <dl class="facts grid">
                <div v-for="row in kindFacts" :key="row.label" class="fact">
                  <dt>{{ row.label }}</dt>
                  <dd class="text">{{ row.value }}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section aria-labelledby="place-title">
            <h2 id="place-title">{{ t.course.place }}</h2>
            <div class="surface">
              <!-- the venue name as a small heading, the address lines under it as one tight, quieter block -->
              <p v-if="c.exactVenue?.label" class="venue-name"><strong>{{ c.exactVenue.label }}</strong></p>
              <div v-if="c.exactVenue?.addressLine || placeLines.length" class="address">
                <p v-if="c.exactVenue?.addressLine" class="text" data-test="address">{{ c.exactVenue.addressLine }}</p>
                <p v-if="placeLines.length" class="text" data-test="area">{{ placeLines.join(', ') }}</p>
              </div>
              <p v-if="c.locationMode === 'VENUE' && !c.exactVenue" class="muted" data-test="only-district">{{ t.course.placeOnlyDistrict }}</p>

              <VenueMap v-if="hasMap" class="venue-map" :points="venuePoints" :title="t.course.mapTitle" />
              <!-- the stops sit directly under the map -->
              <div v-if="hasTransit" class="transit" data-test="transit">
                <h3 id="transit-title" class="sub">{{ t.course.transit }}</h3>
                <ul class="plain" aria-labelledby="transit-title">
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

              <template v-if="c.venuePhotos.length">
                <h3 class="sub">{{ t.course.venuePhotos }}</h3>
                <ul class="gallery small">
                  <li v-for="(p, i) in c.venuePhotos" :key="p.id">
                    <img :src="p.urls.medium" :alt="t.course.venuePhotoAlt(i + 1)" :width="p.width" :height="p.height" loading="lazy" decoding="async" />
                  </li>
                </ul>
              </template>
            </div>
          </section>

          <!-- Access and health sit together as "know before you come": two columns on wide screens -->
          <section v-if="hasAccess || hasHealth" aria-labelledby="know-title">
            <h2 id="know-title">{{ t.course.know }}</h2>
            <div class="two">
              <div v-if="hasAccess" class="surface access-box" aria-labelledby="access-title" role="group">
                <h3 id="access-title" class="sub">{{ t.course.access }}</h3>
                <p v-if="approach" class="text"><strong>{{ t.course.accessApproach }}:</strong> {{ approach }}</p>
                <p v-if="disabilityTypes" class="text"><strong>{{ t.course.accessTypes }}:</strong> {{ disabilityTypes }}</p>
                <p v-if="c.adaptationsText" class="text"><strong>{{ t.course.accessAdaptations }}:</strong> {{ c.adaptationsText }}</p>
                <template v-if="c.companionAllowed !== null">
                  <h4 class="sub-s" data-test="companion-title">{{ t.course.accessCompanionTitle }}</h4>
                  <p>{{ c.companionAllowed ? t.course.companionYes : t.course.companionNo }}</p>
                </template>
                <template v-if="venueAccess.length">
                  <h4 class="sub-s">{{ t.course.accessVenue }}</h4>
                  <ul class="plain">
                    <li v-for="a in venueAccess" :key="a.key" class="access"><span>{{ a.label }}</span> <span class="pill">{{ a.yes ? t.course.accessYes : t.course.accessNo }}</span></li>
                  </ul>
                </template>
                <p v-if="c.otherAccessibilityText" class="text"><strong>{{ t.course.accessOther }}:</strong> {{ c.otherAccessibilityText }}</p>
              </div>
              <div v-if="hasHealth" class="surface" aria-labelledby="health-title" role="group">
                <h3 id="health-title" class="sub">{{ t.course.health }}</h3>
                <div v-if="c.healthWarnings" class="alert warning" role="note" data-test="health-warnings">
                  <strong>{{ t.course.healthWarnings }}</strong>
                  <p class="text">{{ c.healthWarnings }}</p>
                </div>
                <p v-if="c.healthReportRequired">{{ t.course.healthReport }}</p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- phones: the price and Başvur stay in reach (the page's one filled button) -->
      <div v-if="applyVisible" class="bar" role="region" :aria-label="t.course.quickApply">
        <p class="bar-price">{{ barPrice }}</p>
        <button v-if="mode === 'login'" type="button" class="btn" aria-haspopup="dialog" data-test="apply-bar" @click="applyPrompt = true"><AppIcon name="apply" />{{ t.course.apply }}</button>
        <RouterLink v-else :to="applyPath" class="btn" data-test="apply-bar"><AppIcon name="apply" />{{ t.course.apply }}</RouterLink>
      </div>
    </article>
  </section>
</template>

<style scoped>
.course { padding-bottom: var(--gap-section); }
.hero { margin-bottom: var(--gap-section); }
.hero h1 { margin: 0; font-size: var(--fs-display); }
.by { margin: var(--gap-head) 0 0; font-size: var(--fs-item); }
.provider { display: inline-flex; align-items: center; min-height: var(--target); font-weight: var(--fw-strong); }
.tags { list-style: none; display: flex; flex-wrap: wrap; gap: var(--s2); margin: var(--s3) 0 0; padding: 0; }
.closed { display: contents; }
/* Pattern "Decision card": one column on phones (card first); from 960px the page on the left, the card sticky on the right */
.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--gap-section); }
.content > section { margin-bottom: var(--gap-section); }
.content > section:last-child { margin-bottom: 0; }
.content h2 { margin-bottom: var(--gap-head); }
.decide { display: block; }
.price-row { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s3); }
.monthly { margin: var(--s1) 0 0; }
.key { list-style: none; margin: var(--s4) 0 var(--s5); padding: 0; display: grid; gap: var(--s3); }
.key li { display: grid; grid-template-columns: var(--icon) minmax(0, 1fr); gap: var(--s3); align-items: start; }
.key li > :deep(.icon) { margin-top: var(--s1); color: var(--faint); }
.key .line { display: block; }
.key small { display: block; color: var(--muted); font-size: var(--fs-small); }
.acts { display: grid; gap: var(--s3); }
.reach { margin-top: var(--s5); display: grid; gap: var(--s1); font-size: var(--fs-small); color: var(--muted); }
.reach h2 { margin: 0; font-size: var(--fs-small); font-weight: var(--fw-label); color: var(--muted); }
.tap { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--target); overflow-wrap: anywhere; }
.about { max-width: var(--w-text); line-height: var(--lh-text); font-size: var(--fs-item); margin: 0; }
.sub { margin: 0 0 var(--s2); }
.surface > section + section { margin-top: var(--s5); }
.sub-s { margin: var(--s4) 0 var(--s2); font-size: var(--fs-text); }
.sessions { margin: 0 0 var(--s2); }
.text { white-space: pre-line; overflow-wrap: anywhere; }
.venue-name { margin: 0 0 var(--s1); font-size: var(--fs-item); }
.address { display: grid; gap: 0; color: var(--muted); }
.address .text { margin: 0; }
.venue-map { margin-top: var(--s4); }
.transit { margin-top: var(--s4); }
.two { display: grid; gap: var(--gap-block); grid-template-columns: minmax(0, 1fr); }
.access-box p, .two .surface p { margin: 0 0 var(--s1); }
.lessons, .plain { list-style: none; margin: 0 0 var(--s2); padding: 0; }
.lessons li { display: flex; gap: var(--s4); padding: var(--s1) 0; }
.lessons strong { min-width: var(--w-day); }
.stop { display: grid; gap: 0; padding: var(--s1) 0; }
.stop-main { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.stop-icon { flex: none; }
.stop-name { flex: 1; min-width: 0; }
.stop-dist { flex: none; white-space: nowrap; text-align: end; }
.stop-note { padding-inline-start: calc(var(--icon) + var(--s2)); font-size: var(--fs-small); }
.access { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--s4); padding: var(--s1) 0; }
.access .pill { flex: none; }
.gallery { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--s3); }
.gallery li { flex: 0 1 calc(50% - var(--s3)); min-width: 0; }
.gallery li.first { flex-basis: 100%; }
.gallery img { display: block; width: 100%; height: auto; border-radius: var(--card-radius); background: var(--inset-bg); }
.gallery.small li { flex-basis: calc(50% - var(--s3)); }
/* The bottom bar: phones only */
.bar { display: none; }
@media (min-width: 960px) {
  .layout { grid-template-columns: minmax(0, 1fr) var(--w-aside); column-gap: var(--s6); align-items: start; }
  .decide { position: sticky; top: var(--s4); order: 2; }
  .content { order: 1; }
  .two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 959px) {
  .course { padding-bottom: calc(var(--btn-h) + var(--s6) * 2); }
  .apply-main { display: none; }
  .bar {
    display: flex; position: fixed; inset: auto 0 0 0; z-index: 20; align-items: center; justify-content: space-between; gap: var(--s3);
    padding: var(--s3) var(--s4) calc(var(--s3) + env(safe-area-inset-bottom)); background: var(--raised); box-shadow: var(--shadow-bar);
  }
  .bar-price { margin: 0; font-size: var(--fs-section); font-weight: var(--fw-brand); }
}
</style>
