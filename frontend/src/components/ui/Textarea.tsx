import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-28 w-full resize-y rounded-btn border border-line bg-surface px-3 py-2.5 text-sm leading-relaxed text-ink outline-none transition',
        'placeholder:text-faint',
        'hover:border-line-strong',
        'focus:border-primary/60 focus:bg-primary-softer/50 focus:ring-4 focus:ring-primary/10',
        'aria-[invalid=true]:border-danger/60 aria-[invalid=true]:bg-danger-soft/40',
        'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted',
        className,
      )}
      {...props}
    />
  )
})
