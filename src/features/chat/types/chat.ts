import type { Conversation, Message } from '@/types/models'

export type ConversationSummary = Conversation & {
  lastMessage: Pick<Message, 'id' | 'senderId' | 'content' | 'createdAt'> | null
  unreadCount: number
}
