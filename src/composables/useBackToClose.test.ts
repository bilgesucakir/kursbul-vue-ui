import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useBackToClose } from './useBackToClose'

/** history.back() fires popstate a moment later in jsdom */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20))

function mountSheet() {
  const open = ref(false)
  const closed: string[] = []
  const w = mount(
    defineComponent({
      setup() {
        useBackToClose(open, () => {
          open.value = false
          closed.push('closed')
        })
        return () => null
      },
    }),
  )
  return { open, closed, w }
}

describe('a sheet that the back button closes', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))

  it('opening adds one history entry', async () => {
    const before = window.history.length
    const { open, w } = mountSheet()
    open.value = true
    await nextTick()
    expect(window.history.length).toBe(before + 1)
    expect((window.history.state as { backToClose?: boolean }).backToClose).toBe(true)
    w.unmount()
    await settle()
  })

  it('back closes the sheet instead of leaving the page', async () => {
    const { open, closed, w } = mountSheet()
    open.value = true
    await nextTick()
    window.history.back()
    await settle()
    expect(open.value).toBe(false)
    expect(closed).toEqual(['closed'])
    w.unmount()
  })

  it('closing another way (X, Esc, Sonuçları göster) takes the entry away again, without closing twice', async () => {
    const { open, closed, w } = mountSheet()
    open.value = true
    await nextTick()
    open.value = false
    await nextTick()
    await settle()
    expect((window.history.state as { backToClose?: boolean } | null)?.backToClose).toBeFalsy()
    expect(closed).toEqual([])
    w.unmount()
  })
})
