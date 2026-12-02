import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import type { ApplicationResponse } from '@/api/types'
import { useUpdateApplication } from '@/api/queries/applications'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Field } from '@/components/ui/Field'
import { validateCvFile } from '@/lib/cv'
import { getErrorMessage, getFieldErrors } from '@/lib/errors'
import { CvInput } from './CvInput'

const schema = z.object({
  cv: z
    .custom<File>((value) => value instanceof File, 'Choose your replacement CV')
    .superRefine((file, context) => {
      const message = validateCvFile(file)
      if (message) context.addIssue({ code: 'custom', message })
    }),
})

type FormValues = z.infer<typeof schema>

export function ReplaceCvDialog({
  application,
  onOpenChange,
}: {
  application: ApplicationResponse | null
  onOpenChange: (open: boolean) => void
}) {
  const update = useUpdateApplication()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { cv: undefined },
  })

  useEffect(() => {
    if (application) {
      reset({ cv: undefined })
      setServerError(null)
    }
  }, [application, reset])

  const onSubmit = handleSubmit(async (values) => {
    if (!application) return
    setServerError(null)

    try {
      await update.mutateAsync({ applicationId: application.id, cv: values.cv })
      toast.success('CV replaced', {
        description: 'The workspace Team Leads will see your new CV.',
      })
      onOpenChange(false)
    } catch (error) {
      const fieldErrors = getFieldErrors(error)
      if (fieldErrors.cv) setError('cv', { message: fieldErrors.cv })
      else setServerError(getErrorMessage(error))
    }
  })

  return (
    <Dialog
      open={Boolean(application)}
      onOpenChange={onOpenChange}
      title="Replace CV"
      description="Upload a new CV for this application. The previous file will be replaced."
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={update.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" form="replace-cv-form" loading={update.isPending}>
            <Upload className="size-4" aria-hidden="true" />
            Upload replacement
          </Button>
        </>
      }
    >
      <form id="replace-cv-form" noValidate onSubmit={onSubmit}>
        {serverError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-danger/15 bg-danger-soft/70 px-3 py-2.5 text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="text-[11.5px] font-semibold leading-relaxed">{serverError}</p>
          </div>
        )}

        <Field
          label="New CV"
          htmlFor="replacement-cv"
          error={errors.cv?.message}
          hint="PDF, DOC, or DOCX. Maximum 5 MB."
          required
        >
          <Controller
            control={control}
            name="cv"
            render={({ field }) => (
              <CvInput
                id="replacement-cv"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.cv?.message}
                disabled={update.isPending}
              />
            )}
          />
        </Field>
      </form>
    </Dialog>
  )
}
