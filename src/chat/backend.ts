import { providerChatApi, userChatApi } from '@/api/chat'
import type { ChatMessage, ChatSide, ConversationSort, MessageCursor, MessagePage } from '@/api/chat'
import type { Paged } from '@/api/types'
import type { AnyConversation } from './helpers'

/** One face for both sides, so the screens do not care who is reading. `ownerId` is the account id (user) or the kurum id (provider). */
export interface ChatBackend {
  side: ChatSide
  list(sort: ConversationSort, page: number): Promise<Paged<AnyConversation>>
  get(id: string): Promise<AnyConversation>
  messages(id: string, cursor?: MessageCursor): Promise<MessagePage>
  send(id: string, body: string): Promise<ChatMessage>
  markRead(id: string): Promise<AnyConversation>
  block(id: string): Promise<AnyConversation>
  unblock(id: string): Promise<AnyConversation>
}

export function makeBackend(side: ChatSide, ownerId: string): ChatBackend {
  if (side === 'USER') {
    return {
      side,
      list: (_sort, page) => userChatApi.list(ownerId, page),
      get: (id) => userChatApi.get(ownerId, id),
      messages: (id, cursor) => userChatApi.messages(ownerId, id, cursor),
      send: (id, body) => userChatApi.send(ownerId, id, body),
      markRead: (id) => userChatApi.markRead(ownerId, id),
      block: (id) => userChatApi.block(ownerId, id),
      unblock: (id) => userChatApi.unblock(ownerId, id),
    }
  }
  return {
    side,
    list: (sort, page) => providerChatApi.list(ownerId, sort, page),
    get: (id) => providerChatApi.get(ownerId, id),
    messages: (id, cursor) => providerChatApi.messages(ownerId, id, cursor),
    send: (id, body) => providerChatApi.send(ownerId, id, body),
    markRead: (id) => providerChatApi.markRead(ownerId, id),
    block: (id) => providerChatApi.block(ownerId, id),
    unblock: (id) => providerChatApi.unblock(ownerId, id),
  }
}
