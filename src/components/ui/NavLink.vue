<script setup lang="ts">
/**
 * A router link that marks the current page with aria-current="page".
 * By default a link is current for its own path and every path below it; `exact` limits it to the path itself.
 * "Below" is by address (/panel/courses/1/members is below /panel/courses), because the routes are flat:
 * vue-router's own isActive only follows nested route records.
 * `current` overrides the check (for tabs that differ only by query).
 */
import { computed } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'

// current must stay undefined when not given: Vue would otherwise turn a missing boolean prop into false.
const props = withDefaults(defineProps<{ to: RouteLocationRaw; exact?: boolean; current?: boolean }>(), { current: undefined })

const route = useRoute()
const router = useRouter()

const isCurrent = computed(() => {
  if (props.current !== undefined) return props.current
  const target = router.resolve(props.to).path.replace(/\/+$/, '')
  const here = route.path.replace(/\/+$/, '')
  if (props.exact || target === '') return here === target
  return here === target || here.startsWith(`${target}/`)
})
</script>

<template>
  <RouterLink v-slot="{ href, navigate }" :to="to" custom>
    <a :href="href" :aria-current="isCurrent ? 'page' : undefined" @click="navigate">
      <slot />
    </a>
  </RouterLink>
</template>
