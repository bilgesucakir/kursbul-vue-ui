<script setup lang="ts">
/**
 * Kurum › Üyelik (docs/tabs/panel-provider.md section 4): read only. The plan is bought and renewed in the app
 * (App Store / Google Play), never on the web, so there is no buy button here.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { providerApi } from '@/api/providers'
import type { Entitlement, Membership } from '@/api/types'
import PageHeader from '@/components/panel/PageHeader.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { formatDate } from '@/format'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { canManageTeam } from '@/panel/permissions'
import { planAccess, planLimit } from '@/panel/planAccess'
import { PLAN_FEATURES } from '@/panel/planFeatures'
import type { PlanValue } from '@/panel/planFeatures'
import { useProviderId } from '@/panel/useProviderId'

const pid = useProviderId()
const membership = ref<Membership | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)

async function load(): Promise<void> {
  if (!pid.value) return
  status.value = 'loading'
  try {
    membership.value = await providerApi.membership(pid.value)
    // The panel hides pages by plan; a plan bought or changed in the app shows here first, so the menu follows.
    planAccess.sync(pid.value, membership.value)
    status.value = 'ready'
  } catch (e) {
    loadError.value = errorMessage(e)
    status.value = 'error'
  }
}
onMounted(load)
watch(pid, load)

const planName = computed(() => {
  const m = membership.value
  if (!m) return ''
  if (m.state === 'NONE') return t.provider.membership.states.NONE ?? ''
  // The badge above it names the plan, so this line says what it is now (API doc 27; the same card as Android, owner 2026-12-26)
  return m.freeTrial ? t.provider.membership.freeMonth : stateName.value
})
/** The plan's name on its badge; none without a plan. */
const badge = computed(() => {
  const m = membership.value
  return m && m.state !== 'NONE' && m.planCode ? (t.provider.membership.planNames[m.planCode] ?? m.planCode) : ''
})
const isPro = computed(() => badge.value !== '' && membership.value?.planCode === 'PRO')
const stateName = computed(() => t.provider.membership.states[membership.value?.state ?? 'NONE'] ?? '')
/** The state row is left out when it would only repeat the plan row ("Ücretsiz dönem" twice, "Üyelik yok" twice). */
const showState = computed(() => stateName.value !== planName.value)
const endLine = computed(() => {
  const m = membership.value
  if (!m) return ''
  if (m.freeTrial && m.expiresAt) return t.provider.membership.freeUntil(formatDate(m.expiresAt))
  return m.expiresAt ? t.provider.membership.until(formatDate(m.expiresAt)) : ''
})
const renewLine = computed(() => {
  const m = membership.value
  if (!m || m.autoRenew === null || (m.state !== 'ACTIVE' && m.state !== 'GRACE')) return ''
  return m.autoRenew ? t.provider.membership.autoRenewOn : t.provider.membership.autoRenewOff
})
const sourceLine = computed(() => {
  const s = membership.value?.source
  return s ? (t.provider.membership.sources[s] ?? '') : ''
})
/** Before launch a limit is announced, not active: the numbers must not read like a limit that applies now. */
const usageText = (e: Entitlement): string =>
  membership.value?.enforce ? t.provider.membership.usage(e.used ?? 0, e.limit) : t.provider.membership.usagePreLaunch(e.used ?? 0, e.limit)

/** The three limits the page names; a missing entitlement is simply not listed. */
const limits = computed<{ label: string; e: Entitlement }[]>(() => {
  // Başlangıç: the numbers of the comparison table (planLimit), so Plan limitleri and the table never disagree,
  // also while an older API answers the Pro numbers before launch.
  const m = membership.value
  const starter = m?.planCode === 'STARTER' || m?.state === 'NONE'
  const list = (m?.entitlements ?? []).map((e) => {
    const own = starter ? planLimit(m, e.key) : null
    return own === null ? e : { ...e, limit: own }
  })
  const rows = [
    { key: 'MAX_MANAGERS', label: t.provider.membership.managers },
    { key: 'MAX_COURSES', label: t.provider.membership.courses },
    { key: 'MAX_LOCATIONS', label: t.provider.membership.locations },
  ]
  return rows.flatMap((r) => {
    const e = list.find((x) => x.key === r.key)
    return e ? [{ label: r.label, e }] : []
  })
})
/** The column to mark: only a running paid plan (the free period and "none" are not one of the two columns). */
const ownCode = computed(() => {
  const m = membership.value
  return m && (m.state === 'ACTIVE' || m.state === 'GRACE') ? m.planCode : ''
})
function valueText(v: PlanValue): string {
  const w = t.membership.values
  if (v === true) return t.membership.yes
  if (v === false) return t.membership.no
  if (v === 'onlyOwner') return w.onlyOwner
  return v.limit === null ? w.unlimited : w.upTo(v.limit)
}
const isOwner = computed(() => canManageTeam(currentProvider.role.value))
</script>

<template>
  <PageHeader :title="t.pages.panelMembership" />

  <SkeletonRows v-if="status === 'loading'" :rows="3" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
  <template v-else-if="membership">
    <section class="plan-card" :class="{ pro: isPro }" :aria-label="t.provider.membership.plan" data-test="plan-card">
      <p v-if="badge" class="plan-badge" data-test="plan-badge"><AppIcon v-if="isPro" name="sparkle" />{{ badge }}</p>
      <p v-else class="plan-label">{{ t.provider.membership.plan }}</p>
      <p class="plan-name" data-test="plan-name">{{ planName }}</p>
      <p v-if="showState" class="plan-state">{{ stateName }}</p>
      <p v-if="endLine" class="plan-end" data-test="plan-end">{{ endLine }}</p>
      <p v-if="renewLine" class="plan-more">{{ renewLine }}</p>
      <p v-if="sourceLine" class="plan-more">{{ sourceLine }}</p>
      <p v-if="membership.purchasedByYou" class="plan-more">{{ t.provider.membership.purchasedByYou }}</p>
    </section>

    <section v-if="limits.length" class="sec" aria-labelledby="allows-title">
      <h2 id="allows-title">{{ t.provider.membership.allows }}</h2>
      <ul class="limit-rows surface">
        <li v-for="l in limits" :key="l.e.key" class="row">
          <span>{{ l.label }}</span>
          <span class="muted">{{ usageText(l.e) }}</span>
        </li>
      </ul>
    </section>

    <section class="sec" aria-labelledby="compare-title">
      <h2 id="compare-title">{{ t.membership.compareTitle }}</h2>
      <div class="table-frame compare">
        <table class="rows table-lined" data-test="compare">
          <caption class="visually-hidden">{{ t.membership.compareLabel }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.membership.feature }}</th>
              <th scope="col" :class="['starter-col', { own: ownCode === 'STARTER' }]"><span class="plan-name">{{ t.provider.membership.planNames.STARTER }}</span><span v-if="ownCode === 'STARTER'" class="mine"> · {{ t.membership.yourPlan }}</span></th>
              <th scope="col" :class="['pro-col', { own: ownCode === 'PRO' }]"><span class="plan-name">{{ t.provider.membership.planNames.PRO }}</span><span v-if="ownCode === 'PRO'" class="mine"> · {{ t.membership.yourPlan }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in PLAN_FEATURES" :key="f.key" data-test="compare-row">
              <th scope="row" class="feat">{{ t.membership.features[f.key] }}</th>
              <td :class="['starter-col', { off: f.starter === false, yes: f.starter === true, own: ownCode === 'STARTER' }]"><span class="v">{{ valueText(f.starter) }}</span></td>
              <td :class="['pro-col', { off: f.pro === false, yes: f.pro === true, own: ownCode === 'PRO' }]"><span class="v">{{ valueText(f.pro) }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="sec" aria-labelledby="where-title">
      <h2 id="where-title">{{ t.membership.buyTitle }}</h2>
      <p data-test="buy-text">{{ t.membership.buyText }}</p>
      <p v-if="!isOwner" class="muted">{{ t.provider.membership.ownerNote }}</p>
    </section>
  </template>
</template>

<style scoped>
/* The plan, the same card as Android (owner 2026-12-26): Profesyonel a full blue card with a yellow badge, Başlangıç a plain card with a quiet badge; the end date is its own clear line */
.plan-card { background: var(--surface); border-radius: var(--d3-radius-card); padding: var(--s4) var(--s5); }
.plan-card.pro { background: var(--d3-action); color: var(--d3-on-action); }
.plan-card p { margin: 0; }
.plan-card .plan-badge { display: inline-flex; align-items: center; gap: var(--s1); margin-bottom: var(--s1); padding: var(--s1) var(--s3); border-radius: var(--radius-pill); background: var(--d3-field); color: var(--ink); font-weight: var(--fw-strong); }
.plan-card.pro .plan-badge { background: var(--d3-type-music); color: var(--d3-on-type); }
.plan-label { color: var(--primary-text); font-size: var(--fs-small); font-weight: var(--fw-label); }
.plan-name { margin-top: var(--s0); font-size: var(--fs-title); font-weight: var(--fw-title); line-height: 1.2; }
.plan-state { margin-top: var(--s2); }
.plan-end { margin-top: var(--s2); font-size: var(--fs-text); font-weight: var(--fw-label); }
.plan-more { margin-top: var(--s2); color: var(--muted); }
.plan-card.pro .plan-more { color: color-mix(in srgb, var(--d3-on-action) 85%, var(--d3-action)); }
.plan-card { margin-bottom: var(--s5); }
.sec { margin-bottom: var(--s5); }
.sec h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s2); font-size: var(--fs-item); }
.sec h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--d3-type-education); }
.sec:last-child { margin-bottom: 0; }
.compare th.feat { font-weight: normal; font-size: inherit; color: var(--ink); white-space: normal; }
.off { color: var(--muted); }
/* The plan you are on is marked blue: its column is tinted and its name is blue; the other plan stays plain and quiet */
.starter-col { color: var(--muted); }
.compare th.pro-col { font-weight: var(--fw-strong); }
.compare th.own { color: var(--primary-text); font-weight: var(--fw-strong); }
.compare .own { background: var(--primary-soft); }
/* The tinted column is one straight block: the shared table rule rounds the first and last cell of every row, so undo it here and round only the two ends of the column */
.compare :is(th, td):is(:first-child, :last-child) { border-radius: 0; }
.compare thead th.own { border-start-start-radius: var(--radius); border-start-end-radius: var(--radius); }
.compare tbody tr:last-child td.own { border-end-start-radius: var(--radius); border-end-end-radius: var(--radius); }
.compare tbody tr:hover td.own { background: var(--primary-soft); }
.compare td.pro-col.off { color: var(--muted); }
.mine { color: var(--primary-text); }
/* Colour (owner, 2026-12-20): plan names as small pills (Başlangıç sky, Profesyonel blue), "Var" as a green pill, "Yok" muted with a dash-like soft pill */
.compare .plan-name { display: inline-flex; align-items: center; padding: 0 var(--s3); min-height: var(--s5); border-radius: var(--radius-pill); font-weight: var(--fw-strong); }
.compare th.starter-col .plan-name { background: var(--d3-type-education); color: var(--d3-on-type); }
.compare th.pro-col .plan-name { background: var(--d3-action); color: var(--d3-on-action); }
.compare td .v { display: inline-flex; align-items: center; padding: 0 var(--s3); min-height: var(--s5); border-radius: var(--radius-pill); }
.compare td.yes .v { background: var(--d3-type-sports); color: var(--d3-on-type); font-weight: var(--fw-strong); }
.compare td.off .v { background: var(--field); color: var(--muted); }
.compare td:not(.yes):not(.off) .v { color: var(--ink); font-weight: var(--fw-strong); padding-inline: 0; }
.limit-rows { list-style: none; margin: 0; padding: var(--s2); }
.row { display: flex; justify-content: space-between; gap: var(--s4); padding: var(--s3); border-radius: var(--radius); }
.row:hover { background: var(--sunk); }
</style>
