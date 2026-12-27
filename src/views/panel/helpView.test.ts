import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { setLang, t } from '@/i18n'
import { router } from '@/router'
import HelpView from './HelpView.vue'

afterEach(() => setLang('tr'))

describe('Yardım', () => {
  it('is only for signed-in kurum accounts', async () => {
    const to = router.resolve('/panel/help')
    expect(to.name).toBe('panelHelp')
    expect(to.meta.providerOnly).toBe(true)
    expect(to.meta.public).toBeUndefined()
    await router.push('/panel/help')
    expect(router.currentRoute.value.path).toBe('/login') // signed out
  })

  it('lists the topics in both languages and says that the guides are being written', () => {
    for (const lang of ['tr', 'en'] as const) {
      setLang(lang)
      const w = mount(HelpView)
      expect(w.get('h1').text()).toBe(t.help.title)
      expect(w.findAll('[data-test=help-topics] h3').map((h) => h.text())).toEqual(t.help.guides.map((g) => g.title))
      expect(w.get('[data-test=help-soon]').text()).toBe(t.help.soon)
      w.unmount()
    }
  })
})
