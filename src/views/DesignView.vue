<script setup lang="ts">
/** The parts page for the owner to review (development builds only). Every shared component with sample content. */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
import DateField from '@/components/ui/DateField.vue'
import DateRangeField from '@/components/ui/DateRangeField.vue'
import TimeField from '@/components/ui/TimeField.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import PageMessage from '@/components/ui/PageMessage.vue'
import PagerNav from '@/components/ui/PagerNav.vue'
import SkeletonRows from '@/components/ui/SkeletonRows.vue'
import StatusText from '@/components/ui/StatusText.vue'
import TabNav from '@/components/ui/TabNav.vue'
import { errorMessage, t } from '@/i18n'

const route = useRoute()

const icons: IconName[] = [
  'search', 'map-pin', 'phone', 'bookmark', 'bookmark-filled', 'menu', 'close', 'chevron-down',
  'chevron-right', 'check', 'clock', 'x-circle', 'external', 'user', 'calendar', 'circle-dot',
]

const day = ref('')
const range = ref({ from: '', to: '' })
const startTime = ref('16:30')
const endTime = ref('')
const picked = ref<string[]>([t.design.chipItems[0] ?? ''])
const view = ref<'list' | 'map'>('list')
function toggleChip(name: string): void {
  picked.value = picked.value.includes(name) ? picked.value.filter((n) => n !== name) : [...picked.value, name]
}

const dialogOpen = ref(false)
const lastAction = ref('')

const tab = computed(() => (typeof route.query.tab === 'string' ? route.query.tab : 'a'))
const tabs = computed(() => [
  { to: { path: '/design', query: { tab: 'a' } }, label: t.design.tabA, current: tab.value === 'a' },
  { to: { path: '/design', query: { tab: 'b' } }, label: t.design.tabB, current: tab.value === 'b' },
  { to: { path: '/design', query: { tab: 'c' } }, label: t.design.tabC, current: tab.value === 'c' },
])

function confirmed(): void {
  dialogOpen.value = false
  lastAction.value = t.design.confirmed
}
function cancelled(): void {
  dialogOpen.value = false
  lastAction.value = t.design.cancelled
}
</script>

<template>
  <h1>{{ t.design.title }}</h1>
  <p>{{ t.design.intro }}</p>

  <section class="part">
    <h2>{{ t.design.buttons }}</h2>
    <div class="btn-row">
      <button type="button" class="btn">{{ t.design.primary }}</button>
      <button type="button" class="btn secondary">{{ t.design.secondary }}</button>
      <button type="button" class="btn quiet">{{ t.design.quiet }}</button>
      <button type="button" class="btn danger">{{ t.design.danger }}</button>
      <button type="button" class="btn secondary small">{{ t.design.small }}</button>
      <button type="button" class="btn" disabled>{{ t.design.disabled }}</button>
      <button type="button" class="btn" disabled>{{ t.design.working }}</button>
    </div>
    <p class="narrow"><button type="button" class="btn block">{{ t.design.block }}</button></p>
  </section>

  <section class="part narrow">
    <h2>{{ t.design.fields }}</h2>
    <FormField :label="t.design.fieldName" :hint="t.design.fieldNameHint" v-slot="f">
      <input :id="f.id" type="text" :value="t.design.fieldNameValue" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
    <FormField :label="t.design.fieldType" optional v-slot="f">
      <select :id="f.id" :aria-describedby="f.describedby" :aria-invalid="f.invalid">
        <option v-for="o in t.design.fieldTypeOptions" :key="o">{{ o }}</option>
      </select>
    </FormField>
    <FormField :label="t.design.fieldNote" :error="t.design.fieldNoteError" v-slot="f">
      <textarea :id="f.id" :aria-describedby="f.describedby" :aria-invalid="f.invalid" />
    </FormField>
  </section>

  <section class="part">
    <h2>{{ t.design.pickers }}</h2>
    <div class="field-row">
      <FormField :label="t.design.pickDate" v-slot="f">
        <DateField v-model="day" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
      </FormField>
      <FormField :label="t.design.pickRange" v-slot="f">
        <DateRangeField v-model="range" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
      </FormField>
      <FormField :label="t.design.pickTime" v-slot="f">
        <TimeField v-model="startTime" :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
      </FormField>
      <FormField :label="t.design.pickTimeClearable" v-slot="f">
        <TimeField v-model="endTime" clearable :id="f.id" :invalid="!!f.invalid" :describedby="f.describedby" />
      </FormField>
    </div>
  </section>

  <section class="part">
    <h2>{{ t.design.choices }}</h2>
    <div class="chips">
      <button v-for="c in t.design.chipItems" :key="c" type="button" class="chip" :aria-pressed="picked.includes(c)" @click="toggleChip(c)">{{ c }}</button>
    </div>
    <p>
      <span class="seg">
        <button type="button" :aria-pressed="view === 'list'" @click="view = 'list'">{{ t.design.segItems[0] }}</button>
        <button type="button" :aria-pressed="view === 'map'" @click="view = 'map'">{{ t.design.segItems[1] }}</button>
      </span>
    </p>
  </section>

  <section class="part">
    <h2>{{ t.design.sideBySide }}</h2>
    <div class="field-row">
      <FormField :label="t.design.priceLabel" width="money" v-slot="f">
        <input :id="f.id" type="text" inputmode="decimal" value="1.200" :aria-invalid="f.invalid" />
      </FormField>
      <FormField :label="t.design.startLabel" width="time" v-slot="f">
        <input :id="f.id" type="text" value="16:30" :aria-invalid="f.invalid" />
      </FormField>
    </div>
    <fieldset class="group">
      <legend>{{ t.design.ageRange }}</legend>
      <div class="pair">
        <input type="number" :aria-label="t.design.ageFrom" value="7" class="w-num" />
        <span class="dash" aria-hidden="true">–</span>
        <input type="number" :aria-label="t.design.ageTo" value="12" class="w-num" />
      </div>
    </fieldset>
  </section>

  <section class="part">
    <h2>{{ t.design.pills }}</h2>
    <p class="btn-row">
      <span class="pill ok"><span class="dot" aria-hidden="true" />{{ t.design.pillOk }}</span>
      <span class="pill warn"><span class="dot" aria-hidden="true" />{{ t.design.pillWarn }}</span>
      <span class="pill bad"><span class="dot" aria-hidden="true" />{{ t.design.pillBad }}</span>
      <span class="pill"><span class="dot" aria-hidden="true" />{{ t.design.pillNeutral }}</span>
      <span class="pill info"><span class="dot" aria-hidden="true" />{{ t.design.pillInfo }}</span>
    </p>
  </section>

  <section class="part">
    <h2>{{ t.design.table }}</h2>
    <div class="table-frame">
      <table class="rows">
        <thead>
          <tr>
            <th scope="col">{{ t.design.colStudent }}</th>
            <th scope="col">{{ t.design.colCourse }}</th>
            <th scope="col" class="num">{{ t.design.colAmount }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(student, i) in t.design.rowStudents" :key="student">
            <td>{{ student }}</td>
            <td>{{ t.design.rowCourses[i] }}</td>
            <td class="num">{{ t.design.rowAmounts[i] }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="part">
    <h2>{{ t.design.messages }}</h2>
    <PageMessage kind="info" :message="t.design.messageInfo" />
    <PageMessage kind="success" :message="t.design.messageSuccess" />
    <PageMessage kind="error" :message="t.design.messageError" />
    <PageMessage kind="warning" :message="t.design.messageWarning" />
  </section>

  <section class="part">
    <h2>{{ t.design.statuses }}</h2>
    <p class="btn-row">
      <StatusText kind="new" />
      <StatusText kind="waiting" />
      <StatusText kind="accepted" />
      <StatusText kind="rejected" />
    </p>
  </section>

  <section class="part">
    <h2>{{ t.design.icons }}</h2>
    <ul class="icons">
      <li v-for="name in icons" :key="name"><AppIcon :name="name" :label="name" /> <span>{{ name }}</span></li>
    </ul>
  </section>

  <section class="part">
    <h2>{{ t.design.tabs }}</h2>
    <TabNav :items="tabs" :label="t.design.tabs" />
  </section>

  <section class="part">
    <h2>{{ t.design.pager }}</h2>
    <PagerNav :total-pages="12" />
  </section>

  <section class="part">
    <h2>{{ t.design.skeleton }}</h2>
    <SkeletonRows :rows="3" photo />
  </section>

  <section class="part">
    <h2>{{ t.design.empty }}</h2>
    <EmptyState :title="t.design.emptyTitle" :text="t.design.emptyText" :level="3">
      <RouterLink to="/courses" class="btn secondary">{{ t.design.emptyAction }}</RouterLink>
    </EmptyState>
  </section>

  <section class="part">
    <h2>{{ t.design.error }}</h2>
    <ErrorState :message="errorMessage(null)" @retry="lastAction = t.ui.retry" />
  </section>

  <section class="part">
    <h2>{{ t.design.dialogSection }}</h2>
    <button type="button" class="btn danger" @click="dialogOpen = true">{{ t.design.dialogOpen }}</button>
    <p>{{ t.design.lastAction }}{{ lastAction }}</p>
    <ConfirmDialog
      :open="dialogOpen"
      :title="t.design.dialogTitle"
      :text="t.design.dialogText"
      @confirm="confirmed"
      @cancel="cancelled"
    />
  </section>
</template>

<style scoped>
.part { margin-block: var(--s6); }
.narrow { max-width: var(--w-form); }
.group { border: 0; padding: 0; margin: var(--s4) 0 0; }
.group legend { font-weight: var(--fw-label); padding: 0; margin-bottom: var(--s1); }
.w-num { width: var(--w-field-num); }
.num { text-align: right; }
th.num { text-align: right; }
.icons { display: flex; flex-wrap: wrap; gap: var(--s3) var(--s5); list-style: none; margin: 0; padding: 0; }
.icons li { display: inline-flex; align-items: center; gap: var(--s2); }
</style>
