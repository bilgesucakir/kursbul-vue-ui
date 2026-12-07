/**
 * A small Markdown parser for exactly what the legal texts use (src/legal/texts):
 * headings 1-3, paragraphs, bullet and numbered lists, tables, quotes, **bold**, *italic*, `code`, [text](target).
 * It returns plain data; src/components/LegalText.vue turns it into elements. Nothing here produces HTML.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; target: string }

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; children: Inline[] }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'ul'; items: Inline[][] }
  | { type: 'ol'; items: Inline[][] }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] }
  | { type: 'blockquote'; blocks: Block[] }
  /** The "Last updated: [PUBLICATION DATE]" line. The placeholder is dropped; the page shows the version instead. */
  | { type: 'updated' }

const TOKEN = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\s](?:[^*]*[^*\s])?)\*/g

export function parseInline(source: string): Inline[] {
  const out: Inline[] = []
  let last = 0
  for (const m of source.matchAll(TOKEN)) {
    const at = m.index ?? 0
    if (at > last) out.push({ type: 'text', text: source.slice(last, at) })
    if (m[1] !== undefined) out.push({ type: 'strong', children: parseInline(m[1]) })
    else if (m[2] !== undefined) out.push({ type: 'code', text: m[2] })
    else if (m[3] !== undefined && m[4] !== undefined) out.push({ type: 'link', text: m[3], target: m[4] })
    else if (m[5] !== undefined) out.push({ type: 'em', children: parseInline(m[5]) })
    last = at + m[0].length
  }
  if (last < source.length) out.push({ type: 'text', text: source.slice(last) })
  return out
}

const UPDATED = /^(?:Son güncelleme|Last updated):\s*\[[^\]]*\]\s*$/i
const HEADING = /^(#{1,3})\s+(.+?)\s*#*$/
const BULLET = /^[-*+]\s+(.*)$/
const NUMBERED = /^\d+[.)]\s+(.*)$/
const SEPARATOR = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/

function cells(line: string): string[] {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|')) s = s.slice(0, -1)
  return s.split('|').map((c) => c.trim())
}

function startsBlock(line: string, next: string | undefined): boolean {
  return (
    HEADING.test(line) ||
    BULLET.test(line) ||
    NUMBERED.test(line) ||
    line.startsWith('>') ||
    UPDATED.test(line) ||
    (line.startsWith('|') && next !== undefined && SEPARATOR.test(next.trim()))
  )
}

export function parseMarkdown(source: string): Block[] {
  return parseLines(source.replace(/\r\n?/g, '\n').split('\n'))
}

function parseLines(lines: string[]): Block[] {
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]!.trimEnd()
    const next = lines[i + 1]
    if (line.trim() === '') {
      i++
      continue
    }

    const heading = HEADING.exec(line)
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1]!.length as 1 | 2 | 3, children: parseInline(heading[2]!) })
      i++
      continue
    }

    if (UPDATED.test(line.trim())) {
      blocks.push({ type: 'updated' })
      i++
      continue
    }

    if (line.startsWith('>')) {
      const inner: string[] = []
      while (i < lines.length && lines[i]!.startsWith('>')) {
        inner.push(lines[i]!.replace(/^>\s?/, ''))
        i++
      }
      blocks.push({ type: 'blockquote', blocks: parseLines(inner) })
      continue
    }

    if (line.startsWith('|') && next !== undefined && SEPARATOR.test(next.trim())) {
      const header = cells(line).map(parseInline)
      i += 2
      const rows: Inline[][][] = []
      while (i < lines.length && lines[i]!.trim().startsWith('|')) {
        rows.push(cells(lines[i]!).map(parseInline))
        i++
      }
      blocks.push({ type: 'table', header, rows })
      continue
    }

    const listKind = BULLET.test(line) ? 'ul' : NUMBERED.test(line) ? 'ol' : null
    if (listKind) {
      const pattern = listKind === 'ul' ? BULLET : NUMBERED
      const items: string[] = []
      while (i < lines.length) {
        const l = lines[i]!.trimEnd()
        const m = pattern.exec(l)
        if (m) items.push(m[1]!)
        else if (/^\s+\S/.test(l) && items.length) items[items.length - 1] += ' ' + l.trim() // continuation line
        else break
        i++
      }
      blocks.push({ type: listKind, items: items.map(parseInline) })
      continue
    }

    // Paragraph: lines up to a blank line or the start of another block.
    const text: string[] = [line.trim()]
    i++
    while (i < lines.length && lines[i]!.trim() !== '' && !startsBlock(lines[i]!.trimEnd(), lines[i + 1])) {
      text.push(lines[i]!.trim())
      i++
    }
    blocks.push({ type: 'paragraph', children: parseInline(text.join(' ')) })
  }
  return blocks
}

/** The plain text of inline parts (used for the page title and for links that are shown as text). */
export function inlineText(parts: Inline[]): string {
  return parts
    .map((p) => (p.type === 'strong' || p.type === 'em' ? inlineText(p.children) : p.text))
    .join('')
}

/** Every inline part of a block list, depth first (tables and quotes included). */
export function allInlines(blocks: Block[]): Inline[] {
  const out: Inline[] = []
  const walk = (parts: Inline[]) => {
    for (const p of parts) {
      out.push(p)
      if (p.type === 'strong' || p.type === 'em') walk(p.children)
    }
  }
  for (const b of blocks) {
    if (b.type === 'heading' || b.type === 'paragraph') walk(b.children)
    else if (b.type === 'ul' || b.type === 'ol') b.items.forEach(walk)
    else if (b.type === 'table') [b.header, ...b.rows].forEach((row) => row.forEach(walk))
    else if (b.type === 'blockquote') out.push(...allInlines(b.blocks))
  }
  return out
}

/** Text left in square brackets that is not a link: a placeholder somebody forgot to fill in. */
export function findPlaceholders(blocks: Block[]): string[] {
  const found: string[] = []
  for (const p of allInlines(blocks)) {
    if (p.type === 'text') found.push(...(p.text.match(/\[[^\]]*\]/g) ?? []))
  }
  return found
}
