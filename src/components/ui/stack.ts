import type { Directive } from 'vue'

/**
 * `v-stack` on a `<table>`: on phones the rows become small cards instead of scrolling sideways (pattern "Table / list", DESIGN.md 5).
 * The CSS lives in main.css (`table.stack`); this directive adds the class and copies each header cell's text into the cells below it
 * as `data-label`, which the card shows in front of the value. A header without text gives an empty label (the cell shows only its value).
 */
export function stackLabels(table: HTMLTableElement): void {
  table.classList.add('stack')
  const heads = Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent?.trim() ?? '')
  for (const row of Array.from(table.querySelectorAll('tbody tr'))) {
    Array.from(row.children).forEach((cell, i) => {
      const label = heads[i] ?? ''
      if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label)
    })
  }
}

export const vStack: Directive<HTMLTableElement> = {
  mounted: stackLabels,
  updated: stackLabels,
}
