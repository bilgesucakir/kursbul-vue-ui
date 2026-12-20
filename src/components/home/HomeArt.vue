<script setup lang="ts">
/**
 * Design 3.0, Home: the shapes beside the hero, drawn here (no pictures): a volleyball (sports), a pencil (art), a music note, a button
 * for crafts and an open book (education), one in each course-type colour. Decoration only, so it is hidden from screen readers.
 */
</script>

<template>
  <svg class="art" viewBox="0 0 400 440" aria-hidden="true" focusable="false">
    <circle class="s-sports" cx="250" cy="150" r="130" />
    <path class="seam" d="M130 120 Q250 60 370 120 M130 180 Q250 240 370 180 M250 20 V280" />
    <path class="s-education" d="M125 322 Q80 298 25 318 V402 Q80 382 125 408 Z" />
    <path class="s-education" d="M125 322 Q170 298 225 318 V402 Q170 382 125 408 Z" />
    <path class="line thin" d="M45 342 Q80 332 108 346 M45 366 Q80 356 108 370 M142 346 Q170 332 205 342 M142 370 Q170 356 205 366" />
    <circle class="s-crafts" cx="72" cy="200" r="62" />
    <circle class="line" cx="72" cy="200" r="44" />
    <circle class="hole" cx="58" cy="186" r="8" /><circle class="hole" cx="86" cy="186" r="8" />
    <circle class="hole" cx="58" cy="214" r="8" /><circle class="hole" cx="86" cy="214" r="8" />
    <g transform="translate(205 335) rotate(28)">
      <rect class="s-art" x="-20" y="-110" width="40" height="160" rx="8" />
      <polygon class="s-art" points="-20,50 20,50 0,92" />
      <path class="line" d="M-20 -70 H20" />
    </g>
    <ellipse class="s-music" cx="300" cy="385" rx="52" ry="38" transform="rotate(-20 300 385)" />
    <rect class="s-music" x="338" y="235" width="16" height="140" rx="4" />
    <path class="s-music" d="M354 235 Q415 255 404 330 Q388 285 354 275 Z" />
  </svg>
</template>

<style scoped>
.art { display: block; width: 100%; height: auto; overflow: visible; }
.art [class^='s-'] { stroke: var(--d3-band); stroke-width: 6; stroke-linejoin: round; }
.s-sports { fill: var(--d3-type-sports); }
.s-art { fill: var(--d3-type-art); }
.s-music { fill: var(--d3-type-music); }
.s-crafts { fill: var(--d3-type-crafts); }
.s-education { fill: var(--d3-type-education); }
.seam, .line { fill: none; stroke: var(--d3-band); stroke-width: 6; stroke-linecap: round; }
.thin { stroke-width: 4; }
.hole { fill: var(--d3-band); }
</style>
