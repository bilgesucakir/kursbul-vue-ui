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
const isOwner = computed(() => canManageTeam(currentProvider.role.value))
</script>

<template>
  <PageHeader :title="t.pages.panelMembership" />

  <SkeletonRows v-if="status === 'loading'" :rows="3" />
  <ErrorState v-else-if="status === 'error'" :message="loadError" @retry="load" />
  <template v-else-if="membership">
    <p v-if="!membership.enforce" class="alert info" data-test="pre-launch">{{ t.provider.membership.preLaunch }}</p>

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

    <section v-if="limits.length" aria-labelledby="allows-title">
      <h2 id="allows-title">{{ t.provider.membership.allows }}</h2>
      <ul class="rows">
        <li v-for="l in limits" :key="l.e.key" class="row">
          <span>{{ l.label }}</span>
          <span class="muted">{{ usageText(l.e) }}</span>
        </li>
      </ul>
    </section>

    <section aria-labelledby="where-title">
      <h2 id="where-title">{{ t.provider.membership.whereTitle }}</h2>
      <p>{{ t.provider.membership.whereText }}</p>
      <p v-if="!isOwner" class="muted">{{ t.provider.membership.ownerNote }}</p>
    </section>
  </template>
</template>

<style scoped>
.facts { display: grid; gap: var(--s3); margin: 0 0 var(--s4); }
.facts div { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); }
.facts dt { min-width: 8rem; color: var(--muted); }
.facts dd { margin: 0; font-weight: 700; }
.rows { list-style: none; margin: 0 0 var(--s4); padding: 0; border-top: 1px solid var(--line); max-width: var(--w-form); }
.row { display: flex; justify-content: space-between; gap: var(--s4); padding: var(--s3) 0; border-bottom: 1px solid var(--line); }
</style>
