<script setup lang="ts">
/**
 * Single-colour logos of the social platforms a kurum can list (drawn here, 24 box, currentColor; no icon library).
 * Decorative: the link next to it carries the platform name for screen readers.
 */
defineProps<{ name: string }>()
</script>

<template>
  <svg class="social-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g v-if="name === 'instagram'" fill="none" stroke="currentColor" stroke-width="1.9">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="3.9" />
      <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
    </g>
    <path
      v-else-if="name === 'facebook'"
      fill="currentColor"
      d="M13.5 21v-7.2h2.4l.4-2.9h-2.8V9.1c0-.8.3-1.4 1.4-1.4h1.5V5.1c-.3 0-1.2-.1-2.2-.1-2.2 0-3.6 1.3-3.6 3.7v2.2H8.2v2.9h2.4V21z"
    />
    <g v-else-if="name === 'x'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
      <path d="M4.5 4h4.2l10.8 16h-4.2z" stroke-linejoin="round" />
      <path d="M19.2 4l-6.1 6.9M10.9 13.1L4.8 20" />
    </g>
    <g v-else-if="name === 'youtube'">
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="1.9" />
      <path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" />
    </g>
    <path
      v-else-if="name === 'tiktok'"
      fill="none"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
      d="M13.5 3.5v11a3.5 3.5 0 1 1-3.5-3.5M13.5 3.5c.4 2.6 2.2 4.3 4.8 4.5"
    />
    <g v-else-if="name === 'linkedin'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M8 10.5v6M12 16.5v-6M12 13.2c0-1.6 1-2.7 2.3-2.7s2.2.9 2.2 2.6v3.4" />
      <circle cx="8" cy="7.6" r="0.6" fill="currentColor" stroke="none" />
    </g>
    <g v-else fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </g>
  </svg>
</template>

<style scoped>
.social-icon { width: var(--icon); height: var(--icon); flex: none; }
</style>
