import { ChevronDown } from 'lucide-react'
import { forwardRef, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(
            'h-10 w-full appearance-none rounded-btn border border-line bg-surface pl-3 pr-9 text-sm text-ink outline-none transition',
            'hover:border-line-strong',
            'focus:border-primary/60 focus:bg-primary-softer/50 focus:ring-4 focus:ring-primary/10',
            'aria-[invalid=true]:border-danger/60',
            'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        />
      </div>
    )
  },
)
