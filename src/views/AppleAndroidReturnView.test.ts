import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import assetlinksRaw from '../../public/.well-known/assetlinks.json?raw'
import headersRaw from '../../public/_headers?raw'
import { setLang, t } from '@/i18n'
import AppleAndroidReturnView from './AppleAndroidReturnView.vue'

setLang('tr')

async function open(query: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/auth/apple/android', component: AppleAndroidReturnView }],
  })
  window.history.replaceState(null, '', `/auth/apple/android${query}`)
  await router.push(`/auth/apple/android${query}`)
  const w = mount(AppleAndroidReturnView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Apple sign-in return page (Android)', () => {
  it('asks to open the app when there is a handoff', async () => {
    const w = await open('?handoff=abc123&state=xyz')
    expect(w.find('h1').text()).toBe('Kursbul uygulamasına dönün')
    expect(w.find('[data-test=apple-return-message]').text()).toBe(t.appleAndroid.text)
    expect(w.text()).not.toContain('abc123')
    expect(w.text()).not.toContain('xyz')
    expect(document.title).toBe('Kursbul uygulamasına dönün · Kursbul')
  })

  it('says it was cancelled', async () => {
    const w = await open('?error=cancelled&state=xyz')
    expect(w.find('[data-test=apple-return-message]').text()).toBe('Apple ile giriş iptal edildi.')
  })

  it('says it failed for any other error', async () => {
    for (const q of ['?error=failed&state=xyz', '?error=whatever', '?error=']) {
      const w = await open(q)
      expect(w.find('[data-test=apple-return-message]').text()).toBe('Apple ile giriş tamamlanamadı. Uygulamadan yeniden deneyin.')
    }
  })

  it('takes the query off the address bar and keeps the path', async () => {
    await open('?handoff=abc123&state=xyz')
    expect(window.location.pathname).toBe('/auth/apple/android')
    expect(window.location.search).toBe('')
    expect(window.location.href).not.toContain('abc123')
  })

  it('has no links, images or buttons and calls no API', async () => {
    const w = await open('?handoff=abc123&state=xyz')
    expect(w.find('a, img, button, form').exists()).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows the English texts', async () => {
    setLang('en')
    const w = await open('?error=cancelled')
    expect(w.find('h1').text()).toBe('Return to the Kursbul app')
    expect(w.find('[data-test=apple-return-message]').text()).toBe('Sign in with Apple was cancelled.')
    setLang('tr')
  })
})

describe('Android App Links files', () => {
  it('assetlinks.json is valid and names the Android package', () => {
    const links = JSON.parse(assetlinksRaw)
    expect(links).toHaveLength(1)
    expect(links[0].relation).toEqual(['delegate_permission/common.handle_all_urls'])
    expect(links[0].target.namespace).toBe('android_app')
    expect(links[0].target.package_name).toBe('com.kursbul.app')
    // the debug key and the three Play app signing keys
    expect(new Set(links[0].target.sha256_cert_fingerprints).size).toBe(4)
    for (const fp of links[0].target.sha256_cert_fingerprints) expect(fp).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
  })

  it('_headers serves it as JSON and keeps the return page free of referrers and caches', () => {
    const headers = headersRaw.replace(/\r\n/g, '\n')
    expect(headers).toMatch(/\n\/\.well-known\/assetlinks\.json\n  Content-Type: application\/json\n/)
    const block = headers.split('\n/auth/apple/android\n')[1] ?? ''
    expect(block).toContain('Referrer-Policy: no-referrer')
    expect(block).toContain('Cache-Control: no-store')
  })
})
