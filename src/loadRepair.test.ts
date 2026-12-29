import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import headers from '../public/_headers?raw'
import code from '../public/load-repair.js?raw'
import html from '../index.html?raw'

const asset = `${location.origin}/assets/index-abc.js`
const reload = vi.fn()
const fetched = vi.fn(() => Promise.resolve(new Response('')))
let listeners: [string, EventListener][] = []

/** Runs the script as a page load does, with its own `location` (jsdom cannot reload). */
function load(): void {
  for (const [name, fn] of listeners) window.removeEventListener(name, fn, true)
  listeners = []
  const add = vi.spyOn(window, 'addEventListener').mockImplementation(((name: string, fn: EventListener) => {
    listeners.push([name, fn])
  }) as typeof window.addEventListener)
  new Function('location', 'fetch', code)({ origin: location.origin, reload }, fetched)
  add.mockRestore()
}
function fail(tag: string, attrs: Record<string, string>): void {
  const el = Object.assign(document.createElement(tag), attrs)
  for (const [name, fn] of listeners) if (name === 'error') fn({ target: el } as unknown as Event)
}

beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  vi.clearAllMocks()
  document.head.innerHTML = `<link rel="modulepreload" href="${asset}">`
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([])
  load()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.head.innerHTML = ''
})

describe('load-repair.js', () => {
  it('fetches the files past the cache and loads the page again when a script is missing', async () => {
    fail('script', { src: asset })
    await vi.advanceTimersByTimeAsync(1500)
    expect(fetched).toHaveBeenCalledWith(asset, { cache: 'reload' })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('stops after three tries, so an outage is no endless loop', async () => {
    for (let i = 0; i < 5; i++) {
      load()
      fail('script', { src: asset })
      await vi.advanceTimersByTimeAsync(20_000)
    }
    expect(reload).toHaveBeenCalledTimes(3)
  })

  it('leaves other scripts and pictures alone', async () => {
    fail('script', { src: 'https://accounts.google.com/gsi/client' })
    fail('img', { src: asset })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(reload).not.toHaveBeenCalled()
  })

  it('is loaded before the app, and no /assets file is kept unasked', () => {
    expect(html.indexOf('/load-repair.js')).toBeGreaterThan(0)
    expect(html.indexOf('/load-repair.js')).toBeLessThan(html.indexOf('type="module"'))
    expect(headers).toMatch(/\n\/assets\/\*\r?\n {2}Cache-Control: no-cache\r?\n/)
    expect(headers).not.toMatch(/Cache-Control:.*immutable/)
  })
})
