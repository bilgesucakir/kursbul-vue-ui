<script setup lang="ts">
/**
 * Kurum › Üyelik (docs/tabs/panel-provider.md section 4): read only. The plan is bought and renewed in the app
 * (App Store / Google Play), never on the web, so there is no buy button here.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { providerApi } from '@/api/providers'
import type { Entitlement, Membership } from '@/api/types'
import PageHeader from '@/components/panel/PageHeader.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { formatDate } from '@/format'
import { errorMessage, t } from '@/i18n'
import { currentProvider } from '@/panel/currentProvider'
import { canManageTeam } from '@/panel/permissions'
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
  if (m.state === 'FREE_PERIOD') return t.provider.membership.planNames.FREE_PERIOD ?? ''
  if (m.state === 'NONE') return t.provider.membership.states.NONE ?? ''
  return t.provider.membership.planNames[m.planCode] ?? m.planCode
})
const stateName = computed(() => t.provider.membership.states[membership.value?.state ?? 'NONE'] ?? '')
/** The state row is left out when it would only repeat the plan row ("Ücretsiz dönem" twice, "Üyelik yok" twice). */
const showState = computed(() => stateName.value !== planName.value)
const endLine = computed(() => {
  const m = membership.value
  if (!m) return ''
  if (m.state === 'FREE_PERIOD' && m.freePeriodEndsAt) return t.provider.membership.freeUntil(formatDate(m.freePeriodEndsAt))
  return m.expiresAt ? t.provider.membership.until(formatDate(m.expiresAt)) : ''
})
const renewLine = computed(() => {
  const m = membership.value
  if (!m || m.autoRenew === null || (m.state !== 'ACTIVE' && m.state !== 'GRACE')) return ''
  return m.autoRenew ? t.provider.membership.autoRenewOn : t.provider.membership.autoRenewOff
})
// The free period's own description would only restate the plan name, so only the stores are named.
const sourceLine = computed(() => {
  const s = membership.value?.source
  return s && s !== 'FREE_PERIOD' ? (t.provider.membership.sources[s] ?? '') : ''
})
/** Before launch a limit is announced, not active: the numbers must not read like a limit that applies now. */
const usageText = (e: Entitlement): string =>
  membership.value?.enforce ? t.provider.membership.usage(e.used ?? 0, e.limit) : t.provider.membership.usagePreLaunch(e.used ?? 0, e.limit)

/** The three limits the page names; a missing entitlement is simply not listed. */
const limits = computed<{ label: string; e: Entitlement }[]>(() => {
  const list = membership.value?.entitlements ?? []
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
const isFree = computed(() => membership.value?.state === 'FREE_PERIOD')
function valueText(v: PlanValue): string {
  const w = t.membership.values
  if (v === true) return t.membership.yes
  if (v === false) return t.membership.no
  if (v === 'onlyOwner') return w.onlyOwner
  if (v === 'several') return w.several
  return v.limit === null ? w.unlimited : w.upTo(v.limit)
}
const isOwner = computed(() => canManageTeam(currentProvider.role.value))
</script>

<template>
  <PageHeader :title="t.pages.panelMembership" />

  <SkeletonRows v-if="status === 'loading'" :rows="3" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
  <template v-else-if="membership">
    <p v-if="!membership.enforce" class="alert info" data-test="pre-launch">{{ t.membership.preLaunch }}</p>

    <div class="surface plan">
    <dl class="facts">
      <div>
        <dt>{{ t.provider.membership.plan }}</dt>
        <dd>{{ planName }}</dd>
      </div>
      <div v-if="showState">
        <dt>{{ t.provider.membership.state }}</dt>
        <dd>{{ stateName }}</dd>
      </div>
    </dl>
    <p v-if="endLine">{{ endLine }}</p>
    <p v-if="renewLine">{{ renewLine }}</p>
    <p v-if="sourceLine">{{ sourceLine }}</p>
    <p v-if="membership.purchasedByYou">{{ t.provider.membership.purchasedByYou }}</p>
    </div>

    <section v-if="limits.length" class="sec" aria-labelledby="allows-title">
      <h2 id="allows-title">{{ t.provider.membership.allows }}</h2>
      <ul class="rows surface">
        <li v-for="l in limits" :key="l.e.key" class="row">
          <span>{{ l.label }}</span>
          <span class="muted">{{ usageText(l.e) }}</span>
        </li>
      </ul>
    </section>

    <section class="sec" aria-labelledby="compare-title">
      <h2 id="compare-title">{{ t.membership.compareTitle }}</h2>
      <p v-if="isFree" class="muted" data-test="free-note">{{ t.membership.freeNote }}</p>
      <div class="table-frame compare">
        <table class="rows" data-test="compare">
          <caption class="visually-hidden">{{ t.membership.compareLabel }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.membership.feature }}</th>
              <th scope="col" :class="{ own: ownCode === 'STARTER' }">{{ t.provider.membership.planNames.STARTER }}<span v-if="ownCode === 'STARTER'" class="mine"> · {{ t.membership.yourPlan }}</span></th>
              <th scope="col" :class="{ own: ownCode === 'PRO' }">{{ t.provider.membership.planNames.PRO }}<span v-if="ownCode === 'PRO'" class="mine"> · {{ t.membership.yourPlan }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in PLAN_FEATURES" :key="f.key" data-test="compare-row">
              <th scope="row" class="feat">{{ t.membership.features[f.key] }}</th>
              <td :class="{ off: f.starter === false }">{{ valueText(f.starter) }}</td>
              <td :class="{ off: f.pro === false }">{{ valueText(f.pro) }}</td>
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
.plan { max-width: var(--w-form); }
.plan p { margin: var(--s2) 0 0; }
.facts { display: flex; flex-wrap: wrap; gap: var(--s3) var(--s7); margin: 0; }
.facts dt { color: var(--muted); font-size: var(--fs-small); }
.facts dd { margin: 0; font-size: 1.5rem; font-weight: var(--fw-strong); }
.sec { margin-top: var(--s5); }
.compare { max-width: var(--w-text); }
.feat { font-weight: normal; text-align: left; }
.off { color: var(--muted); }
.own, .mine { color: var(--primary-text); }
.rows { list-style: none; margin: 0 0 var(--s4); padding: var(--s2); max-width: var(--w-form); }
.row { display: flex; justify-content: space-between; gap: var(--s4); padding: var(--s3); border-radius: var(--radius); }
.row:hover { background: var(--sunk); }
</style>
