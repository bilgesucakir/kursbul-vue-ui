<script setup lang="ts">
/**
 * The Malzeme section of the student page (API doc 34): "Şu an elinde: n adet", the loans that are still open with Geri al (back to this
 * page afterwards), and the closed ones below (returned or given for good), ten at a time with "Daha fazla göster" (the page already uses
 * `?page=` for the aidat history). Giving equipment starts from the Malzeme page, because it is chosen per item. A read, open on every plan;
 * Geri al needs the plan feature EQUIPMENT.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentLoan } from '@/api/types'
import ErrorState from '@/components/ui/ErrorState.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { totalPagesOf } from '@/panel/equipmentForm'
import { useEquipmentPlan } from '@/panel/studentPlan'

const PAST_SIZE = 10

const props = defineProps<{ providerId: string; studentId: string }>()
const plan = useEquipmentPlan()
const canWrite = computed(() => plan.canWrite.value)

const open = ref<EquipmentLoan[]>([])
const held = ref(0)
const past = ref<EquipmentLoan[]>([])
const pastPage = ref(0)
const pastPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
const moreBusy = ref(false)
let token = 0

async function load(): Promise<void> {
  if (!props.providerId || !props.studentId) return
  const mine = ++token
  state.value = 'loading'
  try {
    const [o, p] = await Promise.all([
      equipmentApi.studentEquipment(props.providerId, props.studentId, { status: 'OPEN', size: 100 }),
      equipmentApi.studentEquipment(props.providerId, props.studentId, { status: 'CLOSED', page: 0, size: PAST_SIZE }),
    ])
    if (mine !== token) return
    open.value = o.loans.items
    held.value = o.heldNowQuantity
    past.value = p.loans.items
    pastPage.value = 0
    pastPages.value = totalPagesOf(p.loans)
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(load)
watch([() => props.providerId, () => props.studentId], load)

async function more(): Promise<void> {
  if (moreBusy.value) return
  moreBusy.value = true
  try {
    const next = pastPage.value + 1
    const res = await equipmentApi.studentEquipment(props.providerId, props.studentId, { status: 'CLOSED', page: next, size: PAST_SIZE })
    past.value = [...past.value, ...res.loans.items]
    pastPage.value = next
    pastPages.value = totalPagesOf(res.loans)
  } catch (e) {
    loadError.value = errorMessage(e)
    state.value = 'error'
  } finally {
    moreBusy.value = false
  }
}

const hasMore = computed(() => pastPage.value + 1 < pastPages.value)
const empty = computed(() => open.value.length === 0 && past.value.length === 0)
const itemPath = (l: EquipmentLoan) => `/panel/equipment/${encodeURIComponent(l.itemId)}`
const returnTo = (l: EquipmentLoan) => ({ path: `${itemPath(l)}/loans/${encodeURIComponent(l.id)}/return`, query: { from: `/panel/students/${encodeURIComponent(props.studentId)}` } })
const closedKind = (l: EquipmentLoan) => (l.status === 'GIVEN_AWAY' ? 'loanGivenAway' : 'loanReturned')
</script>

<template>
  <section aria-labelledby="stu-equipment" class="block" data-test="equipment">
    <h2 id="stu-equipment">{{ t.equipment.title }}</h2>
    <div class="surface">
      <SkeletonRows v-if="state === 'loading'" :rows="2" />
      <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
      <template v-else>
        <p class="held" data-test="held">{{ t.equipment.student.heldNow(held) }}</p>
        <p v-if="empty" class="muted" data-test="none">{{ t.equipment.student.none }}</p>

        <template v-if="open.length">
          <h3>{{ t.equipment.student.openTitle }}</h3>
          <ul class="rows" :aria-label="t.equipment.student.openLabel" data-test="open">
            <li v-for="l in open" :key="l.id" :data-test="`open-${l.id}`">
              <div class="line">
                <span :class="['tdot', l.overdue ? 'tone-bad' : 'tone-eq']" aria-hidden="true"></span>
                <RouterLink :to="itemPath(l)" class="what">{{ l.itemName }}</RouterLink>
                <span class="qty">{{ t.equipment.student.outstanding(l.outstandingQuantity) }}</span>
                <StatusText :kind="l.overdue ? 'overdue' : 'loanOpen'" />
              </div>
              <p class="meta muted">
                <span>{{ t.equipment.student.givenOn(formatDay(l.givenOn)) }}</span>
                <span v-if="l.expectedBackOn">{{ t.equipment.student.expected(formatDay(l.expectedBackOn)) }}</span>
              </p>
              <RouterLink v-if="canWrite" :to="returnTo(l)" class="btn secondary" :aria-label="t.equipment.student.takeBackFor(l.itemName)" data-test="take-back"><AppIcon name="leave" />{{ t.equipment.student.takeBack }}</RouterLink>
            </li>
          </ul>
        </template>

        <template v-if="past.length">
          <h3>{{ t.equipment.student.pastTitle }}</h3>
          <ul class="rows" :aria-label="t.equipment.student.pastLabel" data-test="past">
            <li v-for="l in past" :key="l.id" :data-test="`past-${l.id}`">
              <div class="line">
                <span class="tdot tone-ok" aria-hidden="true"></span>
                <RouterLink :to="itemPath(l)" class="what">{{ l.itemName }}</RouterLink>
                <span class="qty">{{ t.equipment.quantityUnit(l.quantity) }}</span>
                <StatusText :kind="closedKind(l)" />
              </div>
              <p class="meta muted">
                <span>{{ t.equipment.student.givenOn(formatDay(l.givenOn)) }}</span>
                <span v-if="l.returnedOn">{{ t.equipment.student.returnedOn(formatDay(l.returnedOn)) }}</span>
              </p>
            </li>
          </ul>
          <button v-if="hasMore" type="button" class="btn secondary" :disabled="moreBusy" data-test="more" @click="more">{{ moreBusy ? t.equipment.student.loading : t.equipment.student.more }}</button>
        </template>

        <p class="list-link">
          {{ t.equipment.student.listText }}
          <RouterLink to="/panel/equipment" data-test="to-list">{{ t.equipment.student.listLink }}</RouterLink>
        </p>
      </template>
    </div>
  </section>
</template>

<style scoped>
.block { margin-bottom: var(--s4); }
.block { --accent: var(--d3-type-crafts); }
.block h2 { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s3); font-size: var(--fs-item); }
.block h2::before { content: ''; flex: none; width: var(--s3); height: var(--s3); border-radius: 50%; background: var(--accent); } /* a small dot in the section's type colour */
.block h3 { font-size: var(--fs-small); margin: var(--s4) 0 var(--s2); color: var(--muted); }
.held { margin: 0 0 var(--s2); font-weight: var(--fw-strong); }
.rows { margin: 0 0 var(--s3); }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s1) var(--s4); }
.what { font-weight: var(--fw-label); overflow-wrap: anywhere; }
.qty { font-weight: var(--fw-label); }
.meta { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); margin: var(--s1) 0 var(--s2); }
.list-link { margin: var(--s4) 0 0; }
</style>
