import { useTranslation } from 'react-i18next'
import { isSupabaseConfigured } from '@/lib/supabase/client'

export function ConfigurationBanner() {
  const { t } = useTranslation()
  if (isSupabaseConfigured) return null

  return (
    <div className="mx-auto mt-4 max-w-[1180px] rounded-xl border border-[#F0D3A0] bg-[#FFF9EE] px-4 py-3 text-sm text-[#7A5410]" role="alert">
      <strong className="font-semibold">{t('errors.notConfigured.title')}.</strong> {t('errors.notConfigured.body')}
    </div>
  )
}
