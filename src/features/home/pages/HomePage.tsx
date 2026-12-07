import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PackageOpen, Plus, SearchX } from 'lucide-react'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorBanner, Skeleton } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { FoundItemCard } from '@/features/found-items/components/FoundItemCard'
import { FoundItemForm } from '@/features/found-items/components/FoundItemForm'
import { foundItemsService } from '@/features/found-items/services/foundItemsService'
import { chatService } from '@/features/chat/services/chatService'
import { ClaimDialog } from '@/features/claims/ClaimDialog'
import { claimsService } from '@/features/claims/claimsService'
import { ROUTES } from '@/routes/paths'
import { notifyError } from '@/utils/notify'
import type { ClaimStatus, FoundItem, PublicProfile } from '@/types/models'
import { cn } from '@/utils/cn'
import { FeedFilters } from '../components/FeedFilters'
import { HomeHeader } from '../components/HomeHeader'
import { useFoundItems } from '../hooks/useFoundItems'

export default function HomePage() {
  const { t } = useTranslation()
  const { user, profile } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const feed = useFoundItems(user?.id ?? '')
  const [profiles, setProfiles] = useState<Record<string, PublicProfile>>({})
  const [formOpen, setFormOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<FoundItem | null>(null)
  const [deletingItem, setDeletingItem] = useState<FoundItem | null>(null)
  const [closingItem, setClosingItem] = useState<FoundItem | null>(null)
  const [claimingItem, setClaimingItem] = useState<FoundItem | null>(null)
  const [myClaims, setMyClaims] = useState<Record<string, ClaimStatus>>({})
  const [busy, setBusy] = useState(false)
  const [contactingId, setContactingId] = useState<string | null>(null)

  const authorIds = [...new Set(feed.items.map((item) => item.userId))].sort().join(',')

  useEffect(() => {
    void foundItemsService.getPublicProfiles(authorIds ? authorIds.split(',') : []).then((rows) => {
      setProfiles((current) => ({ ...current, ...Object.fromEntries(rows.map((row) => [row.id, row])) }))
    })
  }, [authorIds])

  const userId = user?.id
  const loadClaims = useCallback(async () => {
    if (!userId) return
    try {
      setMyClaims(await claimsService.mine(userId))
    } catch (error) {
      notifyError(toast, error)
    }
  }, [userId, toast])

  useEffect(() => {
    void loadClaims()
  }, [loadClaims])

  const openCreate = () => {
    setEditingItem(null)
    setFormOpen(true)
  }

  const openEdit = (item: FoundItem) => {
    setEditingItem(item)
    setFormOpen(true)
  }

  const confirmDelete = async () => {
    if (!deletingItem) return
    setBusy(true)
    try {
      await foundItemsService.remove(deletingItem.id)
      toast.success('notifications.itemDeleted')
      setDeletingItem(null)
      await feed.refresh()
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setBusy(false)
    }
  }

  const confirmClose = async () => {
    if (!closingItem) return
    setBusy(true)
    try {
      await foundItemsService.closeLostReport(closingItem.id)
      toast.success('notifications.reportClosed')
      setClosingItem(null)
      await feed.refresh()
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setBusy(false)
    }
  }

  const contact = async (item: FoundItem) => {
    setContactingId(item.id)
    try {
      const conversationId = await chatService.openConversation(item.id)
      toast.success('notifications.conversationReady')
      navigate(ROUTES.conversation(conversationId))
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setContactingId(null)
    }
  }

  return (
    <>
      <HomeHeader profile={profile} search={feed.filters.search} onSearch={(value) => feed.updateFilter('search', value)} />

      <section className="mt-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight sm:text-[26px]">
            {t('home.welcome', { name: profile?.fullName?.split(' ')[0] || t('chat.you') })}
          </h1>
          <p className="mt-1 text-sm text-muted">{t('home.subtitle')}</p>
        </div>
        <Button onClick={openCreate} size="lg" className="w-full sm:w-auto">
          <Plus size={18} /> {t('home.reportItem')}
        </Button>
      </section>

      <div role="group" aria-label={t('home.tabs.label')} className="mt-6 flex gap-1 rounded-[10px] border border-line bg-white p-1 sm:inline-flex">
        {(['found', 'lost'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={feed.filters.kind === kind}
            onClick={() => feed.updateFilter('kind', kind)}
            className={cn('h-10 flex-1 whitespace-nowrap rounded-[8px] px-3 sm:px-6 text-sm font-semibold transition-colors', feed.filters.kind === kind ? 'bg-brand text-white' : 'text-muted hover:text-ink')}
          >
            {t(`home.tabs.${kind}`)}
          </button>
        ))}
      </div>

      <FeedFilters
        filters={feed.filters}
        onChange={feed.updateFilter}
        onClear={feed.clearFilters}
        resultCount={feed.total}
      />

      {feed.error && <div className="mt-5"><ErrorBanner message={feed.error.values ? t(feed.error.i18nKey, feed.error.values) : t(feed.error.i18nKey)} /></div>}

      <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy={feed.loading}>
        {feed.loading
          ? Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="surface-card overflow-hidden">
                <Skeleton className="aspect-[16/10] w-full rounded-none" />
                <div className="space-y-3 p-4">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-9 w-full" />
                </div>
              </div>
            ))
          : feed.items.map((item) => (
              <FoundItemCard
                key={item.id}
                item={item}
                finder={profiles[item.userId] ?? null}
                isOwner={item.userId === user?.id}
                contacting={contactingId === item.id}
                onContact={(target) => void contact(target)}
                onEdit={openEdit}
                onDelete={setDeletingItem}
                onClose={setClosingItem}
                claim={myClaims[item.id]}
                onClaim={setClaimingItem}
              />
            ))}
      </section>

      {!feed.loading && feed.items.length === 0 && !feed.error && (
        <div className="mt-5">
          {feed.filters.search || feed.filters.category || feed.filters.location || feed.filters.from || feed.filters.to || feed.filters.mineOnly ? (
            <EmptyState
              icon={<SearchX size={22} />}
              title={t('home.noResults.title')}
              description={t('home.noResults.body')}
              action={<Button variant="outline" onClick={feed.clearFilters}>{t('home.clearFilters')}</Button>}
            />
          ) : (
            <EmptyState
              icon={<PackageOpen size={22} />}
              title={t(feed.filters.kind === 'lost' ? 'home.emptyLost.title' : 'home.empty.title')}
              description={t(feed.filters.kind === 'lost' ? 'home.emptyLost.body' : 'home.empty.body')}
              action={<Button onClick={openCreate}><Plus size={17} /> {t('home.reportItem')}</Button>}
            />
          )}
        </div>
      )}

      {feed.hasMore && !feed.loading && (
        <div className="mt-6 text-center">
          <Button variant="outline" onClick={() => void feed.loadMore()} loading={feed.loadingMore}>
            {feed.loadingMore ? t('home.loadingMore') : t('home.allPosts')}
          </Button>
        </div>
      )}

      <FoundItemForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        defaultKind={feed.filters.kind}
        onSaved={(kind) => (kind === feed.filters.kind ? void feed.refresh() : feed.updateFilter('kind', kind))}
        userId={user?.id ?? ''}
        item={editingItem}
      />

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={() => void confirmDelete()}
        title={t('itemForm.deleteTitle')}
        description={t('itemForm.deleteBody')}
        confirmLabel={t('itemForm.deleteConfirm')}
        loading={busy}
      />

      <ConfirmDialog
        open={Boolean(closingItem)}
        onClose={() => setClosingItem(null)}
        onConfirm={() => void confirmClose()}
        title={t('itemForm.closeTitle')}
        description={t('itemForm.closeBody')}
        confirmLabel={t('home.gotItBack')}
        loading={busy}
      />

      <ClaimDialog item={claimingItem} onClose={() => setClaimingItem(null)} onSent={() => void loadClaims()} />
    </>
  )
}
