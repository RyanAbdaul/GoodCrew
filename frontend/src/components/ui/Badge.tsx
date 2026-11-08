import type { ReactNode } from 'react'
import type { WorkspaceStatus } from '@/api/types'
import { cn } from '@/lib/cn'

const statusStyles: Record<WorkspaceStatus, string> = {
  PENDING: 'bg-warning-soft text-warning',
  ACTIVE: 'bg-primary-soft text-primary-ink',
  COMPLETED: 'bg-success-soft text-success',
  CLOSED: 'bg-surface-muted text-muted',
}

const statusLabels: Record<WorkspaceStatus, string> = {
  PENDING: 'Forming',
  ACTIVE: 'Active',
  COMPLETED: 'Completed',
  CLOSED: 'Closed',
}

export function workspaceStatusLabel(status: WorkspaceStatus) {
  return statusLabels[status]
}

export function StatusBadge({
  status,
  className,
}: {
  status: WorkspaceStatus
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold',
        statusStyles[status],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-80" />
      {statusLabels[status]}
    </span>
  )
}

export function Badge({
  children,
  tone = 'primary',
  className,
}: {
  children: ReactNode
  tone?: 'primary' | 'neutral' | 'success' | 'warning' | 'danger'
  className?: string
}) {
  const tones = {
    primary: 'bg-primary-soft text-primary-ink',
    neutral: 'bg-surface-muted text-muted border border-line',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-danger-soft text-danger',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
