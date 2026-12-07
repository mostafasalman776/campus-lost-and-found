import { CalendarDays, CheckCheck, MapPin, MessageCircle, Package, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '@/components/common/Avatar'
import { Button } from '@/components/ui/Button'
import type { ClaimStatus, FoundItem, PublicProfile } from '@/types/models'
import { cn } from '@/utils/cn'

type Props = {
  item: FoundItem
  finder: PublicProfile | null
  isOwner: boolean
  onContact: (item: FoundItem) => void
  onEdit: (item: FoundItem) => void
  onDelete: (item: FoundItem) => void
  /** Lost reports: the owner got the item back. */
  onClose: (item: FoundItem) => void
  /** The viewer's own claim on this item, if any. */
  claim?: ClaimStatus
  onClaim: (item: FoundItem) => void
  contacting?: boolean
}

const claimStyles: Record<ClaimStatus, string> = {
  Pending: 'bg-[#FFF4DC] text-[#7A5200]',
  Approved: 'bg-[#E8F5E9] text-[#1B5E20]',
  Rejected: 'bg-[#FDECEC] text-brand',
}

export function FoundItemCard({ item, finder, isOwner, onContact, onEdit, onDelete, onClose, claim, onClaim, contacting }: Props) {
  const { t } = useTranslation()
  const returned = item.status === 'Returned'
  const lost = item.kind === 'lost'

  return (
    <article className="surface-card flex h-full flex-col overflow-hidden transition-shadow duration-200 hover:shadow-[0_6px_22px_rgba(37,37,37,0.08)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-[#eee]">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <Package size={40} strokeWidth={1.4} aria-hidden />
          </div>
        )}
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
            {t(lost ? 'home.lostOn' : 'home.foundOn')} {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(item.dateFound))}
          </p>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-line pt-3.5">
          <Avatar src={finder?.avatarUrl} name={finder?.fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted">{t(lost ? 'home.reportedBy' : 'home.foundBy')}</p>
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
              {lost && !returned && (
                <button
                  type="button"
                  onClick={() => onClose(item)}
                  className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[9px] border border-line text-xs font-medium text-success transition-colors hover:bg-[#F1F8F2]"
                >
                  <CheckCheck size={15} /> {t('home.gotItBack')}
                </button>
              )}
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
            <div className="flex w-full flex-col gap-2">
              {!lost && claim && (
                <p className={cn('rounded-md px-2.5 py-2 text-xs font-semibold', claimStyles[claim])}>{t(`claims.status.${claim}`)}</p>
              )}
              {!lost && !claim && !returned && (
                <Button type="button" fullWidth onClick={() => onClaim(item)}>
                  {t('home.claimIt')}
                </Button>
              )}
              <Button type="button" fullWidth variant={lost ? 'primary' : 'outline'} onClick={() => onContact(item)} disabled={returned || contacting}>
                <MessageCircle size={16} className="flip-rtl" />
                {contacting ? t('common.loading') : t(lost ? 'home.iFoundThis' : 'home.contactFinder')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
