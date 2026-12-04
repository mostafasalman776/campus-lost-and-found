import { PackageSearch } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/utils/cn'

export function Logo({ variant = 'default', compact = false }: { variant?: 'default' | 'light'; compact?: boolean }) {
  const { t } = useTranslation()
  const light = variant === 'light'

  return (
    <div className="flex items-center gap-2.5">
      <span
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]',
          light ? 'bg-white text-brand' : 'bg-brand text-white',
        )}
      >
        <PackageSearch size={21} strokeWidth={2} />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className={cn('block text-[15px] font-semibold tracking-tight', light ? 'text-white' : 'text-ink')}>
            {t('common.appName')}
          </span>
          <span className={cn('block text-[11px]', light ? 'text-white/70' : 'text-muted')}>{t('common.tagline')}</span>
        </span>
      )}
    </div>
  )
}
