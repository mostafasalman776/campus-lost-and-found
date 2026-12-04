import { useCallback, useEffect, useState } from 'react'
import { toAppError, type AppError } from '@/services/errors'
import type { Message } from '@/types/models'
import { chatService } from '../services/chatService'

export function useMessages(conversationId: string, userId: string) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<AppError | null>(null)

  useEffect(() => {
    if (!conversationId) {
      setMessages([])
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setMessages([])

    void (async () => {
      try {
        const rows = await chatService.listMessages(conversationId)
        if (!active) return
        setMessages(rows)
        setError(null)
        await chatService.markRead(conversationId)
      } catch (cause) {
        if (active) setError(toAppError(cause))
      } finally {
        if (active) setLoading(false)
      }
    })()

    const unsubscribe = chatService.subscribeToMessages(
      conversationId,
      (message) => {
        setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]))
        if (message.senderId !== userId) void chatService.markRead(conversationId)
      },
      (message) => {
        setMessages((current) => current.map((item) => (item.id === message.id ? message : item)))
      },
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [conversationId, userId])

  const send = useCallback(
    async (content: string) => {
      const trimmed = content.trim()
      if (!trimmed) return false
      setSending(true)
      try {
        const message = await chatService.sendMessage(conversationId, userId, trimmed)
        setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]))
        setError(null)
        return true
      } catch (cause) {
        setError(toAppError(cause))
        return false
      } finally {
        setSending(false)
      }
    },
    [conversationId, userId],
  )

  return { messages, loading, sending, error, send }
}
