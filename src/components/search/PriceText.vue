<script setup lang="ts">
/**
 * The price of a course as a card shows it (API doc 18 "Price"): the real price with its period; while a discount is on, the old price
 * struck through, the new price, "%10 indirim" or "150 TL indirim", and "31 Ocak'a kadar" when it ends. Words, not colour, tell old from new.
 */
import { computed } from 'vue'
import { t } from '@/i18n'
import { priceView } from '@/search/courseText'
import type { PriceFields } from '@/search/courseText'

/** `large`: the price on the course decision card, left-aligned and big. */
const props = defineProps<{ price: PriceFields; large?: boolean }>()
const v = computed(() => priceView(props.price))
</script>

<template>
  <div :class="['price', { large }]" data-test="price">
    <p v-if="v.free" class="line"><strong class="now">{{ t.search.free }}</strong></p>
    <p v-else-if="v.now" class="line">
      <template v-if="v.old">
        <span class="visually-hidden">{{ t.search.oldPrice }}:</span>
        <s class="old" data-test="old-price">{{ v.old }}</s>
        <span class="visually-hidden">{{ t.search.newPrice }}:</span>
      </template>
      <strong class="now" data-test="now-price">{{ v.now }}</strong>
      <span v-if="v.unit" class="unit">{{ v.unit }}</span>
    </p>
    <p v-else class="line muted">{{ t.search.priceUnknown }}</p>
    <p v-if="v.discount" class="note discount" data-test="discount">{{ v.discount }}</p>
    <p v-if="v.until" class="note until" data-test="until">{{ v.until }}</p>
  </div>
</template>

<style scoped>
.price { text-align: end; }
.price p { margin: 0; }
.line { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: baseline; gap: 0 var(--s2); }
.old { color: var(--faint); font-size: var(--fs-small); }
.now { font-size: var(--fs-item); font-weight: var(--fw-title); }
.unit { color: var(--muted); font-size: var(--fs-small); }
.note { font-size: var(--fs-small); }
.price.large { text-align: start; }
.large .line { justify-content: flex-start; }
.large .now { font-size: var(--fs-price); font-weight: var(--fw-brand); letter-spacing: var(--tracking-title); line-height: 1.1; }
.discount { font-weight: var(--fw-strong); color: var(--success); }
.until { color: var(--muted); }
</style>
