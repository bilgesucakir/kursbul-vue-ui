/**
 * Working hours of a kurum (docs/tabs/panel-provider.md 1a, API doc 15 "Working hours"):
 * seven days, one time range each, and one flag for public holidays.
 *
 * The picker offers four ways to fill the days (Hafta içi, Hafta sonu, Her gün, Özel seçim). The API only knows the seven
 * days, so the mode is never stored: it is detected from the days when they are loaded and decides how they are built when
 * they are sent. This file has no Vue in it, so it can be tested alone.
 */
import type { WeekdayName, WorkingHours, WorkingHoursDay } from '@/api/types'
import { t } from '@/i18n'

/** Monday first, the order of the API answer. The index in this list is the index of a day everywhere below. */
export const WEEKDAY_NAMES: WeekdayName[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']

export type HoursMode = 'WEEKDAYS' | 'WEEKEND' | 'EVERY_DAY' | 'CUSTOM'
export const HOURS_MODES: HoursMode[] = ['WEEKDAYS', 'WEEKEND', 'EVERY_DAY', 'CUSTOM']
type ShortcutMode = Exclude<HoursMode, 'CUSTOM'>

/** The days (indexes) each shortcut covers. */
const MODE_DAYS: Record<ShortcutMode, readonly number[]> = {
  WEEKDAYS: [0, 1, 2, 3, 4],
  WEEKEND: [5, 6],
  EVERY_DAY: [0, 1, 2, 3, 4, 5, 6],
}

export interface TimeRange {
  opensAt: string
  closesAt: string
}

/** What "Çalışma saatlerini ekle" starts with. */
export const DEFAULT_RANGE: Readonly<TimeRange> = { opensAt: '09:00', closesAt: '18:00' }

/** One day in the form. A closed day keeps its times, so ticking it again brings them back; they are not sent. */
export interface DayForm extends TimeRange {
  open: boolean
}

export interface HoursForm {
  /** False until the kurum has hours or the person adds them: nothing is sent then (the API keeps what it has). */
  enabled: boolean
  mode: HoursMode
  /** The one range of the three shortcut modes. */
  range: TimeRange
  /** Seven days, Monday first. Used by Özel seçim. */
  days: DayForm[]
  publicHolidaysClosed: boolean
}

/** Field key to message. `range` is the shortcut range, `day.N` is row N (0 = Monday) of Özel seçim. */
export type HoursErrors = Partial<Record<string, string>>

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
export const isTime = (v: string): boolean => TIME_RE.test(v)
/** "08:00:00" to "08:00"; anything else is kept. */
const hhmm = (v: string | null | undefined): string => (v ?? '').slice(0, 5)

const copyRange = (r: TimeRange): TimeRange => ({ opensAt: r.opensAt, closesAt: r.closesAt })

function daysFromMode(mode: ShortcutMode, range: TimeRange): DayForm[] {
  const covered = MODE_DAYS[mode]
  return WEEKDAY_NAMES.map((_, i) => ({ open: covered.includes(i), ...copyRange(range) }))
}

export function emptyHoursForm(): HoursForm {
  return {
    enabled: false,
    mode: 'WEEKDAYS',
    range: copyRange(DEFAULT_RANGE),
    days: daysFromMode('WEEKDAYS', DEFAULT_RANGE),
    publicHolidaysClosed: true,
  }
}

// ---- from the API to the form ----

/**
 * Which mode the seven days are: Hafta içi (Monday to Friday open with one shared range, the weekend closed),
 * Hafta sonu (the other way round), Her gün (all seven open with one range), or else Özel seçim.
 * `range` is the shared range, or for Özel seçim the first open day's range (or the default when nothing is open).
 */
export function detectMode(days: readonly WorkingHoursDay[]): { mode: HoursMode; range: TimeRange } {
  const byIndex = WEEKDAY_NAMES.map((name) => days.find((d) => d.day === name))
  const open = byIndex.map((d) => !!d?.open && isTime(hhmm(d.opensAt)) && isTime(hhmm(d.closesAt)))
  const rangeOf = (i: number): TimeRange => ({ opensAt: hhmm(byIndex[i]?.opensAt), closesAt: hhmm(byIndex[i]?.closesAt) })
  const firstOpen = open.indexOf(true)
  const first: TimeRange = firstOpen >= 0 ? rangeOf(firstOpen) : copyRange(DEFAULT_RANGE)

  for (const mode of ['WEEKDAYS', 'WEEKEND', 'EVERY_DAY'] as const) {
    const covered = MODE_DAYS[mode]
    const exact = open.every((isOpen, i) => isOpen === covered.includes(i))
    if (!exact) continue
    const head = rangeOf(covered[0]!)
    if (covered.every((i) => rangeOf(i).opensAt === head.opensAt && rangeOf(i).closesAt === head.closesAt)) return { mode, range: head }
  }
  return { mode: 'CUSTOM', range: first }
}

export function hoursToForm(wh: WorkingHours | null | undefined): HoursForm {
  const f = emptyHoursForm()
  if (!wh) return f
  const { mode, range } = detectMode(wh.days)
  f.enabled = true
  f.mode = mode
  f.range = range
  f.days = WEEKDAY_NAMES.map((name) => {
    const d = wh.days.find((x) => x.day === name)
    const usable = !!d?.open && isTime(hhmm(d.opensAt)) && isTime(hhmm(d.closesAt))
    // A closed day shows the shared range, so ticking it gives a sensible start.
    return usable ? { open: true, opensAt: hhmm(d.opensAt), closesAt: hhmm(d.closesAt) } : { open: false, ...copyRange(range) }
  })
  f.publicHolidaysClosed = wh.publicHolidaysClosed
  return f
}

// ---- from the form to the API ----

/** The seven days for a mode and range. For Özel seçim the rows of `custom` are used (a closed row sends no times). */
export function buildDays(mode: HoursMode, range: TimeRange, custom: readonly DayForm[] = []): WorkingHoursDay[] {
  const rows = mode === 'CUSTOM' ? custom : daysFromMode(mode, range)
  return WEEKDAY_NAMES.map((day, i) => {
    const r = rows[i]
    return r?.open
      ? { day, open: true, opensAt: r.opensAt, closesAt: r.closesAt }
      : { day, open: false, opensAt: null, closesAt: null }
  })
}

/** The `workingHours` of the request, or undefined when the kurum has no hours and did not add any (the key is then left out). */
export function hoursToRequest(f: HoursForm): WorkingHours | undefined {
  if (!f.enabled) return undefined
  return { days: buildDays(f.mode, f.range, f.days), publicHolidaysClosed: f.publicHolidaysClosed }
}

/** A string that changes exactly when what would be sent changes (for "unsaved changes"). */
export function hoursSnapshot(f: HoursForm): string {
  return JSON.stringify(hoursToRequest(f) ?? null)
}

/**
 * Switching modes. Shortcut to Özel seçim keeps what was shown (the days are written out). Özel seçim to a shortcut takes the
 * first open day's range, or the default when no day is open. Shortcut to shortcut keeps the range.
 */
export function changeMode(f: HoursForm, next: HoursMode): void {
  if (f.mode === next) return
  if (f.mode !== 'CUSTOM' && next === 'CUSTOM') {
    f.days = daysFromMode(f.mode, f.range)
  } else if (f.mode === 'CUSTOM' && next !== 'CUSTOM') {
    const i = f.days.findIndex((d) => d.open)
    f.range = i >= 0 ? { opensAt: f.days[i]!.opensAt, closesAt: f.days[i]!.closesAt } : copyRange(DEFAULT_RANGE)
  }
  f.mode = next
}

/** "Çalışma saatlerini ekle": turns the picker on with Hafta içi 09:00–18:00. */
export function startHours(f: HoursForm): void {
  f.enabled = true
  f.mode = 'WEEKDAYS'
  f.range = copyRange(DEFAULT_RANGE)
  f.days = daysFromMode('WEEKDAYS', DEFAULT_RANGE)
}

// ---- checks ----

function checkRange(r: TimeRange): string | null {
  if (!isTime(r.opensAt) || !isTime(r.closesAt)) return t.provider.hours.v.timesRequired
  return r.closesAt > r.opensAt ? null : t.provider.hours.v.order
}

/**
 * The checks of the API, before anything is sent: an open day needs both times and the closing time after the opening time.
 * A shortcut mode always has open days (its range applies to them), so "at least one open day" can only fail in Özel seçim,
 * and there it is allowed: a kurum may say it is closed every day. Nothing is checked while the picker is off.
 */
export function validateHours(f: HoursForm): HoursErrors {
  const e: HoursErrors = {}
  if (!f.enabled) return e
  if (f.mode === 'CUSTOM') {
    f.days.forEach((d, i) => {
      if (!d.open) return
      const m = checkRange(d)
      if (m) e[`day.${i}`] = m
    })
  } else {
    const m = checkRange(f.range)
    if (m) e.range = m
  }
  return e
}

// ---- the text ----

const dash = '–'

function groupLabel(first: number, last: number): string {
  const h = t.provider.hours
  if (first === 0 && last === 6) return h.modes.EVERY_DAY
  if (first === 0 && last === 4) return h.modes.WEEKDAYS
  if (first === 5 && last === 6) return h.modes.WEEKEND
  if (first === last) return t.courses.days[first]!
  return `${h.short[first]}${dash}${h.short[last]}`
}

/**
 * The hours as short lines in the active language, one for each run of days with the same range, then the holiday line:
 * ["Hafta içi 08:00–17:00", "Cumartesi 08:00–12:00", "Pazar kapalı", "Resmi tatillerde kapalı"].
 * Runs of closed days are grouped too ("Hafta sonu kapalı"). Join the lines with `, ` for one line (see `hoursSummaryText`).
 */
export function hoursSummary(wh: WorkingHours): string[] {
  const h = t.provider.hours
  const key = (i: number): string => {
    const d = wh.days.find((x) => x.day === WEEKDAY_NAMES[i])
    return d?.open ? `${hhmm(d.opensAt)}${dash}${hhmm(d.closesAt)}` : ''
  }
  const lines: string[] = []
  let start = 0
  for (let i = 1; i <= 7; i++) {
    if (i < 7 && key(i) === key(start)) continue
    const k = key(start)
    lines.push(`${groupLabel(start, i - 1)} ${k || h.closedWord}`)
    start = i
  }
  lines.push(wh.publicHolidaysClosed ? h.holidaysClosed : h.holidaysOpen)
  return lines
}

/** The same on one line: "Hafta içi 08:00–17:00, Pazar kapalı, Resmi tatillerde kapalı". */
export function hoursSummaryText(wh: WorkingHours): string {
  return hoursSummary(wh).join(', ')
}
