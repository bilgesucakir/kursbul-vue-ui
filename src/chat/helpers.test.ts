import { describe, expect, it } from 'vitest'
import type { ChatMessage, ProviderConversation, UserConversation } from '@/api/chat'
import { setLang } from '@/i18n'
import { ApiError } from '@/api/client'
import { chatErrorMessage, shouldReload } from './errors'
import {
  bumpToTop, charsLeft, checkBody, clockTime, dayLabel, firstId, isSendKey, lastId, mergeNewer, mergeOlder, otherName,
  parseSort, previewLine, shortTime, withDayLines,
} from './helpers'

setLang('tr')

const NOW = new Date('2026-12-09T12:00:00Z')
const msg = (id: string, createdAt: string, over: Partial<ChatMessage> = {}): ChatMessage => ({
  id, side: 'USER', own: true, senderName: null, body: `m${id}`, courseId: null, createdAt, ...over,
})
const base = { id: 'c1', courseId: null, courseName: null, startedBy: 'USER' as const, lastMessageAt: null, lastMessage: null, unreadCount: 0, blockedByMe: false, canSend: true, createdAt: '2026-12-01T10:00:00Z' }
const userConv: UserConversation = { ...base, providerId: 'p1', providerName: 'Demo Kulüp' }
const provConv: ProviderConversation = { ...base, userFirstName: 'Elif', userLastName: 'Kaya' }

describe('merging pages of messages', () => {
  it('puts older messages in front and newer ones at the end, without doubles', () => {
    const cur = [msg('2', '2026-12-09T08:00:00Z'), msg('3', '2026-12-09T08:01:00Z')]
    expect(mergeOlder(cur, [msg('0', '2026-12-08T08:00:00Z'), msg('1', '2026-12-08T09:00:00Z'), msg('2', '2026-12-09T08:00:00Z')]).map((m) => m.id)).toEqual(['0', '1', '2', '3'])
    expect(mergeNewer(cur, [msg('3', '2026-12-09T08:01:00Z'), msg('4', '2026-12-09T08:02:00Z')]).map((m) => m.id)).toEqual(['2', '3', '4'])
    expect(firstId(cur)).toBe('2')
    expect(lastId(cur)).toBe('3')
    expect(firstId([])).toBeNull()
  })
})

describe('days', () => {
  it('says Bugün, Dün and the date by Istanbul days', () => {
    expect(dayLabel('2026-12-09T08:00:00Z', NOW)).toBe('Bugün')
    expect(dayLabel('2026-12-08T22:00:00Z', NOW)).toBe('Bugün') // 01:00 on the 9th in Istanbul
    expect(dayLabel('2026-12-08T10:00:00Z', NOW)).toBe('Dün')
    expect(dayLabel('2026-12-01T10:00:00Z', NOW)).toBe('1 Aralık 2026')
    expect(dayLabel('nope', NOW)).toBe('')
  })

  it('adds one date line before the first message of each day', () => {
    const items = withDayLines([msg('1', '2026-12-08T10:00:00Z'), msg('2', '2026-12-08T11:00:00Z'), msg('3', '2026-12-09T08:00:00Z')], NOW)
    expect(items.map((i) => (i.kind === 'day' ? `day:${i.label}` : i.message.id))).toEqual(['day:Dün', '1', '2', 'day:Bugün', '3'])
  })

  it('shows short times', () => {
    expect(clockTime('2026-12-09T08:05:00Z')).toBe('11:05')
    expect(shortTime('2026-12-09T08:05:00Z', NOW)).toBe('11:05')
    expect(shortTime('2026-12-08T08:05:00Z', NOW)).toBe('Dün')
    expect(shortTime('2026-12-01T08:05:00Z', NOW)).toBe('1 Ara')
    expect(shortTime(null, NOW)).toBe('')
  })
})

describe('list rows', () => {
  it('names the other side and prefixes our own last line with "Siz: "', () => {
    expect(otherName(userConv)).toBe('Demo Kulüp')
    expect(otherName(provConv)).toBe('Elif Kaya')
    const own = { ...userConv, lastMessage: { preview: 'Merhaba', side: 'USER' as const, createdAt: '2026-12-09T08:00:00Z' } }
    expect(previewLine(own, 'USER')).toBe('Siz: Merhaba')
    expect(previewLine(own, 'PROVIDER')).toBe('Merhaba')
    expect(previewLine(userConv, 'USER')).toBe('')
  })

  it('moves a row to the top', () => {
    expect(bumpToTop([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { id: 'c' }).map((x) => x.id)).toEqual(['c', 'a', 'b'])
  })

  it('reads the sort from the address, anything else is NEWEST', () => {
    expect(parseSort('NAME_DESC')).toBe('NAME_DESC')
    expect(parseSort(['OLDEST'])).toBe('OLDEST')
    expect(parseSort('x')).toBe('NEWEST')
    expect(parseSort(undefined)).toBe('NEWEST')
  })
})

describe('the message box', () => {
  it('trims and checks 1 to 2000 characters', () => {
    expect(checkBody('  merhaba  ')).toEqual({ ok: true, body: 'merhaba' })
    expect(checkBody('   ').ok).toBe(false)
    expect(checkBody('a'.repeat(2000)).ok).toBe(true)
    expect(checkBody(`  ${'a'.repeat(2001)}  `).ok).toBe(false)
    expect(checkBody(`  ${'a'.repeat(2000)}  `).ok).toBe(true)
  })

  it('counts what is left only near the limit', () => {
    expect(charsLeft('merhaba')).toBeNull()
    expect(charsLeft('a'.repeat(1900))).toBe(100)
    expect(charsLeft('a'.repeat(2005))).toBe(-5)
  })

  it('sends on Enter, not on Shift+Enter', () => {
    expect(isSendKey({ key: 'Enter', shiftKey: false })).toBe(true)
    expect(isSendKey({ key: 'Enter', shiftKey: true })).toBe(false)
    expect(isSendKey({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false)
    expect(isSendKey({ key: 'a', shiftKey: false })).toBe(false)
  })
})

describe('errors in words', () => {
  it('uses our own text by code and reloads after a block', () => {
    expect(chatErrorMessage(new ApiError(404, 'PROVIDER_NOT_FOUND', ''))).toBe('Bu kuruma mesaj gönderilemiyor.')
    expect(chatErrorMessage(new ApiError(409, 'OWN_PROVIDER', ''))).toContain('Yönettiğiniz')
    expect(chatErrorMessage(new ApiError(409, 'CONVERSATION_EXISTS', ''))).toContain('tekrar deneyin')
    expect(chatErrorMessage(new ApiError(429, 'SOMETHING', ''))).toContain('Biraz bekleyip')
    expect(shouldReload(new ApiError(409, 'CONVERSATION_BLOCKED', ''))).toBe(true)
    expect(shouldReload(new ApiError(429, 'TOO_MANY_REQUESTS', ''))).toBe(false)
  })
})
