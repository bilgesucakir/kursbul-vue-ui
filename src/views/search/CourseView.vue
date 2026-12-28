<script setup lang="ts">
/**
 * The public course page (docs/tabs/course-search.md section 4, API doc 18 `GET /courses/{id}/public`): open to everyone.
 * Everything the kurum wrote is shown as text (line breaks kept with CSS), never as markup. Design 3.0 (docs/STATUS.md): navy band head, white cards over it, a price card on the right (sticky), a bottom bar on phones. Pattern "Decision card" (DESIGN.md 5): price, days, place, who, Başvur, Mesaj gönder + Şikayet et, the kurum's contact; sticky on the right, a bottom bar on phones. Main action: Başvur (users and signed-out
 * people; managers see none). A course that is not public is a calm 404 with "Kurs ara".
 */
import CourtLines from '@/components/ui/CourtLines.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '@/api/client'
import { searchApi } from '@/api/search'
import type { ContactTapKind, PublicCourse } from '@/api/types'
import MessageEntry from '@/components/entry/MessageEntry.vue'
import CopyLinkButton from '@/components/entry/CopyLinkButton.vue'
import ReportLink from '@/components/entry/ReportLink.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { directionsUrl } from '@/components/map/directions'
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
import type { IconName } from '@/components/ui/AppIcon.vue'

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
/** The address in two pieces, so a long one breaks before the @ and never inside a name (owner, 2026-12-18) */
const emailParts = computed(() => { const e = c.value?.providerContact?.email ?? ''; const at = e.lastIndexOf('@'); return at > 0 ? [e.slice(0, at), e.slice(at + 1)] : [e] })
const emailHref = computed(() => `mailto:${encodeURI(c.value?.providerContact?.email ?? '')}`)

function photoSrc(p: PublicCourse['photos'][number], i: number): string {
  return i === 0 ? p.urls.large : p.urls.medium
}

/** Design 3.0: the course type gives the page its colour (the pill, the initials square, the heading bars, the key facts' circles). */
const typeClass = computed(() => (c.value ? `type-${c.value.type.toLowerCase()}` : ''))
const ICONS: Record<string, IconName> = { SPORTS: 'type-sports', ART: 'type-art', MUSIC: 'type-music', CRAFTS_HOBBIES: 'type-crafts', EDUCATION: 'type-education' }
const typeIcon = computed<IconName>(() => (c.value ? (ICONS[c.value.type] ?? 'tag') : 'tag'))
/** The branch tag on the band: blue on every page (owner, 2026-12-18). */
const branch = computed(() => (c.value ? branchText(c.value) : ''))
/** The kurum's square: initials (TODO: the kurum logo when the course page's API sends it). */
const initials = computed(() =>
  (c.value?.provider.name ?? '')
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join('')
    .toLocaleUpperCase('tr-TR'),
)
/** When it starts (or the whole date range), for the price card's key facts. */
const startText = computed(() => {
  const x = c.value
  if (!x?.startDate) return ''
  return x.endDate ? t.course.datesRange(formatDay(x.startDate), formatDay(x.endDate)) : formatDay(x.startDate)
})

// Phones: the bottom Başvur bar shows only once the price card's own Başvur has scrolled away, so price and Başvur are never on screen twice (owner, 2026-12-19)
const actsEl = ref<HTMLElement | null>(null)
const actsInView = ref(true)
let seen: IntersectionObserver | null = null
watch(actsEl, (el) => {
  seen?.disconnect()
  seen = null
  if (!el || typeof IntersectionObserver === 'undefined') return
  seen = new IntersectionObserver(([e]) => (actsInView.value = !!e?.isIntersecting || (e?.boundingClientRect.top ?? 0) > 0))
  seen.observe(el)
})
onBeforeUnmount(() => seen?.disconnect())
</script>

<template>
  <div class="d3-theme d3-page">
    <div class="band d3-band">
      <!-- faint court lines, drawn: decoration only -->
      <CourtLines class="court" />
      <div class="wrap">
        <RouterLink to="/courses" class="back" data-test="back"><AppIcon name="chevron-left" />{{ t.course.findCourses }}</RouterLink>

        <header v-if="c" :class="['hero', typeClass]">
          <div class="chips">
            <span class="typepill"><span class="dot" aria-hidden="true"><AppIcon :name="typeIcon" /></span>{{ t.courses.types[c.type] }}</span>
            <span v-if="branch" class="tag" data-test="branch">{{ branch }}</span>
          </div>
          <!-- the heart sits right after the name, on its line, on every width (owner, 2026-12-18) -->
          <div class="title-row">
            <h1>{{ c.name }}</h1>
            <div class="heart-slot"><SaveButton square :course-id="c.id" :course-name="c.name" @failed="show('error', $event)" @changed="clear" /></div>
          </div>
          <p class="by">
            <span class="logo" aria-hidden="true">{{ initials }}</span>
            <RouterLink :to="`/providers/${c.provider.id}`" class="provider" data-test="provider-link"><span class="visually-hidden">{{ t.course.provider }}: </span>{{ c.provider.name }}</RouterLink>
          </p>
          <ul v-if="badges.length || !c.acceptingApplications" class="tags" :aria-label="t.course.badgesLabel">
            <li v-for="b in badges" :key="b" class="glass"><AppIcon name="check" />{{ b }}</li>
            <li v-if="!c.acceptingApplications" class="glass closed" data-test="not-accepting">{{ t.course.notAccepting }}</li>
          </ul>
        </header>
      </div>
    </div>

    <div class="wrap">
      <PageMessage :kind="notice?.kind ?? 'info'" :message="notice?.text ?? null" />

      <div v-if="status !== 'ready'" class="state pane">
        <SkeletonRows v-if="status === 'loading'" :rows="5" />
        <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
        <EmptyState v-else-if="status === 'notfound'" :title="t.course.notFoundTitle" :text="t.course.notFoundText" :level="1">
          <RouterLink to="/courses" class="btn" data-test="find-courses">{{ t.course.findCourses }}</RouterLink>
        </EmptyState>
      </div>

      <article v-else-if="c" :class="typeClass">
        <div class="layout">
          <!-- The price card (Decision card pattern, DESIGN.md 5): what a parent needs first. Wide screens: right column, sticky; phones: first. -->
          <aside class="decide pane" :aria-label="t.course.summaryLabel">
            <div class="price-row">
              <PriceText :price="c" large />
            </div>
            <p v-if="monthly" class="muted monthly">{{ monthly }}</p>
            <div ref="actsEl" class="acts">
              <button v-if="applyVisible && mode === 'login'" type="button" class="btn block apply-main" aria-haspopup="dialog" data-test="apply" @click="applyPrompt = true"><AppIcon name="apply" />{{ t.course.apply }}</button>
              <RouterLink v-else-if="applyVisible" :to="applyPath" class="btn block apply-main" data-test="apply"><AppIcon name="apply" />{{ t.course.apply }}</RouterLink>
              <SignInPrompt :open="applyPrompt" action="apply" :return-to="applyPath" @close="applyPrompt = false" />
              <div class="btn-row fill">
                <MessageEntry :provider-id="c.provider.id" :course-id="c.id" icon />
                <ReportLink target-type="COURSE" :target-id="c.id" @sent="reported" />
              </div>
              <CopyLinkButton class="copy-link" @failed="show('error', $event)" />
            </div>
            <div v-if="hasContact" class="reach" aria-labelledby="contact-title" role="group">
              <h2 id="contact-title">{{ t.course.contact }}</h2>
              <a v-if="c.providerContact?.phone" :href="phoneHref" class="tap" data-test="phone" @click="count('PHONE')"><span class="dot" aria-hidden="true"><AppIcon name="phone" /></span>{{ formatPhone(c.providerContact.phone) }}</a>
              <a v-if="c.providerContact?.email" :href="emailHref" class="tap" data-test="email" @click="count('EMAIL')"><span class="dot" aria-hidden="true"><AppIcon name="send" /></span><span class="addr"><span>{{ emailParts[0] }}</span><span v-if="emailParts[1]">@{{ emailParts[1] }}</span></span></a>
            </div>
            <ul class="key">
              <li v-if="lessonSummary.length" class="k-time">
                <span class="dot" aria-hidden="true"><AppIcon name="clock" /></span>
                <span>
                  <strong v-for="l in lessonSummary" :key="l.key" class="line">{{ l.text }}</strong>
                  <small>{{ t.course.sessions(c.sessionsPerWeek, hoursText) }}</small>
                </span>
              </li>
              <li v-if="placeMain" class="k-place">
                <span class="dot" aria-hidden="true"><AppIcon name="map-pin" /></span>
                <span><strong class="line">{{ placeMain }}</strong><small v-if="placeSub">{{ placeSub }}</small></span>
              </li>
              <li v-if="audience" class="k-who">
                <span class="dot" aria-hidden="true"><AppIcon name="user" /></span>
                <span><strong class="line">{{ audience }}</strong><small v-if="c.capacity !== null">{{ t.course.capacityValue(c.capacity) }}</small></span>
              </li>
              <li v-if="startText" class="k-start" data-test="start">
                <span class="dot" aria-hidden="true"><AppIcon name="calendar" /></span>
                <span><strong class="line">{{ startText }}</strong></span>
              </li>
            </ul>
          </aside>

          <div class="content">
            <!-- TODO: courses have no photos or logos of their own (owner, 2026-12-10); kurums get a logo and photos later. This block only shows photos the API still sends. -->
            <section v-if="c.photos.length" class="pane photos" aria-labelledby="photos-title">
              <h2 id="photos-title" class="visually-hidden">{{ t.course.photos }}</h2>
              <ul class="gallery">
                <li v-for="(p, i) in c.photos" :key="p.id" :class="{ first: i === 0 }">
                  <img :src="photoSrc(p, i)" :alt="t.course.photoAlt(i + 1, c.name)" :width="p.width" :height="p.height" :loading="i === 0 ? undefined : 'lazy'" decoding="async" />
                </li>
              </ul>
            </section>

            <section v-if="c.description" class="pane" aria-labelledby="about-title">
              <h2 id="about-title" class="h c1">{{ t.course.about }}</h2>
              <p class="text about">{{ c.description }}</p>
            </section>

            <!-- Program, price and equipment are one question ("what will it ask of me?"): one card, quiet sub-headings -->
            <section class="pane" aria-labelledby="plan-title">
              <h2 id="plan-title" class="h c2">{{ t.course.planTitle }}</h2>
              <div class="parts">
                <section aria-labelledby="schedule-title">
                  <h3 id="schedule-title" class="sub">{{ t.course.schedule }}</h3>
                  <p v-if="lessons.length === 0" class="muted">{{ t.course.scheduleNone }}</p>
                  <template v-else>
                    <p class="muted sessions">{{ t.course.sessions(c.sessionsPerWeek, hoursText) }}</p>
                    <ul class="lessons">
                      <li v-for="l in lessons" :key="l.key"><span class="day">{{ l.day }}</span> <strong class="time">{{ l.time }}</strong></li>
                    </ul>
                  </template>
                </section>

                <section v-if="monthly || c.priceNotes || (c.hasOtherFees && c.otherFees.length)" aria-labelledby="price-title"><!-- no empty "Ücret" heading: the price itself is in the price card -->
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

            <section class="pane" aria-labelledby="facts-title">
              <h2 id="facts-title" class="h c3">{{ t.course.facts }}</h2>
              <dl class="infos">
                <div v-for="row in kindFacts" :key="row.label" class="info">
                  <dt>{{ row.label }}</dt>
                  <dd class="text">{{ row.value }}</dd>
                </div>
              </dl>
            </section>

            <section class="pane" aria-labelledby="place-title">
              <h2 id="place-title" class="h c4">{{ t.course.place }}</h2>
              <!-- the venue name as a small heading, the address lines under it as one tight, quieter block -->
              <p v-if="c.exactVenue?.label" class="venue-name"><strong>{{ c.exactVenue.label }}</strong></p>
              <div v-if="c.exactVenue?.addressLine || placeLines.length" class="address">
                <p v-if="c.exactVenue?.addressLine" class="text" data-test="address">{{ c.exactVenue.addressLine }}</p>
                <p v-if="placeLines.length" class="text" data-test="area">{{ placeLines.join(', ') }}</p>
              </div>
              <a v-if="venuePoints[0]" class="way" :href="directionsUrl(venuePoints[0].lat, venuePoints[0].lng)" target="_blank" rel="noopener noreferrer" :aria-label="t.visit.directionsTo(venuePoints[0].label || c.name)" data-test="directions"><AppIcon name="external" />{{ t.visit.directions }}</a>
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
            </section>

            <!-- Access and health sit together as "know before you come": two columns on wide screens -->
            <section v-if="hasAccess || hasHealth" class="pane" aria-labelledby="know-title">
              <h2 id="know-title" class="h c5">{{ t.course.know }}</h2>
              <div class="two">
                <div v-if="hasAccess" class="panel access-box" aria-labelledby="access-title" role="group">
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
                      <li v-for="a in venueAccess" :key="a.key" class="access"><span>{{ a.label }}</span> <span :class="['yn', { yes: a.yes }]">{{ a.yes ? t.course.accessYes : t.course.accessNo }}</span></li>
                    </ul>
                  </template>
                  <p v-if="c.otherAccessibilityText" class="text"><strong>{{ t.course.accessOther }}:</strong> {{ c.otherAccessibilityText }}</p>
                </div>
                <div v-if="hasHealth" class="panel" aria-labelledby="health-title" role="group">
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
        <div v-if="applyVisible" :class="['bar', { hidden: actsInView }]" :aria-hidden="actsInView ? 'true' : undefined" role="region" :aria-label="t.course.quickApply">
          <p class="bar-price">{{ barPrice }}</p>
          <button v-if="mode === 'login'" type="button" class="btn" aria-haspopup="dialog" data-test="apply-bar" @click="applyPrompt = true"><AppIcon name="apply" />{{ t.course.apply }}</button>
          <RouterLink v-else :to="applyPath" class="btn" data-test="apply-bar"><AppIcon name="apply" />{{ t.course.apply }}</RouterLink>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* Design 3.0 (tokens.css --d3-*): values come from tokens; the shared pieces inside follow .d3-theme. */
.d3-page { background: var(--d3-page); color: var(--ink); padding-bottom: var(--gap-section); }
.wrap { max-width: var(--w-site); margin: 0 auto; padding-inline: var(--s4); }
.type-sports { --c: var(--d3-type-sports); }
.type-art { --c: var(--d3-type-art); }
.type-music { --c: var(--d3-type-music); }
.type-crafts_hobbies { --c: var(--d3-type-crafts); }
.type-education { --c: var(--d3-type-education); }

/* ---- the navy band ---- */
.band { position: relative; overflow: hidden; background: var(--d3-band); color: var(--d3-on-band); padding-bottom: var(--d3-band-bottom); }
.band::after { content: ''; position: absolute; inset-inline: 0; bottom: 0; height: var(--d3-h-stripe); background: linear-gradient(90deg, var(--d3-type-sports) 0 20%, var(--d3-type-art) 0 40%, var(--d3-type-music) 0 60%, var(--d3-type-crafts) 0 80%, var(--d3-type-education) 0); }
.court { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.08; pointer-events: none; color: var(--d3-on-band); }
.band .wrap { position: relative; }
.band :deep(a:focus-visible), .band :deep(button:focus-visible) { outline: var(--ring) solid var(--d3-type-music); outline-offset: var(--ring-offset); }
.back { display: inline-flex; align-items: center; gap: var(--s1); margin-top: var(--s4); min-height: var(--target); color: var(--d3-on-band); font-weight: 700; }
.back:hover { color: var(--d3-on-band); text-decoration: underline; }
.hero { position: relative; margin: var(--s3) 0 0; }
.title-row { display: flex; align-items: center; gap: var(--s3); margin-top: var(--s4); }
.title-row h1 { flex: 0 1 auto; min-width: 0; margin: 0; } /* the margin sits on the row, so the heart centres on the name itself */
/* heart right after the name, not at the far edge (owner, 2026-12-18) */
.chips { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2); }
.typepill { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--d3-h-type); padding: 0 var(--s4) 0 var(--s2); border-radius: var(--radius-pill); background: var(--c); color: var(--d3-on-type); font-weight: 800; }
.dot { display: grid; place-items: center; flex: none; width: var(--d3-size-dot); height: var(--d3-size-dot); border-radius: 50%; background: var(--d3-on-type); color: var(--c); }
.dot :deep(.icon) { width: var(--d3-size-dot-icon); height: var(--d3-size-dot-icon); stroke-width: 2.2; }
/* the branch: blue on every page (owner, 2026-12-18) */
.tag { display: inline-flex; align-items: center; min-height: var(--d3-h-type); padding: 0 var(--s4); border-radius: var(--radius-pill); background: var(--d3-action); color: var(--d3-on-action); font-weight: 800; }
h1 { margin: 0; font-size: var(--d3-fs-h1); font-weight: 900; letter-spacing: var(--d3-ls-h1); line-height: 1; color: var(--d3-on-band); overflow-wrap: anywhere; }
.by { display: flex; align-items: center; gap: var(--s3); margin: var(--s5) 0 0; }
.logo { display: grid; place-items: center; flex: none; width: var(--d3-size-logo-band); height: var(--d3-size-logo-band); border-radius: var(--d3-radius-logo); background: var(--c); color: var(--d3-on-type); font-weight: 900; font-size: var(--d3-fs-lead); }
.provider { display: inline-flex; align-items: center; min-height: var(--target); color: var(--d3-on-band); font-size: var(--d3-fs-lead); font-weight: 800; }
.provider:hover { color: var(--d3-on-band); text-decoration: underline; }
.tags { list-style: none; display: flex; flex-wrap: wrap; gap: var(--s2); margin: var(--s4) 0 0; padding: 0; }
.glass { display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--s6); padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--d3-glass-strong); color: var(--d3-on-band); font-weight: 700; font-size: var(--fs-small); }
.glass.closed { background: var(--d3-on-band); color: var(--d3-band); }
.heart-slot { flex: none; }
.heart-slot :deep(.btn.heart) { width: var(--d3-h-field); height: var(--d3-h-field); min-height: var(--d3-h-field); padding: 0; border-radius: 50%; background: var(--d3-glass-strong); color: var(--d3-on-band); }
.heart-slot :deep(.btn.heart:hover:not(:disabled)) { background: var(--d3-glass-hover); color: var(--d3-on-band); }
.heart-slot :deep(.btn.heart.on) { background: var(--d3-on-band); color: var(--saved); }
.heart-slot :deep(.btn.heart.on:hover:not(:disabled)) { background: var(--d3-on-band); color: var(--saved); }

/* ---- the body: cards rising over the band ---- */
.layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); align-items: start; margin-top: calc(-1 * var(--d3-overlap-phone)); position: relative; }
.state { margin-top: calc(-1 * var(--d3-overlap-phone)); position: relative; }
.pane { min-width: 0; padding: var(--s5); border-radius: var(--d3-radius-card); background: var(--surface); }
.content { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); min-width: 0; }
.h { display: flex; align-items: center; gap: var(--s3); margin: 0 0 var(--s4); font-size: var(--d3-fs-h2); font-weight: 900; letter-spacing: -0.025em; }
.h::before { content: ''; width: var(--s2); height: 1.3em; border-radius: var(--s1); background: var(--c, var(--d3-action)); }
/* One colour per section, the five type colours in turn (owner 2026-12-20: a page all in one colour was too much) */
.h.c1::before { background: var(--d3-type-sports); }
.h.c2::before { background: var(--d3-type-art); }
.h.c3::before { background: var(--d3-type-music); }
.h.c4::before { background: var(--d3-type-crafts); }
.h.c5::before { background: var(--d3-type-education); }
.sub { margin: 0 0 var(--s2); font-size: var(--fs-item); font-weight: 800; }
.sub-s { margin: var(--s4) 0 var(--s2); font-size: var(--fs-text); font-weight: 800; }
.parts > section + section { margin-top: var(--s5); }
.text { white-space: pre-line; overflow-wrap: anywhere; }
.about { max-width: var(--w-text); line-height: var(--lh-text); font-size: var(--fs-item); margin: 0; }
.sessions { margin: 0 0 var(--s3); }
.lessons, .plain { list-style: none; margin: 0 0 var(--s2); padding: 0; }
.lessons { display: grid; gap: var(--s2); }
.lessons li { display: flex; align-items: center; gap: var(--s3); }
.day { display: inline-flex; align-items: center; justify-content: center; min-width: var(--w-day); min-height: var(--d3-h-seg); padding: 0 var(--s4); border-radius: var(--radius-pill); background: var(--d3-action-soft); color: var(--primary-text); font-weight: 800; }
.time { font-size: var(--fs-item); font-weight: 900; }
.infos { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--d3-w-card-head), 1fr)); gap: var(--s3); margin: 0; }
.info { padding: var(--s3) var(--s4); border-radius: var(--d3-radius-card); background: var(--field); min-width: 0; }
.info dt { color: var(--muted); font-size: var(--fs-small); }
.info dd { margin: 0; font-weight: 700; }
.venue-name { margin: 0 0 var(--s1); font-size: var(--fs-item); }
.address { display: grid; gap: 0; color: var(--muted); }
.address .text { margin: 0; }
.venue-map { margin-top: var(--s4); }
/* only the map is rounded: rounding the whole block cut the corner off its heading */
.venue-map :deep(.map) { border-radius: var(--d3-radius-card); overflow: hidden; }
.transit { margin-top: var(--s4); }
.stop { display: grid; gap: 0; padding: var(--s1) 0; }
.stop-main { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.stop-icon { flex: none; }
.stop-name { flex: 1; min-width: 0; }
.stop-dist { flex: none; white-space: nowrap; text-align: end; }
.stop-note { padding-inline-start: calc(var(--icon) + var(--s2)); font-size: var(--fs-small); }
.two { display: grid; gap: var(--s3); grid-template-columns: minmax(0, 1fr); }
.panel { padding: var(--s4); border-radius: var(--d3-radius-card); background: var(--field); min-width: 0; }
.panel p { margin: 0 0 var(--s1); }
.access { display: flex; justify-content: space-between; align-items: center; gap: var(--s4); padding: var(--s1) 0; }
.yn { flex: none; padding: 0 var(--s3); border-radius: var(--radius-pill); background: var(--neutral-soft); font-size: var(--fs-small); font-weight: 700; }
.yn.yes { background: var(--success-soft); color: var(--success); }
.gallery { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--s3); }
.gallery li { flex: 0 1 calc(50% - var(--s3)); min-width: 0; }
.gallery li.first { flex-basis: 100%; }
.gallery img { display: block; width: 100%; height: auto; border-radius: var(--d3-radius-card); background: var(--inset-bg); }
.gallery.small li { flex-basis: calc(50% - var(--s3)); }
.photos { padding: var(--s3); }

/* ---- the price card ---- */
.decide { display: block; }
.price-row { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s3); }
.decide :deep(.price .now) { font-size: var(--d3-fs-price-big); font-weight: 900; letter-spacing: -0.03em; line-height: 1; }
.decide :deep(.price .unit) { font-size: var(--fs-item); font-weight: 700; }
.decide :deep(.price .discount) { margin-top: var(--s1); font-weight: 800; }
.monthly { margin: var(--s1) 0 0; }
.acts { display: grid; gap: var(--s2); margin-top: var(--s5); }
.acts :deep(.btn) { min-height: var(--d3-h-seg); font-weight: 800; }
.acts :deep(.btn.apply-main) { min-height: var(--d3-h-field); font-size: var(--fs-item); font-weight: 900; }
/* "Mesaj gönder" (green) and "Şikayet et" side by side, not bold, so both fit (owner, 2026-12-18) */
.acts :deep(.btn.contact) { width: 100%; background: var(--d3-type-sports); color: var(--d3-on-type); }
.acts :deep(.btn.contact:hover:not(:disabled)) { background: color-mix(in srgb, var(--d3-type-sports) 85%, var(--d3-on-type)); color: var(--d3-on-type); }
.acts .btn-row.fill { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s2); }
.acts .btn-row.fill:has(> :only-child) { grid-template-columns: minmax(0, 1fr); } /* a kurum account has only Şikayet et: no empty second column */
.acts .btn-row.fill :deep(.btn) { font-weight: var(--fw-regular); padding-inline: var(--s2); gap: var(--s1); white-space: nowrap; }
.acts :deep(.copy-link.btn) { font-weight: var(--fw-regular); }
.way { color: var(--primary-text); display: inline-flex; align-items: center; gap: var(--s2); min-height: var(--target); font-weight: 700; }
.reach { margin-top: var(--s5); display: grid; gap: var(--s2); }
.reach h2 { margin: 0; font-size: var(--fs-small); font-weight: 800; color: var(--muted); }
.tap { display: flex; align-items: center; gap: var(--s3); min-height: var(--target); padding: var(--s1) var(--s3) var(--s1) var(--s1); border-radius: var(--radius-pill); background: var(--field); color: var(--ink); font-weight: 700; overflow-wrap: anywhere; }
.tap .addr { min-width: 0; font-size: var(--fs-small); font-weight: var(--fw-label); }
.tap .addr > span { display: inline-block; max-width: 100%; overflow-wrap: anywhere; }
.tap:hover { background: var(--d3-field-hover); color: var(--ink); text-decoration: none; }
.tap .dot { background: var(--d3-action); color: var(--d3-on-action); }
.key { list-style: none; margin: var(--s5) 0 0; padding: 0; display: grid; gap: var(--s3); }
.key li { display: grid; grid-template-columns: var(--d3-size-fact) minmax(0, 1fr); gap: var(--s3); align-items: center; }
.key .dot { width: var(--d3-size-fact); height: var(--d3-size-fact); background: var(--k); color: var(--d3-on-type); }
.key .dot :deep(.icon) { width: var(--icon); height: var(--icon); }
.k-time { --k: var(--d3-type-music); }
.k-place { --k: var(--d3-type-education); }
.k-who { --k: var(--d3-type-sports); }
.k-start { --k: var(--d3-type-crafts); }
.key .line { display: block; font-weight: 800; }
.key small { display: block; color: var(--muted); font-size: var(--fs-small); }

/* ---- the bottom bar: phones only ---- */
.bar { display: none; }
@media (min-width: 960px) {
  .layout { grid-template-columns: minmax(0, 1fr) var(--d3-w-aside); column-gap: var(--s5); margin-top: calc(-1 * var(--d3-overlap)); }
  .state { margin-top: calc(-1 * var(--d3-overlap)); }
  .decide { position: sticky; top: var(--s4); order: 2; }
  .content { order: 1; }
  .two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 599px) {
  .band { padding-bottom: calc(var(--d3-overlap-phone) + var(--s4)); }
  h1 { font-size: var(--d3-fs-h1-phone); }
  .hero { padding-inline-end: 0; }
  .pane { padding: var(--s4); }
  .gallery li { flex-basis: 100%; }
  .d3-page { padding-bottom: calc(var(--d3-h-field) + var(--s6) * 2); }
  .bar {
    display: flex; position: fixed; inset: auto 0 0 0; z-index: 20; align-items: center; justify-content: space-between; gap: var(--s3);
    padding: var(--s3) var(--s4) calc(var(--s3) + env(safe-area-inset-bottom)); background: var(--raised); box-shadow: var(--shadow-bar);
  }
  .bar.hidden { transform: translateY(100%); visibility: hidden; }
  .bar { transition: transform 0.2s ease, visibility 0.2s; }
  @media (prefers-reduced-motion: reduce) { .bar { transition: none; } }
  .bar-price { margin: 0; font-size: var(--fs-section); font-weight: 900; }
  .bar :deep(.btn), .bar .btn { min-height: var(--d3-h-field); padding-inline: var(--s6); font-weight: 900; }
}
</style>
