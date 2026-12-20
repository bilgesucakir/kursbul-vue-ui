import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { session } from '@/auth/session'
import { en } from '@/i18n/en'
import { tr } from '@/i18n/tr'
import { setLang, t } from '@/i18n'
import { router as appRouter } from '@/router'
import HomeView from './HomeView.vue'

vi.mock('@/api/reference', () => ({ referenceApi: { cities: vi.fn(async () => []), districts: vi.fn(), neighborhoods: vi.fn(), branches: vi.fn(async () => []) } }))

setLang('tr')

async function mountHome() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: HomeView },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  await router.isReady()
  const w = mount(HomeView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  session.state.accountId = null
  session.state.accountType = null
  document.body.innerHTML = ''
})

describe('Home page (Design 3.0)', () => {
  it('opts in to Design 3.0: the route meta, the theme and the navy band', async () => {
    expect(appRouter.getRoutes().find((r) => r.name === 'home')?.meta.design3).toBe(true)
    const { w } = await mountHome()
    expect(w.find('.d3-theme.d3-page').exists()).toBe(true)
    expect(w.find('.band.d3-band').exists()).toBe(true)
    expect(w.find('h1').text()).toBe(`${t.landing.titleA} ${t.landing.titleB} ${t.landing.titleC}`)
  })

  it('the hero search goes to /courses with q, and an empty search goes to /courses', async () => {
    const { w, router } = await mountHome()
    await w.find('#home-q').setValue('  piyano ')
    await w.find('[data-test="home-search"]').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/courses')
    expect(router.currentRoute.value.query).toEqual({ q: 'piyano' })

    await router.push('/')
    await w.find('#home-q').setValue('')
    await w.find('[data-test="home-search"]').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/courses')
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('five type blocks link to /courses?types=<TYPE> and show the type name and examples', async () => {
    const { w } = await mountHome()
    for (const type of ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION'] as const) {
      const a = w.find(`[data-test="home-type-${type}"]`)
      expect(a.attributes('href')).toBe(`/courses?types=${type}`)
      expect(a.text()).toContain(t.courses.types[type])
      expect(a.text()).toContain(t.landing.types.about[type])
    }
    expect(w.findAll('[data-test="home-types"] li')).toHaveLength(5)
  })

  it('each type block carries its description and the shared lead names the filters; no numbers or branch names', async () => {
    const { w } = await mountHome()
    expect(w.find('.tiles').exists()).toBe(true)
    expect(w.find('.section .sec-text').text()).toBe(t.landing.types.lead)
    expect(w.find('[data-test="home-type-SPORTS"]').text()).toContain(t.landing.types.see)
    expect(w.find('.tiles').text()).not.toMatch(/\d/)
  })

  it('the course finder opens from the hero', async () => {
    const { w } = await mountHome()
    expect(w.find('.hero [data-test="finder-open"]').exists()).toBe(true)
    HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.showModal ?? function (this: HTMLDialogElement) { this.setAttribute('open', '') }
    await w.find('.hero [data-test="finder-open"]').trigger('click')
    await flushPromises()
    expect(w.find('[data-test="finder"]').exists()).toBe(true)
    expect(w.find('[data-test="finder"]').text()).toContain(t.finder.who.question)
  })

  it('the finder opened from the closing section has the Design 3.0 dialog with arrow steps, like the hero one', async () => {
    const { w } = await mountHome()
    HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.showModal ?? function (this: HTMLDialogElement) { this.setAttribute('open', '') }
    for (const where of ['.hero', '.closing']) {
      await w.find(where + ' [data-test="finder-open"]').trigger('click')
      await flushPromises()
      const dialog = w.find(where + ' [data-test="finder"]')
      expect(dialog.classes()).toContain('d3')
      expect(dialog.find('[data-test="finder-steps"]').exists()).toBe(true)
    }
    expect(w.find('.d3-theme .finder.d3').exists()).toBe(true)
  })

  it('only the hero band has the five-colour stripe and the court lines', async () => {
    const { w } = await mountHome()
    expect(w.findAll('.band')).toHaveLength(2)
    expect(w.find('.hero-band').exists()).toBe(true)
    expect(w.findAll('.court')).toHaveLength(1)
    expect(w.find('.steps-band .court').exists()).toBe(false)
  })

  it('has four numbered application steps, the location block and no panel link', async () => {
    const { w } = await mountHome()
    const steps = w.findAll('[data-test="home-steps"] .step')
    expect(steps).toHaveLength(4)
    expect(steps.map((s) => s.find('.num').text())).toEqual(['1', '2', '3', '4'])
    expect(w.find('.f-place').text()).toContain(t.landing.features.place.text)
    expect(w.find('.f-place').text()).toContain(t.course.transitMode.FERRY)
    expect(w.find('a[href^="/panel"]').exists()).toBe(false)
  })

  it('signed out: Kayıt ol and Giriş yap; signed in: Kurslarım and Başvurularım; a kurum manager gets neither', async () => {
    let { w } = await mountHome()
    expect(w.find('[data-test="home-register"]').attributes('href')).toBe('/register')
    expect(w.find('[data-test="home-login"]').attributes('href')).toBe('/login')
    expect(w.find('[data-test="home-my-courses"]').exists()).toBe(false)
    expect(w.find('[data-test="home-cta"]').attributes('href')).toBe('/courses')
    expect(w.find('[data-test="home-closing-text"]').text()).toBe(t.landing.closing.text)
    expect(w.find('.closing').classes()).not.toContain('band')

    session.state.accountId = 'a1'
    session.state.accountType = 'USER'
    ;({ w } = await mountHome())
    expect(w.find('[data-test="home-register"]').exists()).toBe(false)
    expect(w.find('[data-test="home-my-courses"]').attributes('href')).toBe('/my-courses')
    expect(w.find('[data-test="home-applications"]').attributes('href')).toBe('/applications')
    expect(w.find('[data-test="home-closing-text"]').text()).toBe(t.landing.closing.textSignedIn)

    session.state.accountType = 'PROVIDER_MANAGER'
    ;({ w } = await mountHome())
    expect(w.find('[data-test="home-register"]').exists()).toBe(false)
    expect(w.find('[data-test="home-my-courses"]').exists()).toBe(false)
  })

  it('every landing string exists in Turkish and English with the same keys, and English never says Kurum', () => {
    const keys = (o: unknown, p = ''): string[] =>
      typeof o === 'object' && o !== null ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`)) : [p]
    expect(keys(en.landing)).toEqual(keys(tr.landing))
    const texts = (o: unknown): string[] => (typeof o === 'string' ? [o] : typeof o === 'object' && o !== null ? Object.values(o).flatMap(texts) : [])
    expect(texts(en.landing).filter((s) => /kurum/i.test(s))).toEqual([])
    expect(texts(tr.landing).every((s) => s.trim() !== '')).toBe(true)
    // no "→" on buttons and no slogan marks in the copy
    expect(texts(tr.landing).some((s) => s.includes('→'))).toBe(false)
  })
})
