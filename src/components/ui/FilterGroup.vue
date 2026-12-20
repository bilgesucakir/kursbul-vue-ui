<script setup lang="ts">
/**
 * Pattern "Filter group" (DESIGN.md 5): a closed line with the group's name and, at its right, the current choice ("Spor, Müzik", or "Fark etmez");
 * it opens in place. A native <details>, so the keyboard and screen readers work without script. The look is in main.css (`.fgroup`).
 * `single`: the one fieldset inside repeats the name in its legend, so that legend is hidden (it stays for screen readers).
 * Used by: Kurs ara (the filter panel), Öğrenciler (Kurs, Kaynak).
 */
import { computed, inject, onMounted, useId } from 'vue'
import { t } from '@/i18n'
import AppIcon, { type IconName } from '@/components/ui/AppIcon.vue'
import { FILTER_TABS } from '@/components/ui/filterTabs'

/** `icon` + `tone` (a CSS colour token, e.g. '--d3-type-sports'): a coloured circle before the name (Design 3.0 filter sheet). Optional. */
const props = withDefaults(defineProps<{ name: string; value?: string; open?: boolean; single?: boolean; icon?: IconName; tone?: string }>(), { value: '', open: false, single: false, icon: undefined, tone: undefined })

/** Inside a panel that provides FILTER_TABS (the Design 3.0 filters window) the group is a tab plus a pane, not a <details>. */
const tabs = inject(FILTER_TABS, null)
const tabId = useId()
const paneId = useId()
const isActive = computed(() => tabs?.active.value === props.name)
const toneStyle = computed(() => (props.tone ? { '--c': `var(${props.tone})` } : undefined))
onMounted(() => {
  if (tabs && tabs.active.value === null) tabs.active.value = props.name // the first group starts chosen
})
</script>

<template>
  <template v-if="tabs">
    <Teleport v-if="tabs.target.value" :to="tabs.target.value">
      <button
        :id="tabId"
        type="button"
        role="tab"
        class="fg-tab"
        :aria-selected="isActive ? 'true' : 'false'"
        :aria-controls="paneId"
        :tabindex="isActive ? 0 : -1"
        :style="toneStyle"
        @click="tabs.select(name)"
      >
        <span v-if="icon" class="fg-icon" aria-hidden="true"><AppIcon :name="icon" /></span>
        <span class="fg-text"><span class="fg-name">{{ name }}</span><span v-if="value" class="fg-value set">{{ value }}</span></span>
      </button>
    </Teleport>
    <section v-show="isActive" :id="paneId" role="tabpanel" :aria-labelledby="tabId" :class="['fgroup', 'fg-pane', { single }]" :style="toneStyle">
      <h3 class="fg-title">{{ name }}</h3>
      <div class="fg-body"><slot /></div>
    </section>
  </template>
  <details v-else :class="['fgroup', { single }]" :open="open">
    <summary>
      <span v-if="icon" class="fg-icon" :style="tone ? { '--c': `var(${tone})` } : undefined" aria-hidden="true"><AppIcon :name="icon" /></span>
      <span class="fg-name">{{ name }}</span>
      <span :class="['fg-value', { set: !!value }]">{{ value || t.filterUi.any }}</span>
    </summary>
    <div class="fg-body"><slot /></div>
  </details>
</template>
