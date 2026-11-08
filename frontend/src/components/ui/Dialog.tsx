import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  className,
}: DialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="cc-overlay fixed inset-0 z-50 bg-ink/45 backdrop-blur-[3px]" />
        <DialogPrimitive.Content
          className={cn(
            'cc-dialog fixed inset-0 z-50 flex items-end justify-center outline-none sm:items-center sm:p-4',
          )}
          onClick={(event) => {
            if (event.target === event.currentTarget) onOpenChange(false)
          }}
        >
          <div
            className={cn(
              'cc-dialog-panel relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-surface outline-none max-sm:shadow-none sm:max-h-[85dvh] sm:rounded-2xl sm:shadow-pop',
              sizes[size],
              className,
            )}
          >
            <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6">
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-[17px] font-extrabold tracking-[-0.01em] text-ink">
                  {title}
                </DialogPrimitive.Title>
                {description && (
                  <DialogPrimitive.Description className="mt-1 text-[12.5px] leading-relaxed text-muted">
                    {description}
                  </DialogPrimitive.Description>
                )}
              </div>
              <DialogPrimitive.Close
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink"
                aria-label="Close dialog"
              >
                <X className="size-4" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>

            {footer && (
              <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
                {footer}
              </div>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
