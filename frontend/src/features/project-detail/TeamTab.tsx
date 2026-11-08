import {
  AlertTriangle,
  Copy,
  Crown,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  UserMinus,
  UserRoundCog,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import type { WorkspaceMemberResponse, WorkspaceResponse } from '@/api/types'
import { useRemoveMember } from '@/api/queries/workspaces'
import { useRequestRemoval } from '@/api/queries/removal'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/DropdownMenu'
import { Tag } from '@/components/ui/Chip'
import { getErrorMessage } from '@/lib/errors'
import { formatDate } from '@/lib/dates'
import { roleLabel } from '@/lib/format'
import { useCopy } from '@/lib/useCopy'
import { cn } from '@/lib/cn'
import { AddMemberDialog } from './AddMemberDialog'
import { ChangeRoleDialog } from './ChangeRoleDialog'
import { RemovalRequestsCard } from './RemovalRequestsCard'

export function TeamTab({
  workspace,
  currentUserId,
  isLead,
  isOwner,
}: {
  workspace: WorkspaceResponse
  currentUserId: string
  isLead: boolean
  isOwner: boolean
}) {
  const copy = useCopy()
  const removeMember = useRemoveMember(workspace.id)
  const requestRemoval = useRequestRemoval(workspace.id)

  const [addOpen, setAddOpen] = useState(false)
  const [roleTarget, setRoleTarget] = useState<WorkspaceMemberResponse | null>(null)
  const [removeTarget, setRemoveTarget] = useState<WorkspaceMemberResponse | null>(null)
  const [requestTarget, setRequestTarget] = useState<WorkspaceMemberResponse | null>(null)

  const leadCount = workspace.members.filter((member) => member.role === 'TEAM_LEAD').length
  const isFull = workspace.members.length >= 5

  const confirmRemove = async () => {
    if (!removeTarget) return
    try {
      await removeMember.mutateAsync(removeTarget.userId)
      toast.success(`${removeTarget.name} was removed from the crew`)
      setRemoveTarget(null)
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  const confirmRequest = async () => {
    if (!requestTarget) return
    try {
      const request = await requestRemoval.mutateAsync(requestTarget.userId)
      toast.success('Removal request created', {
        description: `Your approval is recorded. ${request.requiredApprovals - request.approvalCount} more lead approval(s) needed.`,
      })
      setRequestTarget(null)
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <Card>
          <CardHeader
            title="Team members"
            description={`${workspace.members.length} of 5 slots filled · ${leadCount} Team Lead${leadCount === 1 ? '' : 's'}`}
            action={
              isLead ? (
                <Button size="sm" onClick={() => setAddOpen(true)} disabled={isFull}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add member
                </Button>
              ) : undefined
            }
          />

          <div className="mt-4 space-y-2">
            {workspace.members.map((member) => (
              <MemberRow
                key={member.userId}
                member={member}
                owner={member.userId === workspace.ownerId}
                you={member.userId === currentUserId}
                isLead={isLead}
                isOwner={isOwner}
                currentUserId={currentUserId}
                leadCount={leadCount}
                onCopyId={() => void copy(member.userId, `${member.name}'s member ID copied`)}
                onChangeRole={() => setRoleTarget(member)}
                onRemove={() => setRemoveTarget(member)}
                onRequestRemoval={() => setRequestTarget(member)}
              />
            ))}
          </div>

          {isFull && (
            <p className="mt-4 rounded-lg bg-warning-soft px-3 py-2 text-[11px] font-semibold text-warning">
              This crew is at the five-member limit. Remove a member to open a slot.
            </p>
          )}
        </Card>

        {isLead && (
          <Card className="bg-gradient-to-br from-primary-softer to-white">
            <CardHeader title="Lead approval rule" description="Why some removals need a vote." />
            <div className="mt-3 flex items-start gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-soft">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </span>
              <p className="text-[11.5px] leading-relaxed text-muted">
                With one Team Lead, removals happen immediately. With two or more, the backend
                creates a removal request and requires every lead to approve it.
              </p>
            </div>
          </Card>
        )}
      </div>

      <div className="space-y-4">
        {isLead && <RemovalRequestsCard workspaceId={workspace.id} currentUserId={currentUserId} />}

        <Card>
          <CardHeader title="Crew rules" />
          <ul className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-muted">
            {[
              'Maximum five members per project.',
              'A lead cannot remove another lead.',
              'The last Team Lead cannot be demoted.',
              'Only the owner can transfer ownership.',
            ].map((rule) => (
              <li key={rule} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/60" />
                {rule}
              </li>
            ))}
          </ul>
        </Card>

        {!isLead && (
          <Card className="flex items-start gap-2.5 bg-surface-muted/60">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-muted">
              Only Team Leads can add, remove, or re-role members. Ask a lead if something needs to
              change.
            </p>
          </Card>
        )}
      </div>

      <AddMemberDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        workspaceId={workspace.id}
        currentUserId={currentUserId}
        memberCount={workspace.members.length}
      />

      <ChangeRoleDialog
        open={Boolean(roleTarget)}
        onOpenChange={(open) => {
          if (!open) setRoleTarget(null)
        }}
        workspaceId={workspace.id}
        member={roleTarget}
        isOwner={isOwner}
        leadCount={leadCount}
        currentUserId={currentUserId}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null)
        }}
        title={`Remove ${removeTarget?.name ?? 'this member'}?`}
        description="They will lose access to this project immediately. You can add them again later with their member ID."
        confirmLabel="Remove member"
        loading={removeMember.isPending}
        onConfirm={() => void confirmRemove()}
      />

      <ConfirmDialog
        open={Boolean(requestTarget)}
        onOpenChange={(open) => {
          if (!open) setRequestTarget(null)
        }}
        title={`Request removal of ${requestTarget?.name ?? 'this member'}?`}
        description={`This crew has ${leadCount} Team Leads, so the backend requires every lead to approve. Your approval is recorded now.`}
        confirmLabel="Request removal"
        tone="primary"
        loading={requestRemoval.isPending}
        onConfirm={() => void confirmRequest()}
      />
    </div>
  )
}

function MemberRow({
  member,
  owner,
  you,
  isLead,
  isOwner,
  currentUserId,
  leadCount,
  onCopyId,
  onChangeRole,
  onRemove,
  onRequestRemoval,
}: {
  member: WorkspaceMemberResponse
  owner: boolean
  you: boolean
  isLead: boolean
  isOwner: boolean
  currentUserId: string
  leadCount: number
  onCopyId: () => void
  onChangeRole: () => void
  onRemove: () => void
  onRequestRemoval: () => void
}) {
  const changingSelf = member.userId === currentUserId
  const targetIsLead = member.role === 'TEAM_LEAD'

  const canChangeRole =
    isLead &&
    !(changingSelf && isOwner) &&
    !(targetIsLead && !changingSelf) &&
    !(targetIsLead && leadCount <= 1)

  const canRemove = isLead && !changingSelf && !targetIsLead
  const needsApproval = canRemove && leadCount >= 2

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-line p-3 transition hover:border-line-strong sm:flex-row sm:items-center',
        you && 'bg-primary-softer/40',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={member.name} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-[13px] font-bold text-ink">{member.name}</p>
            {owner && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-warning-soft px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-warning">
                <Crown className="size-2.5" aria-hidden="true" />
                Owner
              </span>
            )}
            {you && (
              <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary-ink">
                You
              </span>
            )}
          </div>
          <p className="truncate text-[10.5px] text-muted">{member.email}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Tag>{roleLabel(member.role)}</Tag>
          <span className="text-[9.5px] font-medium text-faint">
            Joined {formatDate(member.joinedAt)}
          </span>
        </div>

        <Menu>
          <MenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Actions for ${member.name}`}>
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </Button>
          </MenuTrigger>
          <MenuContent>
            <MenuItem icon={Copy} onSelect={onCopyId}>
              Copy member ID
            </MenuItem>

            {canChangeRole && (
              <MenuItem icon={UserRoundCog} onSelect={onChangeRole}>
                Change role
              </MenuItem>
            )}

            {(canRemove || needsApproval) && <MenuSeparator />}

            {canRemove && !needsApproval && (
              <MenuItem icon={UserMinus} danger onSelect={onRemove}>
                Remove from crew
              </MenuItem>
            )}

            {needsApproval && (
              <MenuItem icon={Users} danger onSelect={onRequestRemoval}>
                Request removal
              </MenuItem>
            )}

            {!isLead && <MenuSeparator />}
            {!isLead && <MenuLabelNote />}
          </MenuContent>
        </Menu>
      </div>
    </div>
  )
}

function MenuLabelNote() {
  return <p className="px-2.5 py-1.5 text-[10px] text-faint">Lead access required for changes</p>
}
