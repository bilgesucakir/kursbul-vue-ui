/**
 * Chat and reports (API doc 21). One thread per kurum and user account. The user may write to any public kurum;
 * a kurum starts a thread only from an application. Ids come from the caller, in the path (no /me).
 * Message bodies are personal data: never put them in an address, a log or storage.
 */
import { LIST_SIZE } from '@/pageSize'
import { api } from './client'
import type { ImageResponse, Paged } from './types'

const enc = encodeURIComponent

export type ChatSide = 'USER' | 'PROVIDER'

export type ApplicationEventStatus =
  | 'SUBMITTED' | 'IN_REVIEW' | 'TRYOUT_PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'LEFT' | 'REMOVED' | 'COURSE_DELETED'

/** A step of an application, shown as a quiet line in the thread. */
export interface ApplicationEvent {
  applicationId: string
  status: ApplicationEventStatus
  courseId: string | null
  courseName: string | null
  tryoutAt: string | null
  tryoutPlace: string | null
}

/** The newest item of a conversation when it is a step line (the list shows its short wording). */
export interface LastEvent {
  status: ApplicationEventStatus
  courseName: string | null
}

export interface LastMessage {
  /** First 100 characters. */
  preview: string
  side: ChatSide
  createdAt: string
}

interface ConversationBase {
  id: string
  courseId: string | null
  courseName: string | null
  startedBy: ChatSide
  lastMessageAt: string | null
  lastMessage: LastMessage | null
  /** Set when the newest item is a step line; absent in old answers. */
  lastEvent?: LastEvent | null
  unreadCount: number
  /** Only whether this side blocked; who blocked is never said. */
  blockedByMe: boolean
  /** False while either side has blocked, or the kurum is switched off. */
  canSend: boolean
  createdAt: string
}

/** The user's view: the other side is the kurum, by name only. */
export interface UserConversation extends ConversationBase {
  providerId: string
  providerName: string
  /** The kurum's logo (null when it has none). */
  providerLogo?: ImageResponse | null
}

/** The kurum's view: the other side is the account holder's first and last name, nothing else. */
export interface ProviderConversation extends ConversationBase {
  userFirstName: string
  userLastName: string
}

export interface ChatMessage {
  id: string
  side: ChatSide
  /** Written by the viewer's side. */
  own: boolean
  /** The kurum's name for kurum messages; the account holder's name for user messages in the kurum's view; null on one's own user messages. */
  senderName: string | null
  /** Null on a step line. */
  body: string | null
  /** A missing kind (old answers) is TEXT. */
  kind?: 'TEXT' | 'APPLICATION_EVENT'
  event?: ApplicationEvent | null
  courseId: string | null
  createdAt: string
}

/** Always oldest first inside a page. */
export interface MessagePage {
  items: ChatMessage[]
  hasMore: boolean
}

export interface MessageCursor {
  /** Older than this message id (scrolling back). */
  before?: string
  /** Newer than this message id (polling). */
  after?: string
  size?: number
}

export type ConversationSort = 'NEWEST' | 'OLDEST' | 'NAME_ASC' | 'NAME_DESC'

export interface BlockedProvider {
  providerId: string
  providerName: string
  conversationId: string
  blockedAt: string
}

/** REVIEW is refused by the API (reviews are not built). */
export type ReportTarget = 'MESSAGE' | 'COURSE' | 'PROVIDER' | 'IMAGE'

export interface ReportSummary {
  id: string
  targetType: ReportTarget
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED'
  createdAt: string
}

/** Body text limit of one message (trimmed). */
export const MESSAGE_MAX = 2000
/** Reason limit of a report (trimmed). */
export const REPORT_REASON_MAX = 500

const cursorQuery = (c: MessageCursor): string => {
  const q = new URLSearchParams()
  if (c.before) q.set('before', c.before)
  if (c.after) q.set('after', c.after)
  q.set('size', String(c.size ?? 30))
  return q.toString()
}
const pageQuery = (page = 0, size = LIST_SIZE, extra: Record<string, string> = {}): string =>
  new URLSearchParams({ ...extra, page: String(page), size: String(size) }).toString()

const userBase = (accountId: string) => `/api/v1/accounts/${enc(accountId)}`
const userConv = (accountId: string, id: string) => `${userBase(accountId)}/conversations/${enc(id)}`
const provBase = (providerId: string) => `/api/v1/providers/${enc(providerId)}`
const provConv = (providerId: string, id: string) => `${provBase(providerId)}/conversations/${enc(id)}`

/** The user side (self only). */
export const userChatApi = {
  /** 201 a new thread, 200 the existing one reused; either way `body` is sent as a message. */
  start: (accountId: string, body: { providerId: string; courseId?: string | null; body: string }) =>
    api<UserConversation>(`${userBase(accountId)}/conversations`, { method: 'POST', body }),
  list: (accountId: string, page = 0, size = LIST_SIZE) => api<Paged<UserConversation>>(`${userBase(accountId)}/conversations?${pageQuery(page, size)}`),
  get: (accountId: string, id: string) => api<UserConversation>(userConv(accountId, id)),
  messages: (accountId: string, id: string, cursor: MessageCursor = {}) =>
    api<MessagePage>(`${userConv(accountId, id)}/messages?${cursorQuery(cursor)}`),
  send: (accountId: string, id: string, body: string, courseId?: string | null) =>
    api<ChatMessage>(`${userConv(accountId, id)}/messages`, { method: 'POST', body: courseId ? { body, courseId } : { body } }),
  markRead: (accountId: string, id: string) => api<UserConversation>(`${userConv(accountId, id)}/read`, { method: 'POST' }),
  block: (accountId: string, id: string) => api<UserConversation>(`${userConv(accountId, id)}/block`, { method: 'POST' }),
  unblock: (accountId: string, id: string) => api<UserConversation>(`${userConv(accountId, id)}/unblock`, { method: 'POST' }),
  /** The kurums this account blocked; unblock goes through the thread. */
  blocks: (accountId: string) => api<BlockedProvider[]>(`${userBase(accountId)}/blocks`),
}

/** The kurum side (OWNER and STAFF alike; one shared read mark for the kurum). */
export const providerChatApi = {
  /** Only from an application: 201 new (while the application is active), 200 the existing thread reused. */
  startFromApplication: (providerId: string, applicationId: string, body: string) =>
    api<ProviderConversation>(`${provBase(providerId)}/applications/${enc(applicationId)}/conversation`, { method: 'POST', body: { body } }),
  list: (providerId: string, sort: ConversationSort = 'NEWEST', page = 0, size = LIST_SIZE) =>
    api<Paged<ProviderConversation>>(`${provBase(providerId)}/conversations?${pageQuery(page, size, { sort })}`),
  get: (providerId: string, id: string) => api<ProviderConversation>(provConv(providerId, id)),
  messages: (providerId: string, id: string, cursor: MessageCursor = {}) =>
    api<MessagePage>(`${provConv(providerId, id)}/messages?${cursorQuery(cursor)}`),
  send: (providerId: string, id: string, body: string, courseId?: string | null) =>
    api<ChatMessage>(`${provConv(providerId, id)}/messages`, { method: 'POST', body: courseId ? { body, courseId } : { body } }),
  markRead: (providerId: string, id: string) => api<ProviderConversation>(`${provConv(providerId, id)}/read`, { method: 'POST' }),
  block: (providerId: string, id: string) => api<ProviderConversation>(`${provConv(providerId, id)}/block`, { method: 'POST' }),
  unblock: (providerId: string, id: string) => api<ProviderConversation>(`${provConv(providerId, id)}/unblock`, { method: 'POST' }),
}

/** Reports are filed by an account (a kurum manager reports as themselves). One open report per target: 409 ALREADY_REPORTED. */
export const reportApi = {
  create: (accountId: string, body: { targetType: ReportTarget; targetId: string; reason: string }) =>
    api<ReportSummary>(`${userBase(accountId)}/reports`, { method: 'POST', body }),
  list: (accountId: string, page = 0, size = LIST_SIZE) => api<Paged<ReportSummary>>(`${userBase(accountId)}/reports?${pageQuery(page, size)}`),
}
