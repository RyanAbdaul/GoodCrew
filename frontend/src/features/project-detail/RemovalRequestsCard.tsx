import { Check, RefreshCw, ShieldCheck, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { toast } from 'sonner'
import type { RemovalRequestStatus, WorkspaceRemovalRequestResponse } from '@/api/types'
import { useApproveRemoval, useRejectRemoval, useRemovalRequests } from '@/api/queries/removal'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { XpBar } from '@/components/ui/ProgressRing'
import { EmptyState } from '@/components/ui/EmptyState'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { getErrorMessage } from '@/lib/errors'
import { formatRelative } from '@/lib/dates'
import { cn } from '@/lib/cn'

const statusTone: Record<
  RemovalRequestStatus,
  'primary' | 'neutral' | 'success' | 'warning' | 'danger'
> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
}

const statusLabel: Record<RemovalRequestStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

export function RemovalRequestsCard({
  workspaceId,
  currentUserId,
}: {
  workspaceId: string
  currentUserId: string
}) {
  const query = useRemovalRequests(workspaceId)
  const approve = useApproveRemoval(workspaceId)
  const reject = useRejectRemoval(workspaceId)

  const act = async (kind: 'approve' | 'reject', requestId: string) => {
    try {
      if (kind === 'approve') {
        await approve.mutateAsync(requestId)
        toast.success('Approval recorded')
      } else {
        await reject.mutateAsync(requestId)
        toast.success('Removal request rejected')
      }
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  return (
    <Card>
      <CardHeader
        title="Removal requests"
        description="With two or more leads, removing a member needs every lead."
        action={
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink"
            aria-label="Refresh removal requests"
          >
            <RefreshCw
              className={cn('size-3.5', query.isFetching && 'animate-spin')}
              aria-hidden="true"
            />
          </button>
        }
      />

      <div className="mt-4">
        {query.isLoading ? (
          <ListSkeleton rows={2} />
        ) : query.isError ? (
          <p className="rounded-lg bg-danger-soft px-3 py-2 text-[11.5px] font-semibold text-danger">
            {getErrorMessage(query.error)}
          </p>
        ) : !query.data || query.data.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No open requests"
            description="Removal requests appear here when a lead asks to remove a member."
            className="py-8"
          />
        ) : (
          <div className="space-y-3">
            {query.data.map((request) => (
              <RequestRow
                key={request.id}
                request={request}
                currentUserId={currentUserId}
                busy={approve.isPending || reject.isPending}
                onApprove={() => void act('approve', request.id)}
                onReject={() => void act('reject', request.id)}
              />
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

function RequestRow({
  request,
  currentUserId,
  busy,
  onApprove,
  onReject,
}: {
  request: WorkspaceRemovalRequestResponse
  currentUserId: string
  busy: boolean
  onApprove: () => void
  onReject: () => void
}) {
  const voted = request.approvals.some((approval) => approval.userId === currentUserId)
  const pending = request.status === 'PENDING'

  return (
    <div className="rounded-xl border border-line p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12.5px] font-bold text-ink">Remove {request.targetName}</p>
          <p className="mt-0.5 text-[10.5px] text-muted">
            Requested by {request.requestedByName} · {formatRelative(request.createdAt)}
          </p>
        </div>
        <Badge tone={statusTone[request.status]}>{statusLabel[request.status]}</Badge>
      </div>

      {pending && (
        <>
          <div className="mt-3 flex items-center justify-between text-[10.5px] font-bold text-muted">
            <span>Lead approvals</span>
            <span>
              {request.approvalCount}/{request.requiredApprovals}
            </span>
          </div>
          <XpBar value={request.approvalCount} max={request.requiredApprovals} className="mt-1.5" />
        </>
      )}

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {request.approvals.map((approval) => (
          <li
            key={approval.userId}
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold',
              approval.decision === 'APPROVED'
                ? 'bg-success-soft text-success'
                : 'bg-danger-soft text-danger',
            )}
          >
            {approval.decision === 'APPROVED' ? (
              <Check className="size-2.5" aria-hidden="true" />
            ) : (
              <X className="size-2.5" aria-hidden="true" />
            )}
            {approval.name}
          </li>
        ))}
      </ul>

      {pending && (
        <div className="mt-3 flex gap-2">
          <Button
            size="sm"
            variant="soft"
            className="flex-1"
            onClick={onApprove}
            disabled={voted || busy}
          >
            <ThumbsUp className="size-3.5" aria-hidden="true" />
            {voted ? 'Vote recorded' : 'Approve'}
          </Button>
          <Button
            size="sm"
            variant="dangerSoft"
            className="flex-1"
            onClick={onReject}
            disabled={voted || busy}
          >
            <ThumbsDown className="size-3.5" aria-hidden="true" />
            Reject
          </Button>
        </div>
      )}

      {request.resolvedAt && (
        <p className="mt-2 text-[10px] text-faint">Resolved {formatRelative(request.resolvedAt)}</p>
      )}
    </div>
  )
}
