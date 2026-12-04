import { useTranslation } from 'react-i18next'
import { ErrorBanner } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { AccountActions } from '../components/AccountActions'
import { AccountSettings } from '../components/AccountSettings'
import { LanguageSettings } from '../components/LanguageSettings'
import { NotificationSettings } from '../components/NotificationSettings'
import { useProfile } from '../hooks/useProfile'

export default function SettingsPage() {
  const { t } = useTranslation()
  const { profile } = useAuth()
  const actions = useProfile()

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-[22px] font-semibold tracking-tight sm:text-[26px]">{t('settings.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('settings.subtitle')}</p>
      </header>

      {actions.error && <div className="mb-5"><ErrorBanner message={actions.error.values ? t(actions.error.i18nKey, actions.error.values) : t(actions.error.i18nKey)} /></div>}

      <div className="space-y-4">
        {profile && <AccountSettings profile={profile} actions={actions} />}
        <LanguageSettings />
        {profile && <NotificationSettings profile={profile} actions={actions} />}
        <AccountActions actions={actions} />
      </div>
    </div>
  )
}
