<script setup lang="ts">
/**
 * A kurum's logo as a small rounded square; without a logo (or when the file does not load) the first letters of the first two
 * words of the name in a tinted square, the same look as the kurum in the panel menu (DESIGN.md 4). Decorative: the name is
 * always written next to it.
 */
import { computed, ref, watch } from 'vue'
import type { ImageResponse } from '@/api/types'

const props = defineProps<{ name: string; logo?: ImageResponse | null }>()

const url = computed(() => props.logo?.urls.small ?? null)
/** A logo file that does not load (missing on the image host) shows the initials instead of a broken image. */
const failed = ref(false)
watch(url, () => (failed.value = false))
const initials = computed(() => {
  const words = props.name.trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 2)
  return words.map((w) => Array.from(w)[0]).join('').toLocaleUpperCase('tr-TR')
})
</script>

<template>
  <img v-if="url && !failed" :src="url" alt="" class="provider-logo" decoding="async" data-test="provider-logo" @error="failed = true" />
  <span v-else class="provider-logo initials" aria-hidden="true" data-test="provider-initials">{{ initials }}</span>
</template>

<style scoped>
.provider-logo { flex: none; width: var(--size-logo-s); height: var(--size-logo-s); border-radius: var(--radius); object-fit: cover; background: var(--sunk); }
.provider-logo.initials { display: grid; place-items: center; background: var(--primary-soft); color: var(--primary-text); font-weight: var(--fw-strong); font-size: var(--fs-small); }
</style>
