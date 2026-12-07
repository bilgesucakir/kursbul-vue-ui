import { nextTick, ref } from 'vue'

export interface Notice {
  kind: 'success' | 'error' | 'info' | 'warning'
  text: string
  /** A stale version (409): offer to load the latest. */
  reload?: boolean
}

/**
 * The one message at the top of a page (no toasts, DESIGN.md) plus the focus moves that go with it:
 * after a save the title takes focus (so a screen reader reads where it is), after a failed check the first wrong field.
 */
export function useNotice() {
  const notice = ref<Notice | null>(null)

  function show(kind: Notice['kind'], text: string, reload = false): void {
    notice.value = reload ? { kind, text, reload } : { kind, text }
  }
  function clear(): void {
    notice.value = null
  }
  /** Focus the page title and bring the message into view. */
  async function focusTitle(): Promise<void> {
    await nextTick()
    const h1 = document.querySelector<HTMLElement>('main h1')
    if (!h1) return
    if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1')
    h1.focus()
    h1.scrollIntoView?.({ block: 'start' })
  }
  /** Focus the first field marked aria-invalid inside `root` (or the page). */
  async function focusFirstError(root?: ParentNode | null): Promise<void> {
    await nextTick()
    const el = (root ?? document).querySelector<HTMLElement>('[aria-invalid="true"]')
    if (el) {
      el.focus()
      el.scrollIntoView?.({ block: 'center' })
    } else {
      await focusTitle()
    }
  }
  return { notice, show, clear, focusTitle, focusFirstError }
}
