import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { WorkspaceMemberResponse, WorkspaceRole } from '@/api/types'
import { useUpdateMemberRole } from '@/api/queries/workspaces'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Field } from '@/components/ui/Field'
import { Select } from '@/components/ui/Select'
import { Avatar } from '@/components/ui/Avatar'
import { getErrorMessage } from '@/lib/errors'
import { roleLabel, roleValues } from '@/lib/format'

export function ChangeRoleDialog({
  open,
  onOpenChange,
  workspaceId,
  member,
  isOwner,
  leadCount,
  currentUserId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceId: string
  member: WorkspaceMemberResponse | null
  isOwner: boolean
  leadCount: number
  currentUserId: string
}) {
  const updateRole = useUpdateMemberRole(workspaceId)
  const [role, setRole] = useState<WorkspaceRole>('FRONTEND_DEVELOPER')

  useEffect(() => {
    if (member) setRole(member.role)
  }, [member])

  const isSelf = member?.userId === currentUserId
  const lastLead = member?.role === 'TEAM_LEAD' && leadCount <= 1
  const ownerSelf = isSelf && isOwner

  const save = async () => {
    if (!member) return

    try {
      await updateRole.mutateAsync({ userId: member.userId, input: { role } })
      toast.success(`${member.name} is now ${roleLabel(role)}`)
      onOpenChange(false)
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Change crew role"
      description="Roles describe ownership. Team Leads can manage members."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => void save()}
            loading={updateRole.isPending}
            disabled={!member || role === member.role || ownerSelf || lastLead}
          >
            Save role
          </Button>
        </>
      }
    >
      {member && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 rounded-xl bg-surface-muted p-3">
            <Avatar name={member.name} size="md" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-ink">{member.name}</p>
              <p className="truncate text-[11px] text-muted">{member.email}</p>
              <p className="mt-0.5 text-[10.5px] font-semibold text-primary">
                Currently {roleLabel(member.role)}
              </p>
            </div>
          </div>

          <Field label="New role" htmlFor="change-role">
            <Select
              id="change-role"
              value={role}
              onChange={(event) => setRole(event.target.value as WorkspaceRole)}
            >
              {roleValues.map((value) => (
                <option key={value} value={value}>
                  {roleLabel(value)}
                </option>
              ))}
            </Select>
          </Field>

          {ownerSelf && (
            <p className="rounded-lg bg-warning-soft px-3 py-2 text-[11px] font-semibold text-warning">
              As the owner, transfer ownership before changing your own role.
            </p>
          )}
          {lastLead && !ownerSelf && (
            <p className="rounded-lg bg-warning-soft px-3 py-2 text-[11px] font-semibold text-warning">
              A crew needs at least one Team Lead. Promote someone else first.
            </p>
          )}
          {member.role === 'TEAM_LEAD' && !isSelf && (
            <p className="rounded-lg bg-warning-soft px-3 py-2 text-[11px] font-semibold text-warning">
              Leads cannot change another lead&apos;s role.
            </p>
          )}
        </div>
      )}
    </Dialog>
  )
}
