<script setup lang="ts">
/**
 * A switch (on / off), a button with role="switch" and aria-checked. It does not keep its own state: the parent decides what
 * a click means (`toggle`) and passes `checked` back. Name it with `labelledby` (the id of a visible title) or `label`.
 */
defineProps<{ checked: boolean; disabled?: boolean; labelledby?: string; label?: string }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <button
    type="button"
    class="switch"
    role="switch"
    :aria-checked="checked"
    :aria-labelledby="labelledby"
    :aria-label="labelledby ? undefined : label"
    :disabled="disabled"
    @click="emit('toggle')"
  >
    <span class="track" aria-hidden="true"><span class="thumb" /></span>
  </button>
</template>

<style scoped>
.switch {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--target);
  min-height: var(--target);
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.switch:disabled { opacity: 0.5; cursor: not-allowed; }
.track { position: relative; display: inline-block; width: calc(var(--s6) + var(--s3)); height: var(--s5); border-radius: var(--radius-pill); background: var(--field-hover); transition: background 0.15s; }
.thumb { position: absolute; top: var(--s1); inset-inline-start: var(--s1); width: calc(var(--s5) - var(--s2)); height: calc(var(--s5) - var(--s2)); border-radius: 50%; background: var(--surface); transition: transform 0.15s; }
.switch[aria-checked='true'] .track { background: var(--primary); }
.switch[aria-checked='true'] .thumb { transform: translateX(calc(var(--s6) + var(--s3) - var(--s5))); background: var(--on-primary); }
/* the focus ring goes around the track, not around the 44px target (that drew a square) */
.switch:focus-visible { outline: none; }
.switch:focus-visible .track { outline: var(--ring) solid var(--focus); outline-offset: var(--ring-offset); }
.switch:hover:not(:disabled) .track { filter: brightness(0.95); }
@media (prefers-reduced-motion: reduce) { .track, .thumb { transition: none; } }
</style>
