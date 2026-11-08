import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'dangerSoft'

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white shadow-soft hover:bg-primary-hover active:bg-primary-press',
  secondary:
    'border border-line bg-surface text-ink hover:border-line-strong hover:bg-surface-muted',
  soft: 'bg-primary-soft text-primary-ink hover:bg-primary-soft-hover',
  ghost: 'text-muted hover:bg-primary-softer hover:text-ink',
  danger: 'bg-danger text-white hover:bg-red-700',
  dangerSoft: 'bg-danger-soft text-danger hover:bg-red-100',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 rounded-btn px-3.5 text-[13px] gap-1.5',
  md: 'h-10 rounded-btn px-4 text-sm gap-2',
  lg: 'h-11 rounded-btn px-5 text-sm gap-2',
  icon: 'size-9 rounded-btn',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  fullWidth?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    disabled,
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.985]',
        'disabled:pointer-events-none disabled:opacity-55',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  )
})
