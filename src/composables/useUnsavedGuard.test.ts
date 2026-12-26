import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, ref } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import UnsavedDialog from '@/components/ui/UnsavedDialog.vue'
import { useUnsavedGuard } from './useUnsavedGuard'

const auth = vi.hoisted(() => ({ signedIn: true }))
vi.mock('@/auth/session', () => ({ session: { isAuthenticated: { get value() { return auth.signedIn } } } }))

const dirty = ref(false)
let release: () => void = () => {}
const Form = defineComponent({
  components: { UnsavedDialog },
  setup() {
    const guard = useUnsavedGuard(() => dirty.value)
    release = guard.release
    return { guard, shown: computed(() => guard.open.value) }
  },
  template: '<div><p>form</p><UnsavedDialog :guard="guard" /></div>',
})
const Other = defineComponent({ template: '<p>other</p>' })

async function page() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/form', component: Form }, { path: '/other', component: Other }] })
  await router.push('/form')
  const w = mount(RouterView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { router, w }
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false }
  dirty.value = false
  auth.signedIn = true
})
afterEach(() => { document.body.innerHTML = '' })

describe('useUnsavedGuard', () => {
  it('lets a clean form go without a question', async () => {
    const { router } = await page()
    await router.push('/other')
    expect(router.currentRoute.value.path).toBe('/other')
  })

  it('asks when there are changes: Vazgeç stays, Çık leaves', async () => {
    const { router, w } = await page()
    dirty.value = true
    const first = router.push('/other')
    await flushPromises()
    expect(w.find('dialog').element.open).toBe(true)
    expect(w.text()).toContain('Çıkarsanız yazdıklarınız kaydedilmez.')
    expect(w.text()).not.toContain('Bu işlem geri alınamaz.')
    await w.find('dialog .btn.quiet').trigger('click')
    await first
    expect(router.currentRoute.value.path).toBe('/form')

    const second = router.push('/other')
    await flushPromises()
    await w.find('[data-test=confirm]').trigger('click')
    await second
    expect(router.currentRoute.value.path).toBe('/other')
  })

  it('does not ask after a save or for a signed-out person', async () => {
    const a = await page()
    dirty.value = true
    release()
    await a.router.push('/other')
    expect(a.router.currentRoute.value.path).toBe('/other')
    const b = await page()
    auth.signedIn = false
    await b.router.push('/other')
    expect(b.router.currentRoute.value.path).toBe('/other')
  })

  it('makes the browser ask when the tab is closed', async () => {
    const { w } = await page()
    const close = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented }
    expect(close()).toBe(false)
    dirty.value = true
    expect(close()).toBe(true)
    w.unmount()
    expect(close()).toBe(false)
  })
})
