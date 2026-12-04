import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { Logo } from '@/components/common/Logo'
import { Input } from '@/components/ui/Field'
import { ROUTES } from '@/routes/paths'
import type { Profile } from '@/types/models'

type Props = { profile: Profile | null; search: string; onSearch: (value: string) => void }

export function HomeHeader({ profile, search, onSearch }: Props) {
  const { t } = useTranslation()
  return (
    <header className="flex items-center gap-3">
      <Logo />
      <div className="relative ms-auto hidden w-full max-w-sm sm:block">
        <Search size={17} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder={t('home.searchPlaceholder')}
          className="h-10 ps-10"
          aria-label={t('common.search')}
        />
      </div>
      <div className="ms-auto flex items-center gap-2 sm:ms-0">
        <LanguageSwitcher />
        <Link
          to={ROUTES.settings}
          className="rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-brand/30"
          aria-label={t('nav.settings')}
        >
          <Avatar src={profile?.avatarUrl} name={profile?.fullName} />
        </Link>
      </div>
    </header>
  )
}
