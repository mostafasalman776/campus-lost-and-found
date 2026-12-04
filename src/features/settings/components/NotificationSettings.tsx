import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bell } from 'lucide-react'
import { Switch } from '@/components/ui/Switch'
import { useToast } from '@/contexts/ToastContext'
import type { Profile } from '@/types/models'
import type { useProfile } from '../hooks/useProfile'

type Actions = Pick<ReturnType<typeof useProfile>, 'updateNotifications'>

export function NotificationSettings({ profile, actions }: { profile: Profile; actions: Actions }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [messages, setMessages] = useState(profile.notifyMessages)
  const [general, setGeneral] = useState(profile.notifyGeneral)

  const toggle = async (kind: 'messages' | 'general', value: boolean) => {
    const nextMessages = kind === 'messages' ? value : messages
    const nextGeneral = kind === 'general' ? value : general
    setMessages(nextMessages)
    setGeneral(nextGeneral)
    const result = await actions.updateNotifications(nextMessages, nextGeneral)
    if (!result) {
      setMessages(profile.notifyMessages)
      setGeneral(profile.notifyGeneral)
      toast.error('errors.unexpected')
    }
  }

  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Bell size={18} className="text-brand" />
        <h2 className="text-base font-semibold">{t('settings.notifications.title')}</h2>
      </div>
      <p className="mt-1 text-sm text-muted">{t('settings.notifications.subtitle')}</p>

      <div className="mt-5 divide-y divide-line">
        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium">{t('settings.notifications.newMessages')}</p>
            <p className="mt-0.5 text-xs text-muted">{t('settings.notifications.newMessagesHint')}</p>
          </div>
          <Switch checked={messages} onChange={(value) => void toggle('messages', value)} label={t('settings.notifications.newMessages')} />
        </div>
        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium">{t('settings.notifications.general')}</p>
            <p className="mt-0.5 text-xs text-muted">{t('settings.notifications.generalHint')}</p>
          </div>
          <Switch checked={general} onChange={(value) => void toggle('general', value)} label={t('settings.notifications.general')} />
        </div>
      </div>
    </section>
  )
}
