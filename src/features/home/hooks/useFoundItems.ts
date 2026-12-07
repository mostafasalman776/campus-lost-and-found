import { useCallback, useEffect, useState } from 'react'
import { foundItemsService, PAGE_SIZE } from '@/features/found-items/services/foundItemsService'
import { toAppError, type AppError } from '@/services/errors'
import type { FoundItem, FoundItemsFilter } from '@/types/models'
import { useDebounce } from '@/hooks/useDebounce'

const initialFilters: FoundItemsFilter = {
  search: '',
  category: '',
  location: '',
  sort: 'newest',
  mineOnly: false,
  kind: 'found',
  from: '',
  to: '',
  page: 1,
}

export function useFoundItems(userId: string) {
  const [filters, setFilters] = useState<FoundItemsFilter>(initialFilters)
  const [items, setItems] = useState<FoundItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const search = useDebounce(filters.search, 300)

  const query = { ...filters, search, page: 1 }
  const queryKey = JSON.stringify(query)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await foundItemsService.list(query, userId)
      setItems(result.items)
      setTotal(result.total)
    } catch (cause) {
      setError(toAppError(cause))
    } finally {
      setLoading(false)
    }
    // queryKey captures every filter value used by the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const updateFilter = useCallback(<K extends keyof FoundItemsFilter>(key: K, value: FoundItemsFilter[K]) => {
    // Places differ between the two tabs, so a tab switch drops the place filter.
    setFilters((current) => ({ ...current, ...(key === 'kind' && { location: '' }), [key]: value, page: 1 }))
  }, [])

  const clearFilters = useCallback(() => setFilters((current) => ({ ...initialFilters, kind: current.kind })), [])

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || items.length >= total) return
    setLoadingMore(true)
    try {
      const nextPage = filters.page + 1
      const result = await foundItemsService.list({ ...filters, search, page: nextPage }, userId)
      setItems((current) => [...current, ...result.items])
      setFilters((current) => ({ ...current, page: nextPage }))
    } catch (cause) {
      setError(toAppError(cause))
    } finally {
      setLoadingMore(false)
    }
  }, [filters, items.length, loading, loadingMore, search, total, userId])

  return {
    items,
    total,
    filters,
    error,
    loading,
    loadingMore,
    hasMore: items.length < total,
    pageSize: PAGE_SIZE,
    updateFilter,
    clearFilters,
    loadMore,
    refresh,
  }
}
