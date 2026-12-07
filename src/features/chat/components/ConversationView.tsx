import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, MapPin, Send } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageLoader } from '@/components/ui/Feedback'
import { Textarea } from '@/components/ui/Field'
import { useLanguage } from '@/contexts/LanguageContext'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/utils/cn'
import { formatDateLabel, formatTime } from '@/utils/format'
import type { FoundItem, Message, PublicProfile } from '@/types/models'
import { messageSchema, type MessageValues } from '../types/schema'

type Props = {
  otherProfile: PublicProfile | null
  item: FoundItem | null
  messages: Message[]
  loading: boolean
  sending: boolean
  userId: string
  onSend: (content: string) => Promise<boolean>
  onBack: () => void
}

export function ConversationView({ otherProfile, item, messages, loading, sending, userId, onSend, onBack }: Props) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const bottomRef = useRef<HTMLDivElement>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MessageValues>({
    resolver: zodResolver(messageSchema((key, values) => (values ? t(key, values) : t(key)))),
    defaultValues: { content: '' },
  })

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const submit = handleSubmit(async (values) => {
    const sent = await onSend(values.content)
    if (sent) reset({ content: '' })
  })

  let lastDay = ''

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink lg:hidden"
          aria-label={t('chat.backToList')}
        >
          <ArrowLeft size={19} className="flip-rtl" />
        </button>
        <Avatar src={otherProfile?.avatarUrl} name={otherProfile?.fullName} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{otherProfile?.fullName || '—'}</p>
          <p className="truncate text-xs text-muted">{item?.title ?? t('chat.itemUnavailable')}</p>
        </div>
      </header>

      {item && (
        <Link
          to={ROUTES.home}
          className="flex items-center gap-3 border-b border-line bg-canvas px-4 py-2.5 transition-colors hover:bg-[#f1f1f1]"
        >
          {item.imageUrl && <img src={item.imageUrl} alt="" className="h-11 w-11 rounded-lg object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">{item.title}</p>
            <p className="flex items-center gap-1 truncate text-[11px] text-muted">
              <MapPin size={12} /> {item.locationFound}
            </p>
          </div>
          <span className="text-[11px] font-medium text-brand">{t('chat.viewItem')}</span>
        </Link>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto bg-[#FBFBFB] px-4 py-5">
        {loading ? (
          <PageLoader label={t('chat.loading')} />
        ) : messages.length === 0 ? (
          <EmptyState icon={<Send size={21} />} title={t('chat.emptyMessages.title')} description={t('chat.emptyMessages.body')} />
        ) : (
          messages.map((message) => {
            const day = new Date(message.createdAt).toDateString()
            const showDay = day !== lastDay
            lastDay = day
            const mine = message.senderId === userId
            return (
              <div key={message.id}>
                {showDay && (
                  <p className="my-4 text-center text-[11px] font-medium text-muted">
                    {formatDateLabel(message.createdAt, language, t('chat.today'), t('chat.yesterday'))}
                  </p>
                )}
                <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                  <div
                    className={cn(
                      'max-w-[82%] rounded-2xl px-3.5 py-2 text-sm leading-6 shadow-sm sm:max-w-[70%]',
                      mine ? 'rounded-ee-sm bg-brand text-white' : 'rounded-es-sm border border-line bg-white text-ink',
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    <p className={cn('mt-1 text-end text-[10px]', mine ? 'text-white/70' : 'text-muted')}>
                      {formatTime(message.createdAt, language)}
                      {mine && message.isRead ? ' · ✓✓' : ''}
                    </p>
                  </div>
                </div>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="border-t border-line bg-white px-3 py-3">
        <div className="flex items-end gap-2">
          <Textarea
            rows={1}
            placeholder={t('chat.typePlaceholder')}
            className="max-h-28 min-h-10 flex-1 resize-none"
            aria-label={t('chat.typePlaceholder')}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                void submit()
              }
            }}
            {...register('content')}
          />
          <Button type="submit" size="md" className="h-10 w-10 shrink-0 p-0" loading={sending} aria-label={t('chat.send')}>
            <Send size={17} className="flip-rtl" />
          </Button>
        </div>
        {errors.content && <p className="field-error">{errors.content.message}</p>}
      </form>
    </div>
  )
}
