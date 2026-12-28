import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setLang } from '@/i18n'
import { directionsUrl } from '@/components/map/directions'
import CopyLinkButton from './CopyLinkButton.vue'

setLang('tr')

async function open(writeText: () => Promise<void>) {
  const clip = vi.fn(writeText)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: clip }, configurable: true })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/courses/:id', component: CopyLinkButton }] })
  await router.push('/courses/c1?from=list')
  const w = mount(CopyLinkButton, { global: { plugins: [router] } })
  await w.get('button').trigger('click')
  await flushPromises()
  return { w, clip }
}

describe('Bağlantıyı kopyala', () => {
  it('copies the page address without its query and says so', async () => {
    const { w, clip } = await open(async () => undefined)
    expect(clip).toHaveBeenCalledWith(`${window.location.origin}/courses/c1`)
    expect(w.text()).toBe('Bağlantı kopyalandı')
  })
  it('tells the page when the browser refuses', async () => {
    const { w } = await open(() => Promise.reject(new Error('no')))
    expect(w.emitted('failed')).toHaveLength(1)
    expect(w.text()).toBe('Bağlantıyı kopyala')
  })
  it('directions go to the exact point', () => {
    expect(directionsUrl(41.01, 28.97)).toBe('https://www.google.com/maps/dir/?api=1&destination=41.01,28.97')
  })
})
