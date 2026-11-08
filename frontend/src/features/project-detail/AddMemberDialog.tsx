import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Copy, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAddMember } from '@/api/queries/workspaces'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { getErrorMessage, getFieldErrors } from '@/lib/errors'
import { roleLabel, roleValues } from '@/lib/format'
import { useCopy } from '@/lib/useCopy'

const schema = z.object({
  userId: z.uuid('Paste the teammate’s member ID (a UUID)'),
  role: z.enum(roleValues),
})

type FormValues = z.infer<typeof schema>

export function AddMemberDialog({
  open,
  onOpenChange,
  workspaceId,
  currentUserId,
  memberCount,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceId: string
  currentUserId: string
  memberCount: number
}) {
  const addMember = useAddMember(workspaceId)
  const copy = useCopy()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { userId: '', role: 'FRONTEND_DEVELOPER' },
  })

  useEffect(() => {
    if (open) {
      reset({ userId: '', role: 'FRONTEND_DEVELOPER' })
      setServerError(null)
    }
  }, [open, reset])

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)

    try {
      const member = await addMember.mutateAsync({
        userId: values.userId.trim(),
        role: values.role,
      })
      toast.success(`${member.name} joined the crew`, {
        description: `Role: ${roleLabel(member.role)}`,
      })
      onOpenChange(false)
    } catch (error) {
      const fieldErrors = getFieldErrors(error)
      for (const [field, message] of Object.entries(fieldErrors)) {
        setError(field as keyof FormValues, { message })
      }
      setServerError(getErrorMessage(error))
    }
  })

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Add a teammate"
      description={`The crew has ${5 - memberCount} open slot${5 - memberCount === 1 ? '' : 's'}.`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-member-form"
            loading={addMember.isPending}
            disabled={memberCount >= 5}
          >
            Add to crew
          </Button>
        </>
      }
    >
      <form id="add-member-form" noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/15 bg-danger-soft/70 px-3 py-2.5 text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="text-[11.5px] font-semibold leading-relaxed">{serverError}</p>
          </div>
        )}

        <Field
          label="Member ID"
          htmlFor="member-id"
          error={errors.userId?.message}
          hint="Ask your teammate to copy their member ID from Profile → Member ID."
          required
        >
          <Input
            id="member-id"
            placeholder="9f1c2b3a-…"
            autoComplete="off"
            spellCheck={false}
            className="font-mono text-[12.5px]"
            aria-invalid={Boolean(errors.userId)}
            aria-describedby={errors.userId ? 'member-id-error' : 'member-id-hint'}
            {...register('userId')}
          />
        </Field>

        <Field label="Crew role" htmlFor="member-role" error={errors.role?.message} required>
          <Select id="member-role" aria-invalid={Boolean(errors.role)} {...register('role')}>
            {roleValues.map((role) => (
              <option key={role} value={role}>
                {roleLabel(role)}
              </option>
            ))}
          </Select>
        </Field>

        {memberCount >= 5 ? (
          <p className="rounded-lg bg-warning-soft px-3 py-2 text-[11px] font-semibold text-warning">
            This crew is full. Remove a member before adding someone new.
          </p>
        ) : (
          <div className="flex items-start gap-2 rounded-lg bg-primary-softer px-3 py-2.5 text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-[10.5px] leading-relaxed">
              The API adds members by user ID. No email lookup exists yet, so IDs are the reliable
              path.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => void copy(currentUserId, 'Your member ID is copied')}
          className="inline-flex items-center gap-1.5 self-start text-[11px] font-bold text-primary transition hover:text-primary-hover"
        >
          <Copy className="size-3" aria-hidden="true" />
          Copy my member ID to share
        </button>
      </form>
    </Dialog>
  )
}
