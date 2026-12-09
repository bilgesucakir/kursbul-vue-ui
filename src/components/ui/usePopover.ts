import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Ref } from 'vue'

/**
 * Open / closed state of a popover under a trigger. It closes on a press or focus outside `wrap`
 * (the relative wrapper that holds both the trigger and the popover). Escape is handled by the component,
 * because it also has to move focus back to the trigger.
 * Mouse down, not click: a click on a calendar day re-renders the grid before this listener would run.
 */
export function usePopover(wrap: Ref<HTMLElement | null>) {
  const open = ref(false)

  function outside(e: Event): void {
    const el = wrap.value
    if (open.value && el && e.target instanceof Node && !el.contains(e.target)) open.value = false
  }

  onMounted(() => {
    document.addEventListener('mousedown', outside)
    document.addEventListener('focusin', outside)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('mousedown', outside)
    document.removeEventListener('focusin', outside)
  })

  return { open }
}
