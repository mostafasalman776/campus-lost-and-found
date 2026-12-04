import { CalendarDays, CheckCheck, MapPin, MessageCircle, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '@/components/common/Avatar'
import type { FoundItem, PublicProfile } from '@/types/models'

type Props = {
  item: FoundItem
  finder: PublicProfile | null
  isOwner: boolean
  onContact: (item: FoundItem) => void
  onEdit: (item: FoundItem) => void
  onDelete: (item: FoundItem) => void
  onMarkReturned: (item: FoundItem) => void
  contacting?: boolean
}

export function FoundItemCard({ item, finder, isOwner, onContact, onEdit, onDelete, onMarkReturned, contacting }: Props) {
  const { t } = useTranslation()
  const returned = item.status === 'Returned'

  return (
    <article className="surface-card flex h-full flex-col overflow-hidden transition-shadow duration-200 hover:shadow-[0_6px_22px_rgba(37,37,37,0.08)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-[#eee]">
        <img src={item.imageUrl} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
        <span className="absolute start-3 top-3 rounded-md bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-brand shadow-sm">
          {t(`common.categories.${item.category}`)}
        </span>
        {returned && (
          <span className="absolute end-3 top-3 rounded-md bg-success px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
            {t('home.returnedBadge')}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-1 text-[15px] font-semibold text-ink">{item.title}</h3>
        <p className="mt-1.5 line-clamp-2 min-h-10 text-sm leading-5 text-muted">{item.description}</p>
        {item.additionalDetails && (
          <p className="mt-2 whitespace-pre-line break-words text-xs leading-5 text-muted">
            <span className="font-medium text-ink">{t('itemForm.additionalDetails')}: </span>
            {item.additionalDetails}
          </p>
        )}

        <div className="mt-3.5 space-y-1.5 text-xs text-muted">
          <p className="flex items-center gap-1.5">
            <MapPin size={14} className="shrink-0 text-brand" />
            <span className="truncate">{item.locationFound}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <CalendarDays size={14} className="shrink-0 text-brand" />
            {t('home.foundOn')} {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(item.dateFound))}
          </p>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-line pt-3.5">
          <Avatar src={finder?.avatarUrl} name={finder?.fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted">{t('home.foundBy')}</p>
            <p className="truncate text-[13px] font-medium">{finder?.fullName || '—'}</p>
          </div>
        </div>

        <div className="mt-3.5 flex items-center gap-2">
          {isOwner ? (
            <>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[9px] border border-line text-xs font-medium text-ink transition-colors hover:bg-canvas"
              >
                <Pencil size={14} /> {t('common.edit')}
              </button>
              <button
                type="button"
                onClick={() => onMarkReturned(item)}
                disabled={returned}
                title={t('itemForm.returnConfirm')}
                className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-line text-success transition-colors hover:bg-[#F1F8F2] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CheckCheck size={16} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(item)}
                title={t('common.delete')}
                className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-line text-danger transition-colors hover:bg-[#FFF4F4]"
              >
                <Trash2 size={15} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onContact(item)}
              disabled={returned || contacting}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-[9px] bg-brand text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-brand/50"
            >
              <MessageCircle size={16} className="flip-rtl" />
              {contacting ? t('common.loading') : t('home.contact')}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
