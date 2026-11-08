import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean
  count?: number
}

export function Chip({ active = false, count, className, children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition',
        active
          ? 'bg-primary text-white shadow-soft'
          : 'border border-line bg-surface text-ink-soft hover:border-line-strong hover:bg-surface-muted',
        className,
      )}
      {...props}
    >
      {children}
      {typeof count === 'number' && (
        <span
          className={cn(
            'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
            active ? 'bg-white/20 text-white' : 'bg-primary-soft text-primary-ink',
          )}
        >
          {count}
        </span>
      )}
    </button>
  )
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary-ink">
      {children}
    </span>
  )
}
