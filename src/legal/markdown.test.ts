import { describe, expect, it } from 'vitest'
import { docByFile, legalDocs, resolveLink } from './legalDocs'
import { allInlines, findPlaceholders, parseInline, parseMarkdown } from './markdown'

const texts = import.meta.glob('./texts/*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe('parseMarkdown', () => {
  it('reads headings 1 to 3', () => {
    expect(parseMarkdown('# A\n\n## B\n\n### C')).toEqual([
      { type: 'heading', level: 1, children: [{ type: 'text', text: 'A' }] },
      { type: 'heading', level: 2, children: [{ type: 'text', text: 'B' }] },
      { type: 'heading', level: 3, children: [{ type: 'text', text: 'C' }] },
    ])
  })

  it('joins the lines of a paragraph and splits on blank lines', () => {
    const blocks = parseMarkdown('one\ntwo\n\nthree')
    expect(blocks).toEqual([
      { type: 'paragraph', children: [{ type: 'text', text: 'one two' }] },
      { type: 'paragraph', children: [{ type: 'text', text: 'three' }] },
    ])
  })

  it('reads bullet and numbered lists', () => {
    const blocks = parseMarkdown('- a\n- b\n\n1. x\n2. y')
    expect(blocks[0]).toMatchObject({ type: 'ul' })
    expect(blocks[1]).toMatchObject({ type: 'ol' })
    expect(blocks[0]!.type === 'ul' && blocks[0]!.items).toHaveLength(2)
    expect(blocks[1]!.type === 'ol' && blocks[1]!.items).toHaveLength(2)
  })

  it('reads a table with a header, a separator and rows', () => {
    const [table] = parseMarkdown('| Name | Use |\n|---|---|\n| `a` | **b** |\n| c | d |')
    expect(table).toMatchObject({ type: 'table' })
    if (table?.type !== 'table') throw new Error('not a table')
    expect(table.header).toEqual([[{ type: 'text', text: 'Name' }], [{ type: 'text', text: 'Use' }]])
    expect(table.rows).toHaveLength(2)
    expect(table.rows[0]![0]).toEqual([{ type: 'code', text: 'a' }])
    expect(table.rows[0]![1]).toEqual([{ type: 'strong', children: [{ type: 'text', text: 'b' }] }])
  })

  it('reads a quote, with its inner inline parts', () => {
    const [quote] = parseMarkdown('> ☐ I am **sure**\n> second line')
    expect(quote).toMatchObject({ type: 'blockquote' })
    if (quote?.type !== 'blockquote') throw new Error('not a quote')
    expect(quote.blocks).toHaveLength(1)
    expect(quote.blocks[0]).toMatchObject({ type: 'paragraph' })
    expect(allInlines(quote.blocks)).toContainEqual({ type: 'strong', children: [{ type: 'text', text: 'sure' }] })
  })

  it('reads bold and italic', () => {
    expect(parseInline('a **b** *c* d')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'strong', children: [{ type: 'text', text: 'b' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'c' }] },
      { type: 'text', text: ' d' },
    ])
  })

  it('replaces the date placeholder line with an "updated" block (TR and EN)', () => {
    expect(parseMarkdown('text\n\nSon güncelleme: [YAYIN TARİHİ]')).toEqual([
      { type: 'paragraph', children: [{ type: 'text', text: 'text' }] },
      { type: 'updated' },
    ])
    expect(parseMarkdown('Last updated: [PUBLICATION DATE]')).toEqual([{ type: 'updated' }])
  })

  it('keeps any other [placeholder] as visible text and reports it', () => {
    const blocks = parseMarkdown('Address: [ADRES]')
    expect(blocks).toEqual([{ type: 'paragraph', children: [{ type: 'text', text: 'Address: [ADRES]' }] }])
    expect(findPlaceholders(blocks)).toEqual(['[ADRES]'])
  })

  it('does not treat a real link as a placeholder', () => {
    expect(findPlaceholders(parseMarkdown('see [Privacy](privacy-notice.md)'))).toEqual([])
  })
})

describe('links', () => {
  it('parses [text](target) with the target kept as written', () => {
    expect(parseInline('[A](privacy-notice.md)')).toEqual([{ type: 'link', text: 'A', target: 'privacy-notice.md' }])
  })

  it('maps a text file name to its route', () => {
    expect(resolveLink('kvkk-aydinlatma-metni.md')).toEqual({ kind: 'internal', path: '/yasal/aydinlatma-metni' })
    expect(resolveLink('privacy-notice.md')).toEqual({ kind: 'internal', path: '/en/legal/privacy-notice' })
  })

  it('makes an https address an external link', () => {
    expect(resolveLink('https://example.com/x')).toEqual({ kind: 'external', href: 'https://example.com/x' })
  })

  it('shows javascript:, http:, mailto: and unknown targets as plain text', () => {
    for (const target of ['javascript:alert(1)', 'http://example.com', 'mailto:a@example.com', 'unknown.md', 'data:text/html,x']) {
      expect(resolveLink(target)).toEqual({ kind: 'plain' })
    }
  })
})

describe('the ten legal texts', () => {
  it('are all present (5 Turkish, 5 English) and match the document list', () => {
    const files = Object.keys(texts).map((p) => p.replace('./texts/', ''))
    expect(files).toHaveLength(10)
    for (const d of legalDocs) expect(files).toContain(`${d.lang}/${d.file}`)
  })

  it('has unique addresses and every text has a counterpart in the other language', () => {
    expect(new Set(legalDocs.map((d) => d.path)).size).toBe(10)
    for (const d of legalDocs) expect(docByFile(d.otherFile)?.otherFile).toBe(d.file)
  })

  for (const [path, source] of Object.entries(texts)) {
    describe(path, () => {
      const blocks = parseMarkdown(source)

      it('parses with a title, no leftover markers and only the date placeholder', () => {
        expect(blocks[0]).toMatchObject({ type: 'heading', level: 1 })
        // the two consent texts and the guardian declaration have no date line
        expect(blocks.filter((b) => b.type === 'updated').length).toBeLessThanOrEqual(1)
        expect(findPlaceholders(blocks)).toEqual([])
        const text = allInlines(blocks).filter((p) => p.type === 'text').map((p) => p.text).join('')
        expect(text).not.toMatch(/\*\*|\]\(/)
      })

      it('only links to known routes or https addresses', () => {
        const lang = path.includes('/en/') ? 'en' : 'tr'
        for (const p of allInlines(blocks)) {
          if (p.type !== 'link') continue
          const r = resolveLink(p.target)
          expect(r.kind, `${p.target} in ${path}`).not.toBe('plain')
          if (p.target.endsWith('.md')) expect(docByFile(p.target)?.lang).toBe(lang)
        }
      })
    })
  }
})
