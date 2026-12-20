<script setup lang="ts">
/**
 * Design 3.0: the faint court lines on the navy band (decoration only).
 * The lines stretch with the band (preserveAspectRatio "none", strokes kept at their width), while the centre circle has its own
 * box that always fits the band's height, so it is never cut, on a tall course band or a short list band (owner, 2026-12-19).
 * The page places it (position, size, opacity, colour) through its own .court rule.
 */
</script>

<template>
  <div class="court" aria-hidden="true">
    <svg class="lines" viewBox="0 0 1200 520" preserveAspectRatio="none" focusable="false">
      <g fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke">
        <rect x="40" y="40" width="1120" height="440" vector-effect="non-scaling-stroke" />
        <path d="M600 40v440" vector-effect="non-scaling-stroke" />
        <rect x="40" y="150" width="150" height="220" vector-effect="non-scaling-stroke" />
        <rect x="1010" y="150" width="150" height="220" vector-effect="non-scaling-stroke" />
      </g>
    </svg>
    <svg class="ring" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" focusable="false">
      <circle cx="100" cy="100" r="62" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke" />
    </svg>
  </div>
</template>

<style scoped>
.lines, .ring { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
