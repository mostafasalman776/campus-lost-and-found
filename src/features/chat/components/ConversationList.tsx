import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MessageSquareDashed, Search } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { EmptyState, Skeleton } from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Field'
import { useLanguage } from '@/contexts/LanguageContext'
import type { FoundItem, PublicProfile } from '@/types/models'
import { cn } from '@/utils/cn'
import { formatRelative } from '@/utils/format'
import type { ConversationSummary } from '../types/chat'

type Props = {
  summaries: ConversationSummary[]
  profiles: Record<string, PublicProfile>
  items: Record<string, FoundItem>
  activeId?: string
  loading: boolean
  userId: string
  onSelect: (id: string) => void
}

export function ConversationList({ summaries, profiles, items, activeId, loading, userId, onSelect }: Props) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return summaries
    return summaries.filter((row) => {
      const name = row.studentId === userId ? profiles[row.finderId]?.fullName : profiles[row.studentId]?.fullName
      const itemTitle = items[row.foundItemId]?.title ?? ''
      return name?.toLowerCase().includes(term) || itemTitle.toLowerCase().includes(term)
    })
  }, [summaries, profiles, items, search, userId])

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-4">
        <h2 className="text-base font-semibold">{t('chat.listTitle')}</h2>
        <div className="relative mt-3">
          <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('chat.searchPlaceholder')}
            className="h-9 ps-9 text-sm"
            aria-label={t('common.search')}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex gap-3 border-b border-line px-4 py-4">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<MessageSquareDashed size={22} />}
              title={search ? t('chat.noResults.title') : t('chat.noConversations.title')}
              description={search ? t('chat.noResults.body') : t('chat.noConversations.body')}
            />
          </div>
        ) : (
          filtered.map((row) => {
            const otherId = row.studentId === userId ? row.finderId : row.studentId
            const other = profiles[otherId]
            const item = items[row.foundItemId]
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onSelect(row.id)}
                className={cn(
                  'flex w-full items-start gap-3 border-b border-line px-4 py-3.5 text-start transition-colors',
                  row.id === activeId ? 'bg-[#FFF4F4]' : 'hover:bg-canvas',
                )}
              >
                <Avatar src={other?.avatarUrl} name={other?.fullName} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold">{other?.fullName || '—'}</p>
                    {row.lastMessage && (
                      <span className="shrink-0 text-[11px] text-muted">
                        {formatRelative(row.lastMessage.createdAt, language, t('chat.yesterday'))}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-brand">{item?.title ?? t('chat.itemUnavailable')}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-xs text-muted">
                      {row.lastMessage ? `${row.lastMessage.senderId === userId ? `${t('chat.you')}: ` : ''}${row.lastMessage.content}` : t('chat.emptyMessages.title')}
                    </p>
                    {row.unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[10px] font-semibold text-white">
                        {row.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
