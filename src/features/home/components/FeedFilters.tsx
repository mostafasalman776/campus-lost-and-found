import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { Input, Select } from '@/components/ui/Field'
import { foundItemsService } from '@/features/found-items/services/foundItemsService'
import { ITEM_CATEGORIES, type FoundItemsFilter } from '@/types/models'
import { cn } from '@/utils/cn'

type Props = {
  filters: FoundItemsFilter
  onChange: <K extends keyof FoundItemsFilter>(key: K, value: FoundItemsFilter[K]) => void
  onClear: () => void
  resultCount: number
}

export function FeedFilters({ filters, onChange, onClear, resultCount }: Props) {
  const { t } = useTranslation()
  const [locations, setLocations] = useState<string[]>([])

  useEffect(() => {
    void foundItemsService.distinctLocations(filters.kind).then(setLocations).catch(() => setLocations([]))
  }, [filters.kind])

  const active = Boolean(filters.search || filters.category || filters.location || filters.from || filters.to || filters.mineOnly)

  return (
    <section className="mt-6">
      <div className="relative sm:hidden">
        <Search size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          type="search"
          value={filters.search}
          onChange={(event) => onChange('search', event.target.value)}
          placeholder={t('home.searchPlaceholder')}
          className="h-11 ps-11"
          aria-label={t('common.search')}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <SlidersHorizontal size={15} />
          {t('home.sort')}
        </span>
        <Select
          value={filters.category}
          onChange={(event) => onChange('category', event.target.value as FoundItemsFilter['category'])}
          className="h-9 w-auto min-w-36 py-1 text-xs"
          aria-label={t('home.category')}
        >
          <option value="">{t('home.allCategories')}</option>
          {ITEM_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {t(`common.categories.${category}`)}
            </option>
          ))}
        </Select>
        <Select
          value={filters.location}
          onChange={(event) => onChange('location', event.target.value)}
          className="h-9 w-auto min-w-32 py-1 text-xs"
          aria-label={t('home.location')}
        >
          <option value="">{t('home.allLocations')}</option>
          {locations.map((location) => (
            <option key={location} value={location}>
              {location}
            </option>
          ))}
        </Select>
        {(['from', 'to'] as const).map((key) => (
          <label key={key} className="flex items-center gap-1.5 text-xs font-medium text-muted">
            {key === 'from' ? t(filters.kind === 'lost' ? 'home.lostFrom' : 'home.foundFrom') : t('home.dateTo')}
            <Input
              type="date"
              value={filters[key]}
              onChange={(event) => onChange(key, event.target.value)}
              className="h-9 w-36 py-1 text-xs"
            />
          </label>
        ))}
        <Select
          value={filters.sort}
          onChange={(event) => onChange('sort', event.target.value as 'newest' | 'oldest')}
          className="h-9 w-auto py-1 text-xs"
          aria-label={t('home.sort')}
        >
          <option value="newest">{t('home.newest')}</option>
          <option value="oldest">{t('home.oldest')}</option>
        </Select>

        <div className="flex rounded-[9px] border border-line bg-white p-0.5">
          <button
            type="button"
            onClick={() => onChange('mineOnly', false)}
            className={cn('rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors', !filters.mineOnly ? 'bg-brand text-white' : 'text-muted hover:text-ink')}
          >
            {t('home.allPosts')}
          </button>
          <button
            type="button"
            onClick={() => onChange('mineOnly', true)}
            className={cn('rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors', filters.mineOnly ? 'bg-brand text-white' : 'text-muted hover:text-ink')}
          >
            {t('home.myPosts')}
          </button>
        </div>

        {active && (
          <button type="button" onClick={onClear} className="flex items-center gap-1 text-xs font-medium text-brand hover:underline">
            <RotateCcw size={13} className="flip-rtl" /> {t('home.clearFilters')}
          </button>
        )}

        <span className="ms-auto text-xs text-muted">{t('home.results', { count: resultCount })}</span>
      </div>
    </section>
  )
}
