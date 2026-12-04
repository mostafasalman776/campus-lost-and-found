import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { Logo } from '@/components/common/Logo'
import { ROUTES } from '@/routes/paths'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-4">
      <Logo />
      <EmptyState
        icon={<Compass size={22} />}
        title="404"
        description={t('home.noResults.body')}
        action={<Link to={ROUTES.home}><Button>{t('nav.home')}</Button></Link>}
      />
    </div>
  )
}
