import type { Directive } from 'vue'

/**
 * `v-stack` on a `<table>`: on phones the rows become small cards instead of scrolling sideways (pattern "Table / list", DESIGN.md 5).
 * The CSS lives in main.css (`table.stack`); this directive adds the class, copies each header cell's text into the cells below it
 * as `data-label`, which the card shows in front of the value, and marks two kinds of cell for the card:
 *   - `data-status`: a cell with nothing but status pills (not the first cell): it moves to the right end of the title row
 *   - `data-actions`: a cell with nothing but buttons or button-links (and a quiet word like "Depoda yok"): no label, the buttons share the row in equal widths
 * A header without text gives an empty label (the cell shows only its value).
 */
const squeeze = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, '')

/** True when the cell holds at least one `selector` match and no text outside the matches. */
export function onlyHolds(cell: Element, selector: string): boolean {
  const found = Array.from(cell.querySelectorAll(selector))
  if (found.length === 0) return false
  return squeeze(cell.textContent) === squeeze(found.map((el) => el.textContent).join(''))
}

function mark(cell: Element, name: string, on: boolean): void {
  if (on && !cell.hasAttribute(name)) cell.setAttribute(name, '')
  else if (!on && cell.hasAttribute(name)) cell.removeAttribute(name)
}

export function stackLabels(table: HTMLTableElement): void {
  table.classList.add('stack')
  const heads = Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent?.trim() ?? '')
  for (const row of Array.from(table.querySelectorAll('tbody tr'))) {
    let statusDone = false
    Array.from(row.children).forEach((cell, i) => {
      const actions = i > 0 && !!cell.querySelector('button, a.btn') && onlyHolds(cell, 'button, a.btn, .muted')
      const status = !actions && i > 0 && !statusDone && onlyHolds(cell, '.pill')
      if (status) statusDone = true
      mark(cell, 'data-actions', actions)
      mark(cell, 'data-status', status)
      const label = actions ? '' : (heads[i] ?? '')
      if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label)
    })
  }
}

export const vStack: Directive<HTMLTableElement> = {
  mounted: stackLabels,
  updated: stackLabels,
}
