<script setup lang="ts">
/**
 * İstatistikler (`/panel/stats`, docs/tabs/panel-stats.md, API doc 22): visibility funnel, applications, who applies and
 * demand. One period and one course for the page, both kept in the address. Every part loads on its own; every chart
 * has its numbers in text or in a table. People-describing numbers the API hides (fewer than 5) stay hidden.
 */
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { statsApi } from '@/api/stats'
import type { StatsQuery } from '@/api/stats'
import type { CourseSummary } from '@/api/types'
import BarChart from '@/components/stats/BarChart.vue'
import BarList from '@/components/stats/BarList.vue'
import FunnelBars from '@/components/stats/FunnelBars.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FilterFold from '@/components/ui/FilterFold.vue'
import FilterToggle from '@/components/ui/FilterToggle.vue'
import FormField from '@/components/ui/FormField.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDay } from '@/format'
import { t } from '@/i18n'
import { turkishNow } from '@/panel/attendanceTime'
import { useProviderId } from '@/panel/useProviderId'
import { countRows, distributionRows, isHidden, nothingToShow, shownCount } from '@/stats/distribution'
import { funnelIsEmpty } from '@/stats/funnel'
import { formatCount, formatPercent } from '@/stats/format'
import { DEFAULT_PERIOD, PERIOD_KEYS, granularityFor, parseCourse, parsePeriod, periodRange, statsQuery } from '@/stats/period'
import { applicationPoints } from '@/stats/series'
import { useSection } from '@/stats/useSection'
import { planAccess } from '@/panel/planAccess'

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
usePageTitle(() => t.stats.title)

const period = computed(() => parsePeriod(route.query.period))
const course = computed(() => parseCourse(route.query.course))
/** Phone: Dönem and Kurs sit behind a funnel on the title row; it is filled while either differs from the default (Son 30 gün, Tüm kurslar) */
const foldOpen = ref(false)
const foldFilled = computed(() => period.value !== DEFAULT_PERIOD || course.value !== '')
const query = computed<StatsQuery>(() => ({ ...periodRange(period.value, turkishNow().date), courseId: course.value || undefined }))

// ---- the course choice (drafts have no numbers) ----
const courses = ref<CourseSummary[]>([])
async function loadCourses(): Promise<void> {
  if (!pid.value) return
  try {
    courses.value = (await courseApi.list(pid.value, { size: 100, sort: 'NAME_ASC' })).items.filter((c) => c.status !== 'DRAFT')
  } catch {
    courses.value = []
  }
}

// ---- the four parts, each on its own ----
// Görünürlük (the funnel, and the weekly chart built from it) and Talep are Pro parts: Başlangıç does not see or load them (planAccess, owner 2026-12-23)
const funnelHidden = computed(() => planAccess.hides('STATS_FUNNEL'))
const demandHidden = computed(() => planAccess.hides('STATS_DEMAND_INSIGHTS'))
const funnel = useSection(() => (pid.value && !funnelHidden.value ? statsApi.funnel(pid.value, query.value, granularityFor(period.value)) : null))
const applications = useSection(() => (pid.value ? statsApi.applications(pid.value, query.value) : null))
const who = useSection(() => (pid.value ? statsApi.whoApplies(pid.value, query.value) : null))
const demand = useSection(() => (pid.value && !demandHidden.value ? statsApi.demand(pid.value, query.value) : null))

function loadAll(): void {
  void funnel.run()
  void applications.run()
  void who.run()
  void demand.run()
}
onMounted(() => {
  void loadCourses()
  loadAll()
})
watch(pid, () => {
  void loadCourses()
  loadAll()
})
watch(() => [period.value, course.value], loadAll)

function choose(next: { period?: string; course?: string }): void {
  void router.push({ path: '/panel/stats', query: statsQuery(parsePeriod(next.period ?? period.value), parseCourse(next.course ?? course.value)) })
}

// ---- Görünürlük ----
const funnelNumbers = computed(() => funnel.data.value?.total ?? null)

// ---- the page is empty for a new kurum: no applications and no visibility numbers ----
const settled = (s: { state: { value: string } }) => s.state.value !== 'loading' && s.state.value !== 'idle'
const noOwnData = computed(() => {
  if (!settled(applications) || applications.state.value !== 'ready') return false
  if (applications.data.value!.total.applications > 0) return false
  if (funnelHidden.value) return true
  if (funnel.state.value === 'loading' || funnel.state.value === 'idle') return false
  return funnel.state.value !== 'ready' || funnelIsEmpty(funnel.data.value!.total)
})

// ---- Başvurular ----
const points = computed(() => applicationPoints(funnel.data.value?.series ?? []))
const pointsTotal = computed(() => points.value.reduce((s, p) => s + p.value, 0))
const chartLabel = computed(() => {
  const f = funnel.data.value
  return f ? t.stats.applications.chartLabel(pointsTotal.value, formatDay(f.period.from), formatDay(f.period.to)) : ''
})
const STATUS_ORDER = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'LEFT', 'REMOVED', 'COURSE_DELETED']
const statusRows = computed(() => {
  const by = applications.data.value?.total.byStatus ?? {}
  return STATUS_ORDER.filter((k) => (by[k] ?? 0) > 0).map((k) => ({ key: k, label: t.stats.applications.statuses[k] ?? k, count: by[k]! }))
})
const acceptance = computed(() => {
  const r = applications.data.value?.total.acceptanceRate
  return r === null || r === undefined ? '' : t.stats.applications.acceptance(formatPercent(r))
})

// ---- Kimler başvuruyor ----
const ageRows = computed(() => (who.data.value ? distributionRows(who.data.value.ageDistribution, t.stats.who.ageRange) : []))
const gradeRows = computed(() => (who.data.value ? distributionRows(who.data.value.gradeDistribution, t.stats.who.gradeRange) : []))
const genderRows = computed(() => {
  const g = who.data.value?.genderSplit
  if (!g || (isHidden(g.total) && isHidden(g.male) && isHidden(g.female))) return []
  return countRows([
    { key: 'male', label: t.stats.who.male, count: g.male },
    { key: 'female', label: t.stats.who.female, count: g.female },
  ])
})
const whoTotal = computed(() => {
  const n = who.data.value ? shownCount(who.data.value.ageDistribution.total) : null
  return n === null ? '' : t.stats.who.total(n)
})
const whoAny = computed(() => !nothingToShow(ageRows.value) || !nothingToShow(gradeRows.value) || genderRows.value.length > 0)
const anyHidden = computed(() => [...ageRows.value, ...gradeRows.value, ...genderRows.value].some((r) => r.hidden))

// ---- Talep ----
const branchRows = computed(() => countRows((demand.data.value?.topBranches ?? []).map((b) => ({ key: String(b.branchId), label: b.name, count: b.searches }))))
const dayRows = computed(() =>
  countRows(
    [...(demand.data.value?.peakDays ?? [])]
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
      .map((d) => ({ key: String(d.dayOfWeek), label: t.stats.demand.dayNames[d.dayOfWeek - 1] ?? String(d.dayOfWeek), count: d.searches })),
  ),
)
const unmet = computed(() => demand.data.value?.unmetDemand ?? [])
const districtNames = computed(() => (demand.data.value?.districts ?? []).map((d) => d.name).join(', '))
const demandAny = computed(() => !nothingToShow(branchRows.value) || !nothingToShow(dayRows.value) || unmet.value.length > 0)
const accessibilityLine = computed(() => {
  const a = demand.data.value?.accessibility
  const n = a ? shownCount(a.searchesWithDisabilityFilter) : null
  if (!a || !n) return ''
  return t.stats.demand.accessibility(formatCount(n), a.sharePercent === null ? '' : formatPercent(a.sharePercent / 100))
})
const cell = (c: { count: number | null; suppressed: boolean }): string => (isHidden(c) ? t.stats.notEnough : formatCount(c.count ?? 0))
</script>

<template>
  <div class="stats-page">
    <PageHeader :title="t.stats.title">
      <FilterToggle :filled="foldFilled" :expanded="foldOpen" controls="st-fold" @click="foldOpen = !foldOpen" />
    </PageHeader>

    <FilterFold id="st-fold" class="filters field-row" :aria-label="t.stats.filtersLabel" :open="foldOpen">
      <FormField :label="t.stats.period" width="short" v-slot="f">
        <select :id="f.id" :value="period" data-test="period" @change="choose({ period: ($event.target as HTMLSelectElement).value })">
          <option v-for="k in PERIOD_KEYS" :key="k" :value="k">{{ t.stats.periods[k] }}</option>
        </select>
      </FormField>
      <FormField :label="t.stats.course" v-slot="f">
        <select :id="f.id" :value="course" data-test="course" @change="choose({ course: ($event.target as HTMLSelectElement).value })">
          <option value="">{{ t.stats.allCourses }}</option>
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </FormField>
    </FilterFold>

    <EmptyState v-if="noOwnData" :title="t.stats.empty" :level="2" data-test="stats-empty" />

    <template v-else>
      <section v-if="!funnelHidden" class="block b-vis" aria-labelledby="st-vis">
        <h2 id="st-vis">{{ t.stats.visibility.title }}</h2>
        <SkeletonRows v-if="funnel.state.value === 'loading' || funnel.state.value === 'idle'" :rows="3" />
        <ErrorState v-else-if="funnel.state.value === 'error'" :message="funnel.error.value" @retry="funnel.run" />
        <p v-else-if="funnel.state.value === 'locked'" class="muted" data-test="funnel-locked">{{ t.stats.locked }}</p>
        <div v-else-if="funnelNumbers" class="surface panel">
          <FunnelBars :numbers="funnelNumbers" :previous="funnel.data.value?.previousTotal" />
        </div>
      </section>

      <section class="block b-apps" aria-labelledby="st-apps">
        <h2 id="st-apps">{{ t.stats.applications.title }}</h2>
        <SkeletonRows v-if="applications.state.value === 'loading' || applications.state.value === 'idle'" :rows="3" />
        <ErrorState v-else-if="applications.state.value === 'error'" :message="applications.error.value" @retry="applications.run" />
        <div v-else-if="applications.data.value" class="surface panel">
          <p class="total" data-test="apps-total">{{ t.stats.applications.total(applications.data.value.total.applications) }}</p>
          <template v-if="funnel.state.value === 'ready' && points.length">
            <BarChart :points="points" :label="chartLabel" :monthly="granularityFor(period) === 'MONTH'" />
            <div class="table-frame">
              <table v-stack class="rows" data-test="weeks">
                <caption class="visually-hidden">{{ t.stats.applications.weekCaption }}</caption>
                <thead>
                  <tr>
                    <th scope="col">{{ t.stats.applications.week }}</th>
                    <th scope="col" class="num">{{ t.stats.applications.count }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in points" :key="p.start" data-test="week-row">
                    <th scope="row">{{ formatDay(p.start) }}</th>
                    <td class="num">{{ formatCount(p.value) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
          <div v-if="statusRows.length" class="table-frame">
            <table v-stack class="rows" data-test="statuses">
              <caption class="visually-hidden">{{ t.stats.applications.statusCaption }}</caption>
              <thead>
                <tr>
                  <th scope="col">{{ t.stats.applications.status }}</th>
                  <th scope="col" class="num">{{ t.stats.applications.count }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in statusRows" :key="r.key" data-test="status-row">
                  <th scope="row">{{ r.label }}</th>
                  <td class="num">{{ formatCount(r.count) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="acceptance" class="muted" data-test="acceptance">{{ acceptance }}</p>
        </div>
      </section>

      <section class="block b-who" aria-labelledby="st-who">
        <h2 id="st-who">{{ t.stats.who.title }}</h2>
        <SkeletonRows v-if="who.state.value === 'loading' || who.state.value === 'idle'" :rows="3" />
        <ErrorState v-else-if="who.state.value === 'error'" :message="who.error.value" @retry="who.run" />
        <div v-else-if="who.data.value" class="surface panel">
          <p v-if="!whoAny && !anyHidden" class="muted" data-test="who-none">{{ t.stats.who.none }}</p>
          <p v-else-if="!whoAny" class="muted" data-test="who-hidden">{{ t.stats.notEnough }}</p>
          <template v-else>
            <p v-if="whoTotal" class="total">{{ whoTotal }}</p>
            <div v-if="ageRows.length" class="group">
              <h3>{{ t.stats.who.ages }}</h3>
              <BarList :rows="ageRows" :label="t.stats.who.ages" />
            </div>
            <div v-if="gradeRows.length" class="group">
              <h3>{{ t.stats.who.grades }}</h3>
              <BarList :rows="gradeRows" :label="t.stats.who.grades" />
            </div>
            <div v-if="genderRows.length" class="group">
              <h3>{{ t.stats.who.gender }}</h3>
              <BarList :rows="genderRows" :label="t.stats.who.gender" />
            </div>
          </template>
          <p v-if="anyHidden || !whoAny" class="muted">{{ t.stats.privacyNote }}</p>
        </div>
      </section>
    </template>

    <section v-if="!demandHidden" class="block b-demand" aria-labelledby="st-demand">
      <h2 id="st-demand">{{ t.stats.demand.title }}</h2>
      <SkeletonRows v-if="demand.state.value === 'loading' || demand.state.value === 'idle'" :rows="3" />
      <ErrorState v-else-if="demand.state.value === 'error'" :message="demand.error.value" @retry="demand.run" />
      <p v-else-if="demand.state.value === 'locked'" class="muted" data-test="demand-locked">{{ t.stats.locked }}</p>
      <div v-else-if="demand.data.value" class="surface panel">
        <p v-if="!demandAny" class="muted" data-test="demand-none">{{ t.stats.demand.none }}</p>
        <template v-else>
          <p v-if="districtNames" class="muted">{{ t.stats.demand.lead(districtNames) }}</p>
          <div v-if="branchRows.length" class="group">
            <h3>{{ t.stats.demand.branches }}</h3>
            <BarList :rows="branchRows" :label="t.stats.demand.branches" />
          </div>
          <div v-if="!nothingToShow(dayRows)" class="group">
            <h3>{{ t.stats.demand.days }}</h3>
            <BarList :rows="dayRows" :label="t.stats.demand.days" />
          </div>
          <div v-if="unmet.length" class="group">
            <h3>{{ t.stats.demand.unmet }}</h3>
            <div class="table-frame">
              <table v-stack class="rows" data-test="unmet">
                <caption class="visually-hidden">{{ t.stats.demand.unmetCaption }}</caption>
                <thead>
                  <tr>
                    <th scope="col">{{ t.stats.demand.branch }}</th>
                    <th scope="col">{{ t.stats.demand.district }}</th>
                    <th scope="col" class="num">{{ t.stats.demand.searches }}</th>
                    <th scope="col" class="num">{{ t.stats.demand.zeroResults }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="u in unmet" :key="`${u.branchId}-${u.districtId}`" data-test="unmet-row">
                    <th scope="row">{{ u.branchName }}</th>
                    <td>{{ u.districtName }}</td>
                    <td class="num">{{ cell(u.searches) }}</td>
                    <td class="num">{{ cell(u.zeroResultSearches) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <p v-if="accessibilityLine" class="muted" data-test="accessibility">{{ accessibilityLine }}</p>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.stats-page { max-width: var(--d3-w-account); }
.filters { margin-bottom: var(--s4); flex-wrap: nowrap; } /* Dönem and Kurs on one line on wide screens (phones: the folded grid) */
/* Quiet Design 3.0: one white card per block, a small dot before its title (blue for the funnel, type colours for the rest) */
.block { --accent: var(--d3-action); margin-bottom: var(--s5); }
.b-apps { --accent: var(--d3-type-education); }
.b-who { --accent: var(--d3-type-crafts); }
.b-demand { --accent: var(--d3-type-sports); }
.block h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s2); font-size: var(--fs-item); }
.block h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); }
.panel { padding: var(--s4); border-radius: var(--d3-radius-card); display: grid; gap: var(--s4); }
.panel > p { margin: 0; }
/* the headline number of a card, as a compact tile */
.total { justify-self: start; padding: var(--s1) var(--s3); border-radius: var(--radius); background: var(--field); font-weight: var(--fw-label); }
.group h3 { font-size: var(--fs-text); font-weight: var(--fw-label); margin: 0 0 var(--s2); }
.table-frame { background: var(--field); border-radius: var(--radius); }
table.rows th[scope='row'] { text-align: start; color: inherit; font-size: inherit; font-weight: var(--fw-regular); padding: var(--s2) var(--s3); }
.num { text-align: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
</style>
