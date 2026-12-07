import { api } from '@/lib/api/client'
import { mapConversation, mapMessage } from '@/lib/api/mappers'
import type { ConversationSummaryRow, MessageRow } from '@/lib/api/types'
import type { Message } from '@/types/models'
import type { ConversationSummary } from '../types/chat'

/** Live updates by short polling, paused while the tab is hidden. */
function poll(tick: () => void, ms: number) {
  const timer = setInterval(() => {
    if (!document.hidden) tick()
  }, ms)
  return () => clearInterval(timer)
}

export const chatService = {
  /** Only entry point for creating a conversation; enforced by open_conversation(). */
  async openConversation(foundItemId: string): Promise<string> {
    return (await api<{ id: string }>('POST', '/api/conversations', { itemId: foundItemId })).id
  },

  async listSummaries(): Promise<ConversationSummary[]> {
    const rows = await api<ConversationSummaryRow[]>('GET', '/api/conversations')
    return rows.map((row) => ({
      ...mapConversation(row),
      lastMessage: row.last_message_content
        ? {
            id: `${row.id}-${row.last_message_created_at}`,
            senderId: row.last_message_sender_id ?? '',
            content: row.last_message_content,
            createdAt: row.last_message_created_at ?? row.created_at,
          }
        : null,
      unreadCount: row.unread_count ?? 0,
    }))
  },

  async listMessages(conversationId: string): Promise<Message[]> {
    return (await api<MessageRow[]>('GET', `/api/conversations/${conversationId}/messages`)).map(mapMessage)
  },

  async sendMessage(conversationId: string, content: string): Promise<Message> {
    return mapMessage(await api<MessageRow>('POST', `/api/conversations/${conversationId}/messages`, { content: content.trim() }))
  },

  async markRead(conversationId: string) {
    await api('POST', `/api/conversations/${conversationId}/read`)
  },

  async getUnreadCount(): Promise<number> {
    return (await api<{ count: number }>('GET', '/api/unread')).count
  },

  subscribeToMessages(conversationId: string, onMessages: (messages: Message[]) => void) {
    return poll(() => void chatService.listMessages(conversationId).then(onMessages).catch(() => undefined), 3000)
  },

  subscribeToActivity(onChange: () => void) {
    return poll(onChange, 5000)
  },
}
