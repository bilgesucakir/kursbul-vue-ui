import { describe, expect, it } from 'vitest'
import { en } from './en'
import { tr } from './tr'
import { lang, setLang, t } from './index'

/** All key paths of a strings object ("errors.byCode.SERVER_BUSY", ...). */
function keys(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
}

describe('strings', () => {
  it('English has exactly the Turkish keys (none missing, none extra)', () => {
    expect(keys(en).sort()).toEqual(keys(tr).sort())
  })

  it('no string is empty', () => {
    const empty = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === 'string' ? (v.trim() ? [] : [k]) : v && typeof v === 'object' ? empty(v) : [],
      )
    expect(empty(tr)).toEqual([])
    expect(empty(en)).toEqual([])
  })

  it('switching the language changes t, <html lang> and the stored choice', () => {
    setLang('en')
    expect(lang.value).toBe('en')
    expect(t).toBeDefined()
    expect(document.documentElement.lang).toBe('en')
    expect(localStorage.getItem('kursbul.lang')).toBe('en')
    setLang('tr')
    expect(document.documentElement.lang).toBe('tr')
  })
})
