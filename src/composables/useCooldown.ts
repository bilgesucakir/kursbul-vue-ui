import { onBeforeUnmount, ref } from 'vue'

/** A countdown in seconds for "send again" buttons (see RESEND_COOLDOWN_SECONDS). */
export function useCooldown() {
  const seconds = ref(0)
  let timer: number | undefined

  function start(from: number): void {
    seconds.value = from
    window.clearInterval(timer)
    timer = window.setInterval(() => {
      seconds.value -= 1
      if (seconds.value <= 0) window.clearInterval(timer)
    }, 1000)
  }

  onBeforeUnmount(() => window.clearInterval(timer))
  return { seconds, start }
}
