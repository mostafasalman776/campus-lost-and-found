import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClipboardCheck } from 'lucide-react'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageLoader } from '@/components/ui/Feedback'
import { useToast } from '@/contexts/ToastContext'
import { cn } from '@/utils/cn'
import { notifyError } from '@/utils/notify'
import { claimsService, type AdminClaim } from './claimsService'

export default function ClaimsPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const [claims, setClaims] = useState<AdminClaim[] | null>(null)
  const [tab, setTab] = useState<'Pending' | 'Approved'>('Pending')
  const [returning, setReturning] = useState<AdminClaim | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setClaims(await claimsService.listOpen())
    } catch (error) {
      setClaims([])
      notifyError(toast, error)
    }
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  const run = async (action: () => Promise<void>, message: string) => {
    setBusy(true)
    try {
      await action()
      toast.success(message)
    } catch (error) {
      notifyError(toast, error)
    }
    await load()
    setReturning(null)
    setBusy(false)
  }

  if (!claims) return <PageLoader label={t('common.loading')} />
  const shown = claims.filter((claim) => claim.status === tab)

  return (
    <>
      <h1 className="text-[22px] font-semibold tracking-tight sm:text-[26px]">{t('claims.title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('claims.subtitle')}</p>

      <div role="group" aria-label={t('claims.tabs')} className="mt-6 flex gap-1 rounded-[10px] border border-line bg-white p-1 sm:inline-flex">
        {(['Pending', 'Approved'] as const).map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={tab === status}
            onClick={() => setTab(status)}
            className={cn('h-10 flex-1 whitespace-nowrap rounded-[8px] px-3 sm:px-6 text-sm font-semibold transition-colors', tab === status ? 'bg-brand text-white' : 'text-muted hover:text-ink')}
          >
            {t(status === 'Pending' ? 'claims.pending' : 'claims.approved', { count: claims.filter((claim) => claim.status === status).length })}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        {shown.map((claim) => (
          <article key={claim.id} className="surface-card grid gap-3 p-4 lg:grid-cols-[1.4fr_1fr_1fr_14rem] lg:items-center">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold">{claim.item.title}</h2>
              <p className="mt-1 text-xs text-muted">
                {t('claims.claimedBy', {
                  name: claim.claimantName || '—',
                  date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(new Date(claim.createdAt)),
                })}
              </p>
              <p className="mt-1 break-words text-xs text-muted">
                {claim.item.verificationQuestion ? <>{t('claims.question')}: <bdi>{claim.item.verificationQuestion}</bdi></> : t('claims.noQuestion')}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted">{t('claims.correctAnswer')}</p>
              <p className="break-words text-sm font-medium">{claim.correctAnswer ?? '—'}</p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted">{t('claims.givenAnswer')}</p>
              <p className="break-words text-sm font-medium">{claim.answer}</p>
            </div>
            <div className="flex gap-2">
              {claim.status === 'Pending' ? (
                <>
                  <Button className="flex-1" disabled={busy} onClick={() => void run(() => claimsService.review(claim.id, true), 'notifications.claimApproved')}>
                    {t('claims.approve')}
                  </Button>
                  <Button className="flex-1" variant="outline" disabled={busy} onClick={() => void run(() => claimsService.review(claim.id, false), 'notifications.claimRejected')}>
                    {t('claims.reject')}
                  </Button>
                </>
              ) : (
                <Button fullWidth disabled={busy} onClick={() => setReturning(claim)}>
                  {t('itemForm.returnConfirm')}
                </Button>
              )}
            </div>
          </article>
        ))}
        {!shown.length && (
          <EmptyState
            icon={<ClipboardCheck size={22} />}
            title={t('claims.title')}
            description={t(tab === 'Pending' ? 'claims.emptyPending' : 'claims.emptyApproved')}
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(returning)}
        onClose={() => setReturning(null)}
        onConfirm={() => returning && void run(() => claimsService.markReturned(returning.item.id), 'notifications.itemReturned')}
        title={t('itemForm.returnTitle')}
        description={t('itemForm.returnBody')}
        confirmLabel={t('itemForm.returnConfirm')}
        loading={busy}
      />
    </>
  )
}
