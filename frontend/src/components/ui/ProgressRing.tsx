import { motion, useReducedMotion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface ProgressRingProps {
  value: number
  size?: number
  strokeWidth?: number
  children?: ReactNode
  className?: string
  trackClassName?: string
  gradientFrom?: string
  gradientTo?: string
}

export function ProgressRing({
  value,
  size = 72,
  strokeWidth = 7,
  children,
  className,
  trackClassName = 'stroke-primary-soft',
  gradientFrom = '#7c3aed',
  gradientTo = '#a78bfa',
}: ProgressRingProps) {
  const gradientId = useId().replace(/:/g, '')
  const clamped = Math.min(100, Math.max(0, value))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - clamped / 100)
  const reduced = useReducedMotion()

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(clamped)} percent complete`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={gradientFrom} />
            <stop offset="100%" stopColor={gradientTo} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackClassName}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: reduced ? offset : circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 60, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export function XpBar({
  value,
  max,
  className,
  showLabel = false,
  trackClassName,
  barClassName,
}: {
  value: number
  max: number
  className?: string
  showLabel?: boolean
  trackClassName?: string
  barClassName?: string
}) {
  const percentage = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  const reduced = useReducedMotion()

  return (
    <div className={cn('w-full', className)}>
      <div className={cn('h-2 overflow-hidden rounded-full bg-primary-soft', trackClassName)}>
        <motion.div
          className={cn(
            'h-full rounded-full bg-gradient-to-r from-primary to-primary-bright',
            barClassName,
          )}
          initial={{ width: reduced ? `${percentage}%` : 0 }}
          animate={{ width: `${percentage}%` }}
          transition={reduced ? { duration: 0 } : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      {showLabel && (
        <div className="mt-1.5 flex justify-between text-[10.5px] font-semibold text-muted">
          <span>{Math.round(value)} XP</span>
          <span>{Math.round(max)} XP</span>
        </div>
      )}
    </div>
  )
}
