import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MessageSquareText } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { EmptyState, ErrorBanner, PageLoader } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/utils/cn'
import { ConversationList } from '../components/ConversationList'
import { ConversationView } from '../components/ConversationView'
import { useConversations } from '../hooks/useConversations'
import { useMessages } from '../hooks/useMessages'

export default function ChatPage() {
  const { t } = useTranslation()
  const { user, profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { conversationId } = useParams<{ conversationId: string }>()
  const activeId = conversationId ?? ''
  const { summaries, profiles, items, loading, error } = useConversations(user?.id ?? '')
  const thread = useMessages(activeId, user?.id ?? '')

  const activeSummary = summaries.find((row) => row.id === activeId)
  const otherId = activeSummary
    ? activeSummary.studentId === user?.id
      ? activeSummary.finderId
      : activeSummary.studentId
    : ''

  const send = async (content: string) => {
    const sent = await thread.send(content)
    if (sent) toast.success('notifications.messageSent')
    return sent
  }

  return (
    <div className="flex min-h-[calc(100vh-10rem)] flex-col">
      <header className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-[#FDECEC] text-brand">
          <MessageSquareText size={20} />
        </span>
        <div className="flex-1">
          <h1 className="text-[20px] font-semibold tracking-tight">{t('chat.title')}</h1>
          <p className="text-xs text-muted">{t('chat.subtitle')}</p>
        </div>
        <Avatar src={profile?.avatarUrl} name={profile?.fullName} size="sm" />
      </header>

      {error && <ErrorBanner message={error.values ? t(error.i18nKey, error.values) : t(error.i18nKey)} />}
      {thread.error && (
        <ErrorBanner message={thread.error.values ? t(thread.error.i18nKey, thread.error.values) : t(thread.error.i18nKey)} />
      )}

      <div className="surface-card grid min-h-[560px] flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[340px_1fr]">
        <aside className={cn('border-e border-line lg:block', activeId ? 'hidden' : 'block')}>
          {loading ? <PageLoader label={t('common.loading')} /> : (
            <ConversationList
              summaries={summaries}
              profiles={profiles}
              items={items}
              activeId={activeId}
              loading={loading}
              userId={user?.id ?? ''}
              onSelect={(id) => navigate(ROUTES.conversation(id))}
            />
          )}
        </aside>

        <section className={cn('min-h-[560px] lg:block', activeId ? 'block' : 'hidden')}>
          {activeId ? (
            thread.loading && thread.messages.length === 0 ? (
              <PageLoader label={t('chat.loading')} />
            ) : (
              <ConversationView
                key={activeId}
                otherProfile={profiles[otherId] ?? null}
                item={activeSummary ? items[activeSummary.foundItemId] ?? null : null}
                messages={thread.messages}
                loading={thread.loading}
                sending={thread.sending}
                userId={user?.id ?? ''}
                onSend={send}
                onBack={() => navigate(ROUTES.chat)}
              />
            )
          ) : (
            <div className="flex h-full items-center justify-center p-6">
              <EmptyState
                icon={<MessageSquareText size={22} />}
                title={t('chat.selectConversation')}
                description={t('chat.noConversations.body')}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
