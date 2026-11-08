import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'h-10 w-full rounded-btn border border-line bg-surface px-3 text-sm text-ink shadow-none outline-none transition',
          'placeholder:text-faint',
          'hover:border-line-strong',
          'focus:border-primary/60 focus:bg-primary-softer/50 focus:ring-4 focus:ring-primary/10',
          'aria-[invalid=true]:border-danger/60 aria-[invalid=true]:bg-danger-soft/40 aria-[invalid=true]:focus:ring-danger/10',
          'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted',
          className,
        )}
        {...props}
      />
    )
  },
)
