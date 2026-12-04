import { useCallback, useEffect, useState } from 'react'
import { chatService } from '../services/chatService'

export function useUnreadCount(userId?: string) {
  const [count, setCount] = useState(0)

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      setCount(await chatService.getUnreadCount())
    } catch {
      // The badge is non-critical; a failed poll should not disturb the UI.
    }
  }, [userId])

  useEffect(() => {
    void refresh()
    if (!userId) return
    return chatService.subscribeToActivity(() => void refresh())
  }, [refresh, userId])

  return count
}
