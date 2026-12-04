import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BellRing, MessageSquareText, SearchCheck } from 'lucide-react'
import { Logo } from '@/components/common/Logo'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { ConfigurationBanner } from '@/components/layout/ConfigurationBanner'

export function AuthLayout() {
  const { t } = useTranslation()
  const benefits = [
    { icon: SearchCheck, text: t('home.searchPlaceholder') },
    { icon: MessageSquareText, text: t('chat.subtitle') },
    { icon: BellRing, text: t('settings.notifications.newMessagesHint') },
  ]

  return (
    <div className="flex min-h-screen bg-white">
      <aside className="hidden w-[44%] max-w-[560px] flex-col justify-between bg-brand px-12 py-12 text-white lg:flex">
        <Logo variant="light" />
        <div>
          <h1 className="max-w-md text-[34px] font-semibold leading-[1.25] tracking-tight">{t('auth.welcome')}</h1>
          <p className="mt-4 max-w-md text-[15px] leading-7 text-white/80">{t('auth.welcomeSubtitle')}</p>
          <ul className="mt-10 space-y-4">
            {benefits.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-white/90">
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/12">
                  <Icon size={18} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/60">© {new Date().getFullYear()} {t('common.appName')}</p>
      </aside>

      <main className="relative flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="absolute end-4 top-4 sm:end-6 sm:top-6">
          <LanguageSwitcher />
        </div>
        <div className="w-full max-w-[420px]">
          <div className="mb-6"><ConfigurationBanner /></div>
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
