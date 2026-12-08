/**
 * The logic of Excel'den yükle (API doc 34 section 4, doc 29 section 6) without any screen: what the confirm summary says (it follows
 * the rows the person switched to Atla), which rows are sent on confirm, the words of a row in the preview and of the finished import.
 * The file itself is never read in the browser; everything here works on the answer of the check.
 */
import type { EquipmentImportCheck, EquipmentImportConfirmRequest, EquipmentImportResult, EquipmentImportRow } from '@/api/types'
import { lang, t } from '@/i18n'

export interface ImportPlan {
  /** The data rows the API read, before merging. */
  fileRows: number
  /** New item types that will be added (a new type with quantity 0 is still added). */
  created: { line: number; name: string; quantity: number }[]
  /** Existing items whose quantity goes up. */
  increases: { line: number; name: string; quantity: number; currentTotal: number; newTotal: number }[]
  /** Existing items in the file with quantity 0: nothing to add. */
  unchanged: { line: number; name: string }[]
  /** Rows the person switched to Atla. */
  skipped: { line: number; name: string }[]
  errors: { line: number; message: string }[]
  /** Rows that stand for several lines of the file with the same name (quantities summed); skipped rows are not listed. */
  merged: { line: number; name: string; lines: number[]; quantity: number }[]
  /** Evet, içe aktar is offered only when something would really be added. */
  canConfirm: boolean
}

export interface SummarySection {
  kind: 'new' | 'increase' | 'unchanged' | 'skipped' | 'error' | 'merged'
  heading: string
  items: string[]
  /** Short items are read as one line ("Top (12), Kaval çorap (100)"); the others one under the other. */
  inline: boolean
}

/** The rows that start switched to Atla: only what the API says is skipped (nothing, today); every other row starts as Ekle. */
export function initialSkips(check: EquipmentImportCheck): Set<number> {
  return new Set(check.rows.filter((r) => r.status !== 'ERROR' && r.skipped).map((r) => r.line))
}

/** A new set with the row switched to Atla (`skip` true) or back to Ekle. */
export function withSkip(skipped: ReadonlySet<number>, line: number, skip: boolean): Set<number> {
  const next = new Set(skipped)
  if (skip) next.add(line)
  else next.delete(line)
  return next
}

export function planImport(check: EquipmentImportCheck, skipped: ReadonlySet<number>): ImportPlan {
  const plan: ImportPlan = { fileRows: check.rowCount, created: [], increases: [], unchanged: [], skipped: [], errors: [], merged: [], canConfirm: false }
  for (const r of check.rows) {
    const name = r.name ?? ''
    if (r.status === 'ERROR') {
      plan.errors.push({ line: r.line, message: r.message ?? '' })
      continue
    }
    if (skipped.has(r.line)) {
      plan.skipped.push({ line: r.line, name })
      continue
    }
    const quantity = r.quantity ?? 0
    if (r.status === 'NEW') plan.created.push({ line: r.line, name, quantity })
    else if (quantity > 0) {
      const currentTotal = r.currentTotal ?? 0
      plan.increases.push({ line: r.line, name, quantity, currentTotal, newTotal: r.newTotal ?? currentTotal + quantity })
    } else plan.unchanged.push({ line: r.line, name })
    if (r.mergedLines && r.mergedLines.length > 1) plan.merged.push({ line: r.line, name, lines: r.mergedLines, quantity })
  }
  plan.canConfirm = plan.created.length + plan.increases.length > 0
  return plan
}

/** "3", "3 ve 9", "3, 5 ve 9": the lines of a merged row in the active language. */
export function joinLines(lines: number[]): string {
  const sorted = [...lines].sort((a, b) => a - b).map(String)
  if (sorted.length <= 1) return sorted.join('')
  return `${sorted.slice(0, -1).join(', ')} ${t.equipment.import.and} ${sorted[sorted.length - 1]}`
}

/** The confirm summary as sections (an error says the API's own message, which already starts with "Satır 7:"), in the order of doc 29: new, quantity up, (unchanged), skipped, errors, then the merged rows. */
export function summarySections(plan: ImportPlan): SummarySection[] {
  const m = t.equipment.import
  const out: SummarySection[] = []
  if (plan.created.length) out.push({ kind: 'new', heading: m.sumNew(plan.created.length), items: plan.created.map((c) => m.newItem(c.name, c.quantity)), inline: true })
  if (plan.increases.length) {
    out.push({ kind: 'increase', heading: m.sumIncrease(plan.increases.length), items: plan.increases.map((i) => m.increaseItem(i.name, i.currentTotal, i.newTotal)), inline: false })
  }
  if (plan.unchanged.length) out.push({ kind: 'unchanged', heading: m.sumUnchanged(plan.unchanged.length), items: plan.unchanged.map((u) => u.name), inline: true })
  if (plan.skipped.length) out.push({ kind: 'skipped', heading: m.sumSkipped(plan.skipped.length), items: plan.skipped.map((s) => s.name), inline: true })
  if (plan.errors.length) out.push({ kind: 'error', heading: m.sumErrors(plan.errors.length), items: plan.errors.map((e) => e.message), inline: false })
  if (plan.merged.length) {
    out.push({ kind: 'merged', heading: m.sumMerged(plan.merged.length), items: plan.merged.map((x) => m.mergedItem(x.name, joinLines(x.lines), x.quantity)), inline: false })
  }
  return out
}

/** The body of the confirm call: every row of the check that is not an ERROR, skipped ones too (the fingerprint covers them), with the token. */
export function confirmRequest(check: EquipmentImportCheck, skipped: ReadonlySet<number>): EquipmentImportConfirmRequest {
  return {
    checkToken: check.checkToken,
    rows: check.rows
      .filter((r) => r.status !== 'ERROR')
      .map((r) => ({ line: r.line, name: r.name ?? '', quantity: r.quantity ?? 0, note: r.note, skip: skipped.has(r.line) })),
  }
}

/** What a row says in the Durum column of the preview. An ERROR row says the API's own message (already in the right language). */
export function rowStatusText(r: EquipmentImportRow, skipped: ReadonlySet<number>): string {
  const m = t.equipment.import
  if (r.status === 'ERROR') return r.message ?? m.statusError
  if (r.status === 'NEW') return m.statusNew
  const current = r.currentTotal ?? 0
  return skipped.has(r.line) ? m.statusExistsSkipped(current) : m.statusExists(current, r.newTotal ?? current + (r.quantity ?? 0))
}

/** "Satır 3 ve 9 birleştirildi, toplam 25" for a merged row, else an empty string. */
export function mergedNote(r: EquipmentImportRow): string {
  return r.mergedLines && r.mergedLines.length > 1 ? t.equipment.import.merged(joinLines(r.mergedLines), r.quantity ?? 0) : ''
}

/** "3 malzeme tipi eklendi, 2 malzemenin adedi artırıldı, 1 satır atlandı." from the answer of the confirm. Zero counts are left out. */
export function importResultText(r: EquipmentImportResult): string {
  const m = t.equipment.import
  const parts: string[] = []
  if (r.createdCount > 0) parts.push(m.doneCreated(r.createdCount))
  if (r.increasedCount > 0) parts.push(m.doneIncreased(r.increasedCount))
  if (r.skippedCount > 0) parts.push(m.doneSkipped(r.skippedCount))
  if (r.unchangedCount > 0) parts.push(m.doneUnchanged(r.unchangedCount))
  if (parts.length === 0) return m.doneNothing
  const text = parts.join(', ')
  return `${text.charAt(0).toLocaleUpperCase(lang.value)}${text.slice(1)}.`
}
