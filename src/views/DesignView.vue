<script setup lang="ts">
/** The parts page for the owner to review (development builds only). Every shared component with sample content. */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import type { IconName } from '@/components/ui/AppIcon.vue'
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
.icons { display: flex; flex-wrap: wrap; gap: var(--s3) var(--s5); list-style: none; margin: 0; padding: 0; }
.icons li { display: inline-flex; align-items: center; gap: var(--s2); }
</style>
