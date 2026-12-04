import { useEffect, useState } from 'react'
import { cn } from '@/utils/cn'

type AvatarProps = { src?: string | null; name?: string; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }

const sizes = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-24 w-24 text-2xl',
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

export function Avatar({ src, name = '', size = 'md', className }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F3E4E4] font-semibold text-brand',
        sizes[size],
        className,
      )}
      aria-hidden
    >
      {src && !failed ? (
        <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} loading="lazy" />
      ) : (
        initials(name) || '?'
      )}
    </span>
  )
}
