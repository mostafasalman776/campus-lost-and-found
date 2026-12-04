import { supabase } from '@/lib/supabase/client'
import { mapConversation, mapMessage } from '@/lib/supabase/mappers'
import type { ConversationRow, ConversationSummaryRow, MessageRow } from '@/lib/supabase/types'
import { AppError, toAppError } from '@/services/errors'
import type { Message } from '@/types/models'
import type { ConversationSummary } from '../types/chat'

export const chatService = {
  /** Only entry point for creating a conversation; enforced by open_conversation(). */
  async openConversation(foundItemId: string): Promise<string> {
    const { data, error } = await supabase.rpc('open_conversation', { p_found_item_id: foundItemId })
    if (error) throw toAppError(error)
    if (!data) throw new AppError('errors.unexpected')
    return data
  },

  async listSummaries(): Promise<ConversationSummary[]> {
    const { data, error } = await supabase.rpc('get_conversation_summaries')
    if (error) throw toAppError(error)
    return (data ?? []).map((row: ConversationSummaryRow) => ({
      ...mapConversation({
        id: row.id,
        found_item_id: row.found_item_id,
        student_id: row.student_id,
        finder_id: row.finder_id,
        created_at: row.created_at,
      } as ConversationRow),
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
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
    if (error) throw toAppError(error)
    return (data ?? []).map((row) => mapMessage(row as MessageRow))
  },

  async sendMessage(conversationId: string, senderId: string, content: string): Promise<Message> {
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: conversationId, sender_id: senderId, content: content.trim() })
      .select('*')
      .single<MessageRow>()
    if (error) throw toAppError(error)
    return mapMessage(data)
  },

  async markRead(conversationId: string) {
    const { error } = await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId })
    if (error) throw toAppError(error)
  },

  async getUnreadCount(): Promise<number> {
    const { data, error } = await supabase.rpc('get_unread_message_count')
    if (error) throw toAppError(error)
    return data ?? 0
  },

  subscribeToMessages(
    conversationId: string,
    onInsert: (message: Message) => void,
    onUpdate: (message: Message) => void,
  ) {
    // Unique topic per subscription: React StrictMode and multiple hook
    // instances may subscribe concurrently, and supabase-js reuses channels
    // with the same topic (which then rejects further .on() callbacks).
    const channel = supabase
      .channel(`conversation:${conversationId}:${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => onInsert(mapMessage(payload.new as MessageRow)),
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => onUpdate(mapMessage(payload.new as MessageRow)),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  },

  subscribeToActivity(onChange: () => void) {
    const channel = supabase
      .channel(`clf-chat-activity:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, onChange)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, onChange)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, onChange)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversations' }, onChange)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations' }, onChange)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'conversations' }, onChange)
      .subscribe()
    return () => void supabase.removeChannel(channel)
  },
}
