import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ClipboardCheck, House, MessageCircleMore, Settings2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/utils/cn'

export function BottomNav({ unreadCount }: { unreadCount: number }) {
  const { t } = useTranslation()
  const { profile } = useAuth()
  const items = [
    { to: ROUTES.home, label: t('nav.home'), icon: House, end: true },
    { to: ROUTES.chat, label: t('nav.chat'), icon: MessageCircleMore, end: false },
    ...(profile?.isAdmin ? [{ to: ROUTES.claims, label: t('nav.claims'), icon: ClipboardCheck, end: false }] : []),
    { to: ROUTES.settings, label: t('nav.settings'), icon: Settings2, end: false },
  ]

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center sm:bottom-5 sm:px-4">
      <nav
        aria-label={t('nav.primary')}
        className="pointer-events-auto w-full border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_12px_rgba(37,37,37,0.04)] sm:max-w-[460px] sm:rounded-2xl sm:border sm:shadow-[0_8px_28px_rgba(37,37,37,0.10)]"
      >
        <ul className="flex items-stretch justify-around px-2 py-1.5">
          {items.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'relative flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors',
                    isActive ? 'bg-[#FDECEC] text-brand' : 'text-muted hover:bg-canvas hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="relative">
                      <Icon size={21} strokeWidth={isActive ? 2.3 : 1.9} />
                      {to === ROUTES.chat && unreadCount > 0 && (
                        <span className="absolute -end-2.5 -top-1.5 min-w-4 rounded-full bg-brand px-1 text-center text-[10px] font-semibold leading-4 text-white">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
