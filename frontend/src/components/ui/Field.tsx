import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface FieldProps {
  label: string
  htmlFor: string
  hint?: ReactNode
  error?: string
  required?: boolean
  optional?: boolean
  children: ReactNode
  className?: string
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  optional,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink-soft">
          {label}
          {required && (
            <span aria-hidden="true" className="ml-0.5 text-primary">
              *
            </span>
          )}
        </label>
        {optional && <span className="text-[11px] text-faint">Optional</span>}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-[12px] font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-[12px] leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
