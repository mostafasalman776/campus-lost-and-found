import { useCallback, useEffect, useState } from 'react'
import { foundItemsService } from '@/features/found-items/services/foundItemsService'
import { toAppError, type AppError } from '@/services/errors'
import type { FoundItem, PublicProfile } from '@/types/models'
import { chatService } from '../services/chatService'
import type { ConversationSummary } from '../types/chat'

export function useConversations(userId: string) {
  const [summaries, setSummaries] = useState<ConversationSummary[]>([])
  const [profiles, setProfiles] = useState<Record<string, PublicProfile>>({})
  const [items, setItems] = useState<Record<string, FoundItem>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AppError | null>(null)

  const refresh = useCallback(async () => {
    try {
      const rows = await chatService.listSummaries()
      setSummaries(rows)
      setError(null)

      const otherIds = [...new Set(rows.map((row) => (row.studentId === userId ? row.finderId : row.studentId)))]
      const [publicProfiles, foundItems] = await Promise.all([
        foundItemsService.getPublicProfiles(otherIds),
        foundItemsService.getByIds(rows.map((row) => row.foundItemId)),
      ])
      setProfiles(Object.fromEntries(publicProfiles.map((profile) => [profile.id, profile])))
      setItems(Object.fromEntries(foundItems.map((item) => [item.id, item])))
    } catch (cause) {
      setError(toAppError(cause))
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void refresh()
    return chatService.subscribeToActivity(() => void refresh())
  }, [refresh])

  return { summaries, profiles, items, loading, error, refresh }
}
