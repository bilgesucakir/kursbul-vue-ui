<script setup lang="ts">
/**
 * İstatistikler (`/panel/stats`, docs/tabs/panel-stats.md, API doc 22), laid out as the approved mock of 2026-12-23
 * (docs/mocks/istatistikler-mock.html): the period chips and the course on one row, four number tiles with the change
 * from the period before, then cards: Görüntülenme ve başvuru, the weekly bars, Kurslara göre, the status donut, age
 * groups, gender and the demand near the kurum. Every card keeps its title and says "Yeterli veri yok" when there is
 * nothing to draw (owner 2026-12-24). Every part loads on its own; people-describing numbers the API hides stay hidden.
 * Başlangıç does not see the visibility and demand parts (planAccess, owner 2026-12-23).
 */
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { ApiError } from '@/api/client'
import { statsApi } from '@/api/stats'
import type { StatsQuery } from '@/api/stats'
import type { CourseSummary } from '@/api/types'
import BarChart from '@/components/stats/BarChart.vue'
import BarList from '@/components/stats/BarList.vue'
import DonutChart from '@/components/stats/DonutChart.vue'
import FunnelSteps from '@/components/stats/FunnelSteps.vue'
import StatCard from '@/components/stats/StatCard.vue'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import PageHeader from '@/components/panel/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useNotice } from '@/composables/useNotice'
import { usePageTitle } from '@/composables/usePageTitle'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { turkishNow } from '@/panel/attendanceTime'
import { useProviderId } from '@/panel/useProviderId'
import { planAccess } from '@/panel/planAccess'
import { OTHER_COLOR, STATUS_COLORS, countChange, courseRows, genderSlices, percentChange, slices, steps } from '@/stats/cards'
import type { Change } from '@/stats/cards'
import { countRows, distributionRows, nothingToShow } from '@/stats/distribution'
import { formatCount, formatPercent } from '@/stats/format'
import { PERIOD_KEYS, granularityFor, parseCourse, parsePeriod, periodRange, statsQuery } from '@/stats/period'
import type { PeriodKey } from '@/stats/period'
import { applicationPoints } from '@/stats/series'
import { useSection } from '@/stats/useSection'

const route = useRoute()
const router = useRouter()
const pid = useProviderId()
usePageTitle(() => t.stats.title)

const period = computed(() => parsePeriod(route.query.period))
const course = computed(() => parseCourse(route.query.course))
const query = computed<StatsQuery>(() => ({ ...periodRange(period.value, turkishNow().date), courseId: course.value || undefined }))
const monthly = computed(() => granularityFor(period.value) === 'MONTH')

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

// ---- the parts, each on its own ----
const funnelHidden = computed(() => planAccess.hides('STATS_FUNNEL'))
const demandHidden = computed(() => planAccess.hides('STATS_DEMAND_INSIGHTS'))
const funnel = useSection(() => (pid.value && !funnelHidden.value ? statsApi.funnel(pid.value, query.value, granularityFor(period.value)) : null))
const overview = useSection(() => (pid.value ? statsApi.overview(pid.value, query.value) : null))
const applications = useSection(() => (pid.value ? statsApi.applications(pid.value, query.value) : null))
const who = useSection(() => (pid.value ? statsApi.whoApplies(pid.value, query.value) : null))
const demand = useSection(() => (pid.value && !demandHidden.value ? statsApi.demand(pid.value, query.value) : null))

function loadAll(): void {
  void funnel.run()
  void overview.run()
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

function choose(next: { period?: PeriodKey; course?: string }): void {
  void router.push({ path: '/panel/stats', query: statsQuery(next.period ?? period.value, parseCourse(next.course ?? course.value)) })
}

// ---- the tiles ----
// ---- Excel'e aktar: the period on the page, every course; counts only, so no KVKK tick and no form ----
const { notice, show, focusTitle } = useNotice()
const exporting = ref(false)
async function exportStats(): Promise<void> {
  if (exporting.value || !pid.value) return
  exporting.value = true
  try {
    const name = await statsApi.export(pid.value, query.value)
    show('success', course.value ? t.stats.export.doneAllCourses(name) : t.stats.export.done(name))
  } catch (e) {
    show('error', e instanceof ApiError && e.status === 429 ? t.stats.export.rateLimited : errorMessage(e))
  } finally {
    exporting.value = false
  }
  void focusTitle()
}

interface Tile {
  key: string
  value: number
  change: Change | null
  accent: string
}
const accepted = computed(() => applications.data.value?.total.acceptedEver ?? null)
const tiles = computed<Tile[]>(() => {
  const list: Tile[] = []
  const f = funnel.data.value
  if (f && !funnelHidden.value) {
    list.push({ key: 'impressions', value: f.total.impressions, change: percentChange(f.total.impressions, f.previousTotal.impressions), accent: 'var(--d3-type-education)' })
    list.push({ key: 'pageViews', value: f.total.pageViews, change: percentChange(f.total.pageViews, f.previousTotal.pageViews), accent: 'var(--d3-type-music)' })
    list.push({ key: 'applications', value: f.total.applications, change: countChange(f.total.applications, f.previousTotal.applications), accent: 'var(--d3-type-sports)' })
  } else if (applications.data.value) {
    list.push({ key: 'applications', value: applications.data.value.total.applications, change: null, accent: 'var(--d3-type-sports)' })
  }
  if (accepted.value !== null) list.push({ key: 'accepted', value: accepted.value, change: null, accent: 'var(--d3-type-crafts)' })
  return list
})

// ---- Görüntülenme ve başvuru ----
const stepList = computed(() => (funnel.data.value ? steps(funnel.data.value.total, accepted.value) : []))
const funnelEmpty = computed(() => !funnel.data.value || funnel.data.value.total.impressions === 0)

// ---- Haftalık başvurular ----
const points = computed(() => applicationPoints(funnel.data.value?.series ?? []))
const pointsTotal = computed(() => points.value.reduce((s, p) => s + p.value, 0))
const chartLabel = computed(() => {
  const f = funnel.data.value
  return f ? t.stats.applications.chartLabel(pointsTotal.value, formatDay(f.period.from), formatDay(f.period.to)) : ''
})

// ---- Kurslara göre: page opens from the funnel (Profesyonel), applications and accepted from the overview ----
const courseState = computed(() => overview.state.value)
const rows = computed(() => courseRows(funnelHidden.value ? null : funnel.data.value?.courses ?? null, overview.data.value?.courses ?? null))
const maxViews = computed(() => Math.max(1, ...rows.value.map((r) => r.views ?? 0)))
const maxApps = computed(() => Math.max(1, ...rows.value.map((r) => r.applications)))
const showViews = computed(() => !funnelHidden.value && funnel.state.value === 'ready')
const pct = (n: number, max: number) => `${Math.max(n > 0 ? 3 : 0, Math.round((n / max) * 100))}%`

// ---- Başvuruların durumu ----
const MAIN = ['SUBMITTED', 'IN_REVIEW', 'TRYOUT_PENDING', 'ACCEPTED', 'REJECTED']
const statusSlices = computed(() => {
  const by = applications.data.value?.total.byStatus ?? {}
  const other = Object.entries(by).filter(([k]) => !MAIN.includes(k)).reduce((s, [, n]) => s + n, 0)
  return slices([
    ...MAIN.map((k) => ({ key: k, label: t.stats.applications.statuses[k] ?? k, count: by[k] ?? 0, color: STATUS_COLORS[k]! })),
    { key: 'OTHER', label: t.stats.cards.otherStatuses, count: other, color: OTHER_COLOR },
  ])
})
const acceptance = computed(() => {
  const r = applications.data.value?.total.acceptanceRate
  return r === null || r === undefined ? '' : t.stats.applications.acceptance(formatPercent(r))
})

// ---- Kimler başvuruyor ----
const ageRows = computed(() => (who.data.value ? distributionRows(who.data.value.ageDistribution, t.stats.who.ageRange) : []))
const gradeRows = computed(() => (who.data.value ? distributionRows(who.data.value.gradeDistribution, t.stats.who.gradeRange) : []))
/** One group left (the API merges small ones for privacy, e.g. "0+ yaş") says nothing about age: not enough data then. */
const tellsSomething = (rows: typeof ageRows.value) => rows.length > 1 && !nothingToShow(rows)
const ageEmpty = computed(() => !tellsSomething(ageRows.value) && !tellsSomething(gradeRows.value))
const ageHidden = computed(() => [...ageRows.value, ...gradeRows.value].some((r) => r.hidden))
const gender = computed(() => {
  const g = who.data.value?.genderSplit
  return g ? genderSlices(g.male, g.female, { male: t.stats.who.male, female: t.stats.who.female }) : []
})

// ---- Bölgenizde talep ----
const branchRows = computed(() => countRows((demand.data.value?.topBranches ?? []).map((b) => ({ key: String(b.branchId), label: b.name, count: b.searches }))))
const districtNames = computed(() => (demand.data.value?.districts ?? []).map((d) => d.name).join(', '))
const accessibilityLine = computed(() => {
  const a = demand.data.value?.accessibility
  const n = a && !a.searchesWithDisabilityFilter.suppressed ? a.searchesWithDisabilityFilter.count : null
  if (!a || !n) return ''
  return t.stats.demand.accessibility(formatCount(n), a.sharePercent === null ? '' : formatPercent(a.sharePercent / 100))
})
</script>

<template>
  <div class="stats-page">
    <PageHeader :title="t.stats.title">
      <button type="button" class="btn excel" :disabled="exporting" data-test="export" @click="exportStats">
        <AppIcon name="download" />{{ exporting ? t.stats.export.downloading : t.stats.export.open }}
      </button>
    </PageHeader>
    <NoticeBar :notice="notice" />

    <div class="filters" role="group" :aria-label="t.stats.filtersLabel">
      <div class="chips" role="group" :aria-label="t.stats.cards.periodsLabel" data-test="period">
        <button
          v-for="k in PERIOD_KEYS"
          :key="k"
          type="button"
          :class="['chip', { on: period === k }]"
          :aria-pressed="period === k"
          :data-test="`period-${k}`"
          @click="choose({ period: k })"
        >{{ t.stats.periods[k] }}</button>
      </div>
      <div class="field">
        <label class="visually-hidden" for="st-course">{{ t.stats.course }}</label>
        <select id="st-course" :value="course" data-test="course" @change="choose({ course: ($event.target as HTMLSelectElement).value })">
          <option value="">{{ t.stats.allCourses }}</option>
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
    </div>

    <ul v-if="tiles.length" class="tiles" :aria-label="t.stats.cards.tiles" data-test="tiles">
      <li v-for="k in tiles" :key="k.key" class="kpi surface" :style="{ '--accent': k.accent }" :data-test="`tile-${k.key}`">
        <span class="k">{{ t.stats.cards.kpi[k.key] }}</span>
        <span class="v">{{ formatCount(k.value) }}</span>
        <span v-if="k.change" :class="['d', { down: k.change.down }]">{{ t.stats.cards.vsPrevious(k.change.text) }}</span>
      </li>
    </ul>

    <div v-if="!funnelHidden" class="grid2">
      <StatCard
        id="st-funnel"
        :title="t.stats.cards.funnelTitle"
        :sub="t.stats.cards.funnelSub"
        accent="var(--d3-type-education)"
        :state="funnel.state.value"
        :empty="funnelEmpty"
        :error="funnel.error.value"
        @retry="funnel.run"
      >
        <FunnelSteps :steps="stepList" />
      </StatCard>
      <StatCard
        id="st-weekly"
        :title="monthly ? t.stats.cards.monthlyTitle : t.stats.cards.weeklyTitle"
        :sub="monthly ? t.stats.cards.monthlySub : t.stats.cards.weeklySub"
        accent="var(--d3-type-music)"
        :state="funnel.state.value"
        :empty="pointsTotal === 0"
        :error="funnel.error.value"
        @retry="funnel.run"
      >
        <BarChart :points="points" :label="chartLabel" :monthly="monthly" />
      </StatCard>
    </div>

    <StatCard
      id="st-courses"
      class="wide"
      :title="t.stats.cards.coursesTitle"
      :sub="t.stats.cards.coursesSub"
      accent="var(--d3-type-crafts)"
      :state="courseState"
      :empty="rows.length === 0"
      :error="overview.error.value"
      @retry="overview.run"
    >
      <table v-stack class="ct" data-test="course-table">
        <caption class="visually-hidden">{{ t.stats.cards.coursesCaption }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.stats.cards.cols.course }}</th>
            <th v-if="showViews" scope="col">{{ t.stats.cards.cols.views }}</th>
            <th scope="col">{{ t.stats.cards.cols.applications }}</th>
            <th v-if="showViews" scope="col" class="num">{{ t.stats.cards.cols.rate }}</th>
            <th scope="col" class="num">{{ t.stats.cards.cols.accepted }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.courseId" data-test="course-row">
            <th scope="row" :data-label="t.stats.cards.cols.course">{{ r.name }}</th>
            <td v-if="showViews" :data-label="t.stats.cards.cols.views">
              <span class="mini"><span class="track" aria-hidden="true"><span class="fill" :style="{ width: pct(r.views ?? 0, maxViews) }" /></span><b class="n">{{ formatCount(r.views ?? 0) }}</b></span>
            </td>
            <td :data-label="t.stats.cards.cols.applications">
              <span class="mini"><span class="track" aria-hidden="true"><span class="fill apps" :style="{ width: pct(r.applications, maxApps) }" /></span><b class="n">{{ formatCount(r.applications) }}</b></span>
            </td>
            <td v-if="showViews" class="num" :data-label="t.stats.cards.cols.rate">{{ r.rate === null ? '–' : formatPercent(r.rate) }}</td>
            <td class="num" :data-label="t.stats.cards.cols.accepted"><b>{{ r.accepted === null ? '–' : formatCount(r.accepted) }}</b></td>
          </tr>
        </tbody>
      </table>
    </StatCard>

    <div class="grid3">
      <StatCard
        id="st-status"
        :title="t.stats.cards.statusTitle"
        :sub="t.stats.cards.statusSub"
        accent="var(--d3-type-sports)"
        :state="applications.state.value"
        :empty="statusSlices.length === 0"
        :error="applications.error.value"
        @retry="applications.run"
      >
        <DonutChart :slices="statusSlices" :label="t.stats.cards.statusTitle" :unit="t.stats.cards.statusUnit" />
        <p v-if="acceptance" class="foot" data-test="acceptance">{{ acceptance }}</p>
      </StatCard>
      <StatCard
        id="st-ages"
        :title="t.stats.cards.agesTitle"
        :sub="ageRows.length || !gradeRows.length ? t.stats.cards.agesSub : t.stats.cards.gradesSub"
        accent="var(--d3-type-art)"
        :state="who.state.value"
        :empty="ageEmpty"
        :error="who.error.value"
        @retry="who.run"
      >
        <BarList v-if="tellsSomething(ageRows)" :rows="ageRows" :label="t.stats.who.ages" class="art" />
        <BarList v-if="tellsSomething(gradeRows)" :rows="gradeRows" :label="t.stats.who.grades" class="art" />
        <p v-if="ageHidden" class="foot">{{ t.stats.privacyNote }}</p>
      </StatCard>
      <StatCard
        id="st-gender"
        :title="t.stats.cards.genderTitle"
        :sub="t.stats.cards.genderSub"
        accent="var(--d3-type-art)"
        :state="who.state.value"
        :empty="gender.length === 0"
        :error="who.error.value"
        @retry="who.run"
      >
        <DonutChart :slices="gender" :label="t.stats.cards.genderTitle" :unit="t.stats.cards.genderUnit" :size="130" />
      </StatCard>
    </div>

    <StatCard
      v-if="!demandHidden"
      id="st-demand"
      class="wide"
      :title="t.stats.cards.demandTitle"
      :sub="districtNames ? t.stats.cards.demandSub(districtNames) : t.stats.cards.demandSubAny"
      accent="var(--d3-type-education)"
      :state="demand.state.value"
      :empty="nothingToShow(branchRows)"
      :error="demand.error.value"
      @retry="demand.run"
    >
      <BarList :rows="branchRows" :label="t.stats.demand.branches" />
      <p v-if="accessibilityLine" class="foot" data-test="accessibility">{{ accessibilityLine }}</p>
    </StatCard>
  </div>
</template>

<style scoped>
/* The 2026-12-23 mock: chips and course on one row, four tiles, then cards two and three to a row on wide screens */
.filters { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s3) var(--s4); margin-bottom: var(--s5); }
.chips { display: flex; flex-wrap: wrap; gap: var(--s2); }
.chip { padding: var(--s2) var(--s4); border: 0; border-radius: var(--radius-pill); background: var(--field); color: var(--ink); font: inherit; font-size: var(--fs-small); font-weight: var(--fw-label); cursor: pointer; white-space: nowrap; }
.chip:hover { background: var(--field-hover); }
.chip.on { background: var(--d3-action); color: var(--on-primary); }
.filters .field { margin: 0; }
.filters select { min-width: var(--w-field-short); }

.tiles { list-style: none; margin: 0 0 var(--s4); padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(var(--w-bar-label), 1fr)); gap: var(--s3); }
.kpi { display: grid; gap: var(--s1); padding: var(--s4) var(--s5); border-radius: var(--d3-radius-card); }
.kpi .k { color: var(--muted); font-size: var(--fs-small); }
.kpi .v { font-size: calc(var(--fs-item) * 1.9); font-weight: 900; line-height: 1.15; font-variant-numeric: tabular-nums; }
.kpi .d { color: var(--d3-type-sports); font-size: var(--fs-small); font-weight: var(--fw-label); }
.kpi .d.down { color: var(--error); }

.grid2, .grid3 { display: grid; gap: var(--s4); margin-bottom: var(--s4); }
.grid2 { grid-template-columns: repeat(auto-fit, minmax(var(--w-field), 1fr)); }
.grid3 { grid-template-columns: repeat(auto-fit, minmax(var(--w-popup), 1fr)); }
.wide { margin-bottom: var(--s4); }

/* course table: rows on a raised band, the bars beside their numbers */
.ct { width: 100%; border-collapse: separate; border-spacing: 0 var(--s2); }
.ct th[scope='col'] { color: var(--faint); font-size: var(--fs-small); font-weight: var(--fw-label); text-align: start; padding: 0 var(--s3); }
.ct tbody th, .ct td { padding: var(--s2) var(--s3); background: var(--field); text-align: start; font-weight: var(--fw-regular); }
.ct tbody th { font-weight: var(--fw-label); color: var(--ink); border-radius: var(--radius) 0 0 var(--radius); }
.ct td:last-child { border-radius: 0 var(--radius) var(--radius) 0; }
.ct .num { text-align: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
.mini { display: flex; align-items: center; gap: var(--s2); min-width: var(--w-label-s); }
.mini .track { flex: 1; height: var(--s2); background: var(--surface); border-radius: var(--radius-pill); overflow: hidden; }
.mini .fill { display: block; height: 100%; background: var(--d3-type-education); border-radius: var(--radius-pill); }
.mini .fill.apps { background: var(--d3-type-music); }
.mini .n { min-width: 2.5em; text-align: end; font-variant-numeric: tabular-nums; }

.art :deep(.fill) { background: var(--d3-type-art); }
.foot { margin: var(--s4) 0 0; color: var(--muted); font-size: var(--fs-small); }
.stat-card :deep(.bars) + :deep(.bars) { margin-top: var(--s4); }
</style>
