import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LogOut, Trash2, TriangleAlert } from 'lucide-react'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { ROUTES } from '@/routes/paths'
import { notifyError } from '@/utils/notify'
import type { useProfile } from '../hooks/useProfile'

type Actions = Pick<ReturnType<typeof useProfile>, 'deleteAccount' | 'logout'>

export function AccountActions({ actions }: { actions: Actions }) {
  const { t } = useTranslation()
  const toast = useToast()
  const navigate = useNavigate()
  const { clearSession } = useAuth()
  const [open, setOpen] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)

  const logout = async () => {
    try {
      await actions.logout()
      toast.success('notifications.logout')
      navigate(ROUTES.login, { replace: true })
    } catch (error) {
      notifyError(toast, error)
    }
  }

  const removeAccount = async () => {
    if (confirmation !== 'DELETE') return
    setBusy(true)
    try {
      const result = await actions.deleteAccount()
      if (result === null) throw new Error('Account deletion failed')
      clearSession()
      toast.success('notifications.accountDeleted')
      navigate(ROUTES.login, { replace: true })
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setBusy(false)
      setOpen(false)
    }
  }

  return (
    <section className="surface-card p-5 sm:p-6">
      <h2 className="text-base font-semibold">{t('settings.actions.title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('settings.actions.subtitle')}</p>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Button variant="outline" onClick={() => void logout()}>
          <LogOut size={16} className="flip-rtl" /> {t('settings.actions.logout')}
        </Button>
        <Button variant="ghost" className="text-danger hover:bg-[#FFF4F4] hover:text-danger" onClick={() => setOpen(true)}>
          <Trash2 size={16} /> {t('settings.actions.deleteAccount')}
        </Button>
      </div>

      <ConfirmDialog
        open={open}
        onClose={() => { setOpen(false); setConfirmation('') }}
        onConfirm={() => void removeAccount()}
        title={t('settings.actions.deleteTitle')}
        description={t('settings.actions.deleteBody')}
        confirmLabel={t('settings.actions.deleteConfirm')}
        loading={busy}
      >
        <div className="mt-4 rounded-xl border border-[#F4CDCD] bg-[#FFF8F8] p-3 text-sm text-danger">
          <p className="flex items-center gap-2 font-medium"><TriangleAlert size={16} /> {t('settings.actions.typeToConfirm')}</p>
        </div>
        <div className="mt-4">
          <Field label="DELETE" htmlFor="delete-confirmation">
            <Input
              id="delete-confirmation"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              placeholder="DELETE"
              autoComplete="off"
            />
          </Field>
        </div>
      </ConfirmDialog>
    </section>
  )
}
