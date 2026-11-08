import { cn } from '@/lib/cn'

interface LogoProps {
  size?: number
  compact?: boolean
  inverted?: boolean
  className?: string
  markClassName?: string
}

export function Logo({
  size = 28,
  compact = false,
  inverted = false,
  className,
  markClassName,
}: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src="/brand/logo-icon.svg"
        alt=""
        width={size}
        height={Math.round(size * (150 / 126))}
        className={cn('shrink-0', markClassName)}
        aria-hidden="true"
      />
      {!compact && (
        <span
          className={cn(
            'text-[17px] font-extrabold tracking-[-0.02em]',
            inverted ? 'text-white' : 'text-ink',
          )}
        >
          Code Crew
        </span>
      )}
    </span>
  )
}
