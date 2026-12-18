import { describe, expect, it } from 'vitest'
import { onlyHolds, stackLabels } from './stack'

function table(rowHtml: string, heads = ['Kurs', 'Durum', 'İşlemler']): HTMLTableElement {
  const t = document.createElement('table')
  t.innerHTML = `<thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody><tr>${rowHtml}</tr></tbody>`
  stackLabels(t)
  return t
}

describe('v-stack marks the cells of a phone card', () => {
  it('copies the header text into data-label', () => {
    const t = table('<td>Voleybol</td><td>x</td><td>y</td>')
    const cells = Array.from(t.querySelectorAll('td'))
    expect(cells.map((c) => c.getAttribute('data-label'))).toEqual(['Kurs', 'Durum', 'İşlemler'])
    expect(t.classList.contains('stack')).toBe(true)
  })

  it('a cell with nothing but status pills (not the first) is the status of the title row', () => {
    const t = table('<td>Voleybol</td><td><span class="pill ok"><span class="dot"></span><span>Yayında</span></span></td><td>y</td>')
    const [name, status, other] = Array.from(t.querySelectorAll('td'))
    expect(status!.hasAttribute('data-status')).toBe(true)
    expect(name!.hasAttribute('data-status')).toBe(false)
    expect(other!.hasAttribute('data-status')).toBe(false)
  })

  it('a pill next to other text stays a normal detail line', () => {
    const t = table('<td>Voleybol</td><td><span class="pill">Taslak</span> İndirimli</td><td>y</td>')
    expect(t.querySelectorAll('td')[1]!.hasAttribute('data-status')).toBe(false)
  })

  it('a cell with only buttons has no label and is marked for equal-width buttons', () => {
    const t = table('<td>Matkap</td><td>3</td><td><div class="btn-row"><a class="btn secondary">Ver</a><button type="button" class="btn">Geri al</button></div></td>')
    const actions = t.querySelectorAll('td')[2]!
    expect(actions.hasAttribute('data-actions')).toBe(true)
    expect(actions.getAttribute('data-label')).toBe('')
  })

  it('a quiet word like "Depoda yok" may stand among the buttons', () => {
    const t = table('<td>Matkap</td><td>3</td><td><span class="muted">Depoda yok</span><a class="btn secondary">Adet artır</a></td>')
    expect(t.querySelectorAll('td')[2]!.hasAttribute('data-actions')).toBe(true)
  })

  it('a text-only cell is not an actions cell, and the marks leave when the content changes', () => {
    const t = table('<td>Matkap</td><td>3</td><td><a class="btn">Ver</a></td>')
    const cell = t.querySelectorAll('td')[2]!
    expect(cell.hasAttribute('data-actions')).toBe(true)
    cell.textContent = 'sadece yazı'
    stackLabels(t)
    expect(cell.hasAttribute('data-actions')).toBe(false)
    expect(cell.getAttribute('data-label')).toBe('İşlemler')
  })

  it('onlyHolds needs a match and no loose text', () => {
    const d = document.createElement('div')
    d.innerHTML = '<span class="pill">A</span>'
    expect(onlyHolds(d, '.pill')).toBe(true)
    d.innerHTML = 'x <span class="pill">A</span>'
    expect(onlyHolds(d, '.pill')).toBe(false)
    d.innerHTML = 'x'
    expect(onlyHolds(d, '.pill')).toBe(false)
  })
})
