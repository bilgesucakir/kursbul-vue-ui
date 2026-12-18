<script setup lang="ts">
/**
 * Pattern "Filter toggle" (DESIGN.md 10, Phones): the ONE funnel button every page uses to open its filters on a small screen.
 * The funnel is an outline while no filter is set and painted in the colour of the page when one is (`filled`).
 * It is a square icon button (--btn-h), named "Filtreler" for screen readers, and a toggle (aria-expanded).
 * `until`: where it shows: 'phone' (up to 599px, the kurum panel and admin) or 'wide' (below 960px, Kurs ara, whose sheet opens up to there).
 * Pair it with `FilterFold` (the fields it shows and hides) or with a sheet that the page opens itself.
 */
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'

withDefaults(defineProps<{ filled: boolean; expanded: boolean; controls: string; until?: 'phone' | 'wide' }>(), { until: 'phone' })
</script>

<template>
  <button
    type="button"
    :class="['btn', 'secondary', 'icon', 'filter-toggle', `until-${until}`, { filled }]"
    :aria-label="t.filterUi.toggle"
    :title="t.filterUi.toggle"
    :aria-expanded="expanded"
    :aria-controls="controls"
    data-test="filter-toggle"
    :data-filled="filled ? 'true' : 'false'"
  >
    <AppIcon :name="filled ? 'filter-filled' : 'filter'" />
  </button>
</template>

<style scoped>
.filter-toggle { display: none; flex: none; color: var(--muted); }
.filter-toggle.filled { color: var(--primary); }
@media (max-width: 599px) {
  .filter-toggle.until-phone { display: inline-flex; }
}
@media (max-width: 959px) {
  .filter-toggle.until-wide { display: inline-flex; }
}
</style>
