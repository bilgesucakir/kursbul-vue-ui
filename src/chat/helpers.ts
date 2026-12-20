/**
 * Pure helpers of the chat screens (UI 9): merging pages of messages, grouping by day, short times, the list row's words.
 * Message bodies only pass through here as values; nothing is logged or stored.
 */
import { MESSAGE_MAX } from '@/api/chat'
import type { ApplicationEvent, ChatMessage, ChatSide, ConversationSort, ProviderConversation, UserConversation } from '@/api/chat'
import { lang, t } from '@/i18n'

export type AnyConversation = UserConversation | ProviderConversation

const ZONE = 'Europe/Istanbul'
const locale = (): string => (lang.value === 'en' ? 'en-GB' : 'tr-TR')
const dayKey = (d: Date): string => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(d)

export const SORTS: ConversationSort[] = ['NEWEST', 'OLDEST', 'NAME_ASC', 'NAME_DESC']

/** The sort from the address; anything unknown is the default. */
export function parseSort(raw: unknown): ConversationSort {
  const v = Array.isArray(raw) ? raw[0] : raw
  return SORTS.includes(v as ConversationSort) ? (v as ConversationSort) : 'NEWEST'
}

/** The id of a message list's end, for the `after` / `before` cursors. */
export const firstId = (items: ChatMessage[]): string | null => items[0]?.id ?? null
export const lastId = (items: ChatMessage[]): string | null => items[items.length - 1]?.id ?? null

/** Older messages go in front; a message that is already there is not added twice. */
export function mergeOlder(current: ChatMessage[], older: ChatMessage[]): ChatMessage[] {
  const have = new Set(current.map((m) => m.id))
  return [...older.filter((m) => !have.has(m.id)), ...current]
}

/** Newer messages go at the end; a message that is already there (a sent one, a repeated poll) is not added twice. */
export function mergeNewer(current: ChatMessage[], newer: ChatMessage[]): ChatMessage[] {
  const have = new Set(current.map((m) => m.id))
  return [...current, ...newer.filter((m) => !have.has(m.id))]
}

export type ThreadItem =
  | { kind: 'day'; key: string; label: string }
  | { kind: 'message'; key: string; message: ChatMessage }

/** "Bugün", "Dün" or the date ("9 Aralık 2026"), by Istanbul days. */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const key = dayKey(d)
  if (key === dayKey(now)) return t.chat.today
  if (key === dayKey(new Date(now.getTime() - 86_400_000))) return t.chat.yesterday
  return new Intl.DateTimeFormat(locale(), { dateStyle: 'long', timeZone: ZONE }).format(d)
}

/** Messages (oldest first) with a date line before the first message of each day. */
export function withDayLines(messages: ChatMessage[], now: Date = new Date()): ThreadItem[] {
  const out: ThreadItem[] = []
  let last = ''
  for (const m of messages) {
    const d = new Date(m.createdAt)
    const key = Number.isNaN(d.getTime()) ? last : dayKey(d)
    if (key !== last) {
      out.push({ kind: 'day', key: `day-${key}`, label: dayLabel(m.createdAt, now) })
      last = key
    }
    out.push({ kind: 'message', key: m.id, message: m })
  }
  return out
}

/** "14:05" in Istanbul time. */
export function clockTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONE }).format(d)
}

/** The list's short time: the clock today, "Dün" yesterday, else "9 Ara". */
export function shortTime(iso: string | null, now: Date = new Date()): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const key = dayKey(d)
  if (key === dayKey(now)) return clockTime(iso)
  if (key === dayKey(new Date(now.getTime() - 86_400_000))) return t.chat.yesterday
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', timeZone: ZONE }).format(d)
}

/** The other side's name: the kurum for a user, the account holder for a kurum. */
export function otherName(c: AnyConversation): string {
  return 'providerName' in c ? c.providerName : `${c.userFirstName} ${c.userLastName}`.trim()
}

/** A step line of an application (not a text message). A missing kind is TEXT. */
export const isStepLine = (m: ChatMessage): boolean => m.kind === 'APPLICATION_EVENT' && !!m.event

const stepWords = (status: string, viewer: ChatSide): string => (viewer === 'USER' ? t.chat.step.user : t.chat.step.provider)[status] ?? ''

/** "12 Aralık 17:00" in Istanbul time, in the active language. */
function tryoutWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONE }).format(d)
}

/** The wording of a step line as the viewer's side reads it: "Seçmeye çağrıldınız · 12 Aralık 17:00, Kadıköy · Kurs". */
export function stepText(event: ApplicationEvent, viewer: ChatSide): string {
  const parts = [stepWords(event.status, viewer)]
  if (event.status === 'TRYOUT_PENDING' && event.tryoutAt) {
    const when = tryoutWhen(event.tryoutAt)
    parts.push(event.tryoutPlace ? `${when}, ${event.tryoutPlace}` : when)
  }
  if (event.courseName) parts.push(event.courseName)
  return parts.filter(Boolean).join(' · ')
}

/** Where a step line leads: the application page of the viewer's side. */
export const stepLink = (applicationId: string, viewer: ChatSide): string =>
  `${viewer === 'USER' ? '/applications' : '/panel/applications'}/${encodeURIComponent(applicationId)}`

/** The last line of a list row; "Siz: " in front when the viewer's side wrote it. A step line shows its short wording. */
export function previewLine(c: AnyConversation, viewer: ChatSide): string {
  if (c.lastEvent) return [stepWords(c.lastEvent.status, viewer), c.lastEvent.courseName].filter(Boolean).join(' · ')
  const last = c.lastMessage
  if (!last) return ''
  return last.side === viewer ? `${t.chat.you}${last.preview}` : last.preview
}

/** The message as the API wants it: trimmed. */
export const trimBody = (text: string): string => text.trim()

export type BodyCheck = { ok: true; body: string } | { ok: false; error: string }

/** 1 to MESSAGE_MAX characters after trimming. */
export function checkBody(text: string): BodyCheck {
  const body = trimBody(text)
  if (!body) return { ok: false, error: t.chat.composer.required }
  if (body.length > MESSAGE_MAX) return { ok: false, error: t.chat.composer.tooLong(MESSAGE_MAX) }
  return { ok: true, body }
}

/** Characters left, shown only close to the limit (the last 200). Null before that. */
export function charsLeft(text: string): number | null {
  const left = MESSAGE_MAX - trimBody(text).length
  return left <= 200 ? left : null
}

/** Enter sends; Shift+Enter (and an IME confirming a character) is a new line. */
export function isSendKey(e: { key: string; shiftKey: boolean; isComposing?: boolean }): boolean {
  return e.key === 'Enter' && !e.shiftKey && !e.isComposing
}

/** Newest first for the list: used when a row moves up after a message. */
export function bumpToTop<T extends { id: string }>(items: T[], row: T): T[] {
  return [row, ...items.filter((c) => c.id !== row.id)]
}

/** Design 3.0: a kurum's accent among the five type colours, the same every time (a stable hash of its id): the class sets --hue. */
export function hueClass(id: string): string {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.codePointAt(0)!) >>> 0
  return `hue-${h % 5}`
}
