import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useApplyForWorkspace } from '@/api/queries/applications'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { validateCvFile } from '@/lib/cv'
import { getErrorMessage, getFieldErrors } from '@/lib/errors'
import { CvInput } from './CvInput'

const schema = z.object({
  workspaceId: z.uuid('Enter the workspace ID shared by a Team Lead'),
  cv: z
    .custom<File>((value) => value instanceof File, 'Choose your CV')
    .superRefine((file, context) => {
      const message = validateCvFile(file)
      if (message) context.addIssue({ code: 'custom', message })
    }),
})

type FormValues = z.infer<typeof schema>

export function ApplyApplicationDialog({
  open,
  onOpenChange,
  workspaceId,
  workspaceTitle,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceId?: string
  workspaceTitle?: string
}) {
  const apply = useApplyForWorkspace()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { workspaceId: workspaceId ?? '', cv: undefined },
  })

  useEffect(() => {
    if (open) {
      reset({ workspaceId: workspaceId ?? '', cv: undefined })
      setServerError(null)
    }
  }, [open, reset, workspaceId])

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)

    try {
      await apply.mutateAsync({ workspaceId: values.workspaceId.trim(), cv: values.cv })
      toast.success('Application sent', {
        description: 'Your CV is now with the workspace Team Leads.',
      })
      onOpenChange(false)
    } catch (error) {
      const fieldErrors = getFieldErrors(error)
      let mappedFieldError = false

      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field === 'workspaceId' || field === 'cv') {
          setError(field, { message })
          mappedFieldError = true
        }
      }

      if (!mappedFieldError) setServerError(getErrorMessage(error))
    }
  })

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={workspaceTitle ? `Apply to ${workspaceTitle}` : 'Apply to a workspace'}
      description="Choose your CV and send it to the workspace Team Leads."
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={apply.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" form="apply-application-form" loading={apply.isPending}>
            <Send className="size-4" aria-hidden="true" />
            Send application
          </Button>
        </>
      }
    >
      <form
        id="apply-application-form"
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-4"
      >
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/15 bg-danger-soft/70 px-3 py-2.5 text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="text-[11.5px] font-semibold leading-relaxed">{serverError}</p>
          </div>
        )}

        {!workspaceId && (
          <Field
            label="Workspace ID"
            htmlFor="apply-workspace-id"
            error={errors.workspaceId?.message}
            hint="Paste the workspace ID shared by a Team Lead."
            required
          >
            <Input
              id="apply-workspace-id"
              placeholder="9f1c2b3a-…"
              autoComplete="off"
              spellCheck={false}
              className="font-mono text-[12.5px]"
              aria-invalid={Boolean(errors.workspaceId)}
              aria-describedby={
                errors.workspaceId ? 'apply-workspace-id-error' : 'apply-workspace-id-hint'
              }
              {...register('workspaceId')}
            />
          </Field>
        )}

        <Field
          label="CV"
          htmlFor="application-cv"
          error={errors.cv?.message}
          hint="PDF, DOC, or DOCX. Maximum 5 MB."
          required
        >
          <Controller
            control={control}
            name="cv"
            render={({ field }) => (
              <CvInput
                id="application-cv"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.cv?.message}
                disabled={apply.isPending}
              />
            )}
          />
        </Field>
      </form>
    </Dialog>
  )
}
