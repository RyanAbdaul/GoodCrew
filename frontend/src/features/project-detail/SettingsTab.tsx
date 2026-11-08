import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ArrowRight, Crown, LogOut, Save, Trash2, UserRoundCog } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import type { WorkspaceResponse, WorkspaceStatus } from '@/api/types'
import {
  useDeleteWorkspace,
  useRemoveMember,
  useTransferOwnership,
  useUpdateWorkspace,
} from '@/api/queries/workspaces'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { getErrorMessage, getFieldErrors } from '@/lib/errors'
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/dates'
import { initials } from '@/lib/format'

const statuses: Array<{ value: WorkspaceStatus; label: string }> = [
  { value: 'PENDING', label: 'Forming' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CLOSED', label: 'Closed' },
]

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Give your project a title')
    .max(200, 'Use at most 200 characters'),
  description: z
    .string()
    .trim()
    .min(1, 'Describe what the crew is building')
    .max(3000, 'Use at most 3000 characters'),
  dueDate: z
    .string()
    .optional()
    .refine(
      (value) => !value || new Date(value).getTime() > Date.now(),
      'Choose a future date and time',
    ),
  status: z.enum(['PENDING', 'ACTIVE', 'COMPLETED', 'CLOSED']),
})

type FormValues = z.infer<typeof schema>

export function SettingsTab({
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
  const navigate = useNavigate()
  const updateWorkspace = useUpdateWorkspace(workspace.id)
  const deleteWorkspace = useDeleteWorkspace(workspace.id)
  const removeMember = useRemoveMember(workspace.id)
  const transferOwnership = useTransferOwnership(workspace.id)

  const [serverError, setServerError] = useState<string | null>(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [newOwnerId, setNewOwnerId] = useState('')

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: workspace.title,
      description: workspace.description,
      dueDate: toDateTimeLocalValue(workspace.dueDate),
      status: workspace.status,
    },
  })

  const description = watch('description') ?? ''
  const owner = workspace.members.find((member) => member.userId === workspace.ownerId)
  const otherMembers = workspace.members.filter((member) => member.userId !== currentUserId)

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)

    try {
      await updateWorkspace.mutateAsync({
        title: values.title.trim(),
        description: values.description.trim(),
        dueDate: values.dueDate ? fromDateTimeLocalValue(values.dueDate) : null,
        status: values.status,
      })
      toast.success('Project updated')
    } catch (error) {
      const fieldErrors = getFieldErrors(error)
      for (const [field, message] of Object.entries(fieldErrors)) {
        setError(field as keyof FormValues, { message })
      }
      setServerError(getErrorMessage(error))
    }
  })

  const confirmTransfer = async () => {
    if (!newOwnerId) return
    try {
      await transferOwnership.mutateAsync({ userId: newOwnerId })
      toast.success('Ownership transferred', {
        description: 'The new owner is now a Team Lead too.',
      })
      setTransferOpen(false)
      setNewOwnerId('')
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  const confirmLeave = async () => {
    try {
      await removeMember.mutateAsync(currentUserId)
      toast.success('You left the crew')
      navigate('/app/projects', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  const confirmDelete = async () => {
    try {
      await deleteWorkspace.mutateAsync()
      toast.success('Project deleted')
      navigate('/app/projects', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <Card>
          <CardHeader
            title="Project details"
            description={
              isLead
                ? 'Update the brief, deadline, and lifecycle status.'
                : 'Only Team Leads can edit project details.'
            }
          />

          {!isLead && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2.5">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
              <p className="text-[11px] leading-relaxed text-muted">
                You can read this page, but changes are restricted to Team Leads.
              </p>
            </div>
          )}

          <form noValidate onSubmit={onSubmit} className="mt-4 flex flex-col gap-4">
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-danger/15 bg-danger-soft/70 px-3 py-2.5 text-[11.5px] font-semibold text-danger"
              >
                {serverError}
              </div>
            )}

            <Field
              label="Project title"
              htmlFor="settings-title"
              error={errors.title?.message}
              required
            >
              <Input
                id="settings-title"
                disabled={!isLead}
                aria-invalid={Boolean(errors.title)}
                {...register('title')}
              />
            </Field>

            <Field
              label="Brief"
              htmlFor="settings-description"
              error={errors.description?.message}
              hint={!errors.description ? `${description.length}/3000 characters` : undefined}
              required
            >
              <Textarea
                id="settings-description"
                rows={5}
                disabled={!isLead}
                aria-invalid={Boolean(errors.description)}
                {...register('description')}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Status"
                htmlFor="settings-status"
                error={errors.status?.message}
                hint="Forming → Active → Completed → Closed"
              >
                <Select id="settings-status" disabled={!isLead} {...register('status')}>
                  {statuses.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Due date"
                htmlFor="settings-due"
                error={errors.dueDate?.message}
                optional
              >
                <Input
                  id="settings-due"
                  type="datetime-local"
                  disabled={!isLead}
                  aria-invalid={Boolean(errors.dueDate)}
                  {...register('dueDate')}
                />
              </Field>
            </div>

            {isLead && (
              <div className="flex justify-end border-t border-line pt-4">
                <Button type="submit" loading={updateWorkspace.isPending} disabled={!isDirty}>
                  <Save className="size-4" aria-hidden="true" />
                  Save changes
                </Button>
              </div>
            )}
          </form>
        </Card>

        <Card>
          <CardHeader title="Ownership" description="Every project has exactly one owner." />

          <div className="mt-4 flex items-center gap-3 rounded-xl border border-line p-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-warning-soft text-warning">
              <Crown className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold text-ink">{owner?.name ?? 'Unknown owner'}</p>
              <p className="text-[10.5px] text-muted">{owner?.email}</p>
            </div>
            <span className="rounded-full bg-warning-soft px-2 py-1 text-[9.5px] font-bold uppercase tracking-wide text-warning">
              Owner
            </span>
          </div>

          {isOwner ? (
            <div className="mt-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <Field
                  label="New owner"
                  htmlFor="new-owner"
                  className="flex-1"
                  hint="They are promoted to Team Lead automatically."
                >
                  <Select
                    id="new-owner"
                    value={newOwnerId}
                    onChange={(event) => setNewOwnerId(event.target.value)}
                  >
                    <option value="">Select a member…</option>
                    {otherMembers.map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {member.name} — {member.email}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button
                  variant="secondary"
                  className="sm:mb-0"
                  disabled={!newOwnerId || otherMembers.length === 0}
                  onClick={() => setTransferOpen(true)}
                >
                  <UserRoundCog className="size-4" aria-hidden="true" />
                  Transfer
                </Button>
              </div>
              {otherMembers.length === 0 && (
                <p className="mt-2 text-[11px] font-semibold text-warning">
                  Add another member before transferring ownership.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-4 text-[11.5px] leading-relaxed text-muted">
              Only the current owner can transfer ownership. The new owner is promoted to Team Lead
              and the previous owner stays a Team Lead.
            </p>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Membership" description="Your access to this project." />
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-surface-muted p-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-bright text-[11px] font-extrabold text-white">
              {initials(workspace.title)}
            </span>
            <div>
              <p className="text-[12px] font-bold text-ink">
                {isOwner
                  ? 'You own this project'
                  : isLead
                    ? 'You lead this project'
                    : 'You are a member'}
              </p>
              <p className="text-[10.5px] text-muted">Member since the crew formed</p>
            </div>
          </div>

          {isOwner ? (
            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Transfer ownership before leaving. The backend will block an owner from leaving
              without a successor.
            </p>
          ) : (
            <Button
              variant="dangerSoft"
              fullWidth
              className="mt-4"
              onClick={() => setLeaveOpen(true)}
            >
              <LogOut className="size-4" aria-hidden="true" />
              Leave this crew
            </Button>
          )}
        </Card>

        {isLead && (
          <Card className="border-danger/20">
            <CardHeader title="Danger zone" description="Permanent actions for this project." />
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              A project cannot be deleted when it is older than 21 days, active, and has activity
              within the last 3 days. The API enforces this guard.
            </p>
            <Button variant="danger" fullWidth className="mt-4" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="size-4" aria-hidden="true" />
              Delete project
            </Button>
          </Card>
        )}

        <Card className="flex items-start gap-2.5 bg-surface-muted/60">
          <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-muted">
            Status changes feed your crew score. Marking a project Completed earns the biggest XP
            bump.
          </p>
        </Card>
      </div>

      <ConfirmDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        title="Transfer ownership?"
        description="The selected member becomes the owner and a Team Lead. You stay a Team Lead but can no longer leave without transferring again."
        confirmLabel="Transfer ownership"
        tone="primary"
        loading={transferOwnership.isPending}
        onConfirm={() => void confirmTransfer()}
      />

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title="Leave this crew?"
        description="You will lose access to the project immediately. A Team Lead can add you back with your member ID."
        confirmLabel="Leave crew"
        loading={removeMember.isPending}
        onConfirm={() => void confirmLeave()}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this project?"
        description="This removes the project and its members from the API. It cannot be undone."
        confirmLabel="Delete project"
        loading={deleteWorkspace.isPending}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
