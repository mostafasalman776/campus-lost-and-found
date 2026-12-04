import { Outlet } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { BottomNav } from '@/components/layout/BottomNav'
import { ConfigurationBanner } from '@/components/layout/ConfigurationBanner'
import { useUnreadCount } from '@/features/chat/hooks/useUnreadCount'

export default function AppLayout() {
  const { user } = useAuth()
  const unreadCount = useUnreadCount(user?.id)

  return (
    <>
      <ConfigurationBanner />
      <main className="mx-auto w-full max-w-[1180px] px-4 pb-32 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        <Outlet />
      </main>
      <BottomNav unreadCount={unreadCount} />
    </>
  )
}
