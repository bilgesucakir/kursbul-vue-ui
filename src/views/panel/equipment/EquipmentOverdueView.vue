<script setup lang="ts">
/**
 * Geciken iadeler (`/panel/equipment/overdue`, API doc 34): the open returnable loans whose expected-back day is before today, paged
 * (`?page=`). Each row has the student, the item, what is still out, the expected day and Geri al. A read, open on every plan; Geri al
 * needs EQUIPMENT.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { vStack } from '@/components/ui/stack'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { equipmentApi } from '@/api/equipment'
import type { EquipmentLoan } from '@/api/types'
import NoticeBar from '@/components/panel/NoticeBar.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import { useNotice } from '@/composables/useNotice'
import { usePage } from '@/composables/usePage'
import { formatDay } from '@/format'
import { errorMessage, t } from '@/i18n'
import { studentFullName, totalPagesOf } from '@/panel/equipmentForm'
import { equipmentFlashText, takeEquipmentFlash } from '@/panel/equipmentFlash'
import { useEquipmentPlan } from '@/panel/studentPlan'
import { useProviderId } from '@/panel/useProviderId'

const SIZE = 20

const route = useRoute()
const pid = useProviderId()
const page = usePage()
const plan = useEquipmentPlan()
const { notice, show } = useNotice()
const flash = takeEquipmentFlash()
if (flash) show('success', equipmentFlashText(flash))

const items = ref<EquipmentLoan[]>([])
const totalPages = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')
const loadError = ref<string | null>(null)
let token = 0

async function load(): Promise<void> {
  const id = pid.value
  if (!id) return
  const mine = ++token
  state.value = 'loading'
  try {
    const res = await equipmentApi.overdue(id, { page: page.value - 1, size: SIZE })
    if (mine !== token) return
    items.value = res.items
    totalPages.value = totalPagesOf(res)
    state.value = 'ready'
  } catch (e) {
    if (mine !== token) return
    loadError.value = errorMessage(e)
    state.value = 'error'
  }
}
onMounted(() => void load())
watch([pid, page], () => void load())

const student = (l: EquipmentLoan) => studentFullName(l.firstName, l.lastName) || t.equipment.unnamedStudent
const itemPath = (l: EquipmentLoan) => `/panel/equipment/${encodeURIComponent(l.itemId)}`
const returnTo = (l: EquipmentLoan) => ({ path: `${itemPath(l)}/loans/${encodeURIComponent(l.id)}/return`, query: { from: route.fullPath } })
const canWrite = computed(() => plan.canWrite.value)
</script>

<template>
  <header class="head">
    <p class="back"><RouterLink to="/panel/equipment">{{ t.equipment.backToList }}</RouterLink></p>
    <h1>{{ t.equipment.overdue.title }}</h1>
  </header>
  <NoticeBar :notice="notice" />

  <SkeletonRows v-if="state === 'loading'" :rows="3" />
  <ErrorState v-else-if="state === 'error'" :message="loadError" @retry="load" />
  <p v-else-if="items.length === 0" class="empty muted" data-test="empty">{{ t.equipment.overdue.empty }}</p>
  <template v-else>
    <div class="table-frame">
    <table v-stack class="rows" data-test="overdue">
      <caption class="visually-hidden">{{ t.equipment.overdue.label }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ t.equipment.overdue.cols.student }}</th>
          <th scope="col">{{ t.equipment.overdue.cols.item }}</th>
          <th scope="col" class="num">{{ t.equipment.overdue.cols.quantity }}</th>
          <th scope="col">{{ t.equipment.overdue.cols.expected }}</th>
          <th v-if="canWrite" scope="col">{{ t.equipment.overdue.cols.action }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="l in items" :key="l.id" :data-test="`loan-${l.id}`">
          <td class="name"><RouterLink :to="`/panel/students/${encodeURIComponent(l.studentId)}`" class="link">{{ student(l) }}</RouterLink></td>
          <td :data-label="t.equipment.overdue.cols.item" class="name"><RouterLink :to="itemPath(l)">{{ l.itemName }}</RouterLink></td>
          <td class="num" :data-label="t.equipment.overdue.cols.quantity">{{ l.outstandingQuantity }}</td>
          <td :data-label="t.equipment.overdue.cols.expected">
            <span v-if="l.expectedBackOn" class="pill bad"><span class="dot" aria-hidden="true" />{{ formatDay(l.expectedBackOn) }}</span>
            <template v-else>{{ t.equipment.item.noExpected }}</template>
          </td>
          <td v-if="canWrite">
            <RouterLink :to="returnTo(l)" class="btn secondary" :aria-label="t.equipment.student.takeBackFor(student(l))" data-test="take-back"><AppIcon name="leave" />{{ t.equipment.list.takeBack }}</RouterLink>
          </td>
        </tr>
      </tbody>
    </table>
    </div>
    <PagerNav :total-pages="totalPages" />
  </template>
</template>

<style scoped>
.head { margin-bottom: var(--s2); }
.head .back { margin: 0 0 var(--s2); }
.head h1 { margin: 0; }
.empty { margin: var(--s5) 0; }
.table-frame { margin-bottom: var(--s3); }
.rows td { white-space: nowrap; }
.rows th.num { text-align: end; }
.num { text-align: end; font-variant-numeric: tabular-nums; }
.name { min-width: 0; }
.link { font-weight: var(--fw-label); }
@media (max-width: 599px) {
  .rows thead { display: none; }
  .rows, .rows tbody, .rows tr, .rows td { display: block; }
  .rows tr { padding: var(--s3) 0; }
  .rows td { padding: var(--s1) var(--s3); white-space: normal; }
  .rows td.num { text-align: start; }
  .rows td[data-label]::before { content: attr(data-label) ': '; color: var(--muted); font-size: var(--fs-small); }
}
</style>
