/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BREAKPOINT_PHONE, BREAKPOINT_WIDE } from '@/constants'

/**
 * The token rules of DESIGN.md 3 / 4: components take every colour, size, weight, space and width from tokens.css.
 * A component's <style> block has no hex colour and no px / rem value of its own (0, 1px hairlines and percentages are fine),
 * only two breakpoints exist, and every var(--x) it uses is defined.
 */
const sources = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const tokens = readFileSync('src/styles/tokens.css', 'utf8')
const main = readFileSync('src/styles/main.css', 'utf8')

const styleOf = (src: string): string => [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
/** Comments do not count */
const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('design tokens', () => {
  const styles = Object.entries(sources).map(([file, src]) => ({ file, css: stripComments(styleOf(src)) })).filter((s) => s.css.trim() !== '')

  it('finds the components', () => {
    expect(styles.length).toBeGreaterThan(50)
  })

  it('no component writes a hex colour', () => {
    const bad = styles.flatMap(({ file, css }) => (css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map((h) => `${file}: ${h}`))
    expect(bad).toEqual([])
  })

  it('no component writes its own px or rem value (0, 1px and percentages are allowed)', () => {
    const bad = styles.flatMap(({ file, css }) => {
      const noMedia = css.replace(/@media[^{]*\{/g, '{')
      return (noMedia.match(/(?<![\w.-])(?!1px\b)\d*\.?\d+(px|rem)\b/g) ?? []).filter((v) => !/^0(px|rem)$/.test(v)).map((v) => `${file}: ${v}`)
    })
    expect(bad).toEqual([])
  })

  it('only two breakpoints are used: phone (max 599px) and wide (min 960px, max 959px below it)', () => {
    const found = new Set<string>()
    for (const { css } of styles) for (const m of css.matchAll(/@media[^{]*\((min|max)-width:\s*([^)]+)\)/g)) found.add(`${m[1]}-${m[2]!.trim()}`)
    for (const m of main.matchAll(/@media[^{]*\((min|max)-width:\s*([^)]+)\)/g)) found.add(`${m[1]}-${m[2]!.trim()}`)
    expect([...found].filter((x) => !['max-599px', 'max-959px', 'min-960px'].includes(x))).toEqual([])
  })

  it('the wide breakpoint in tokens.css and in constants.ts are the same number', () => {
    expect(tokens).toContain(`min-width ${BREAKPOINT_WIDE}px`)
    expect(BREAKPOINT_WIDE).toBe(960)
  })

  it('the phone breakpoint in tokens.css and in constants.ts are the same number', () => {
    expect(tokens).toContain(`max-width: ${BREAKPOINT_PHONE}px`)
    expect(BREAKPOINT_PHONE).toBe(599)
  })

  it('dark has the same colours whether the device asks for it or the person chose Koyu (data-theme)', () => {
    const decls = (block: string): string[] => [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => `${m[1]}: ${m[2]!.trim()}`)
    const media = tokens.match(/prefers-color-scheme: dark\) \{[\s\S]*?:root:not\(\[data-theme='light'\]\) \{([\s\S]*?)\n  \}/)
    const forced = tokens.match(/:root\[data-theme='dark'\] \{([\s\S]*?)\n\}/)
    expect(media).not.toBeNull()
    expect(forced).not.toBeNull()
    expect(decls(media![1]!).length).toBeGreaterThan(30)
    expect(decls(forced![1]!)).toEqual(decls(media![1]!))
  })

  it('a chosen light theme beats a dark device, and the map picture follows the theme too', () => {
    expect(tokens).toContain(":root[data-theme='light'] { color-scheme: light; }")
    expect(main).toContain(":root:not([data-theme='light']) .maplibregl-canvas")
    expect(main).toContain(":root[data-theme='dark'] .maplibregl-canvas")
  })

  it('chips are compact on a phone but still 36px tall', () => {
    const phone = tokens.slice(tokens.lastIndexOf('@media (max-width: 599px)'))
    expect(phone).toContain('--chip-h: 36px')
    expect(phone).toContain('--fs-chip: var(--fs-small)')
  })

  it('every var(--name) a component or main.css uses is defined in tokens.css, main.css or the component itself', () => {
    const defined = new Set<string>([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]!))
    for (const m of main.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]!)
    for (const src of Object.values(sources)) for (const m of src.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]!)
    const used = new Map<string, string>()
    for (const { file, css } of styles) for (const m of css.matchAll(/var\((--[\w-]+)/g)) used.set(m[1]!, file)
    for (const m of stripComments(main).matchAll(/var\((--[\w-]+)/g)) used.set(m[1]!, 'main.css')
    const missing = [...used].filter(([name]) => !defined.has(name)).map(([name, file]) => `${name} (${file})`)
    expect(missing).toEqual([])
  })
})
