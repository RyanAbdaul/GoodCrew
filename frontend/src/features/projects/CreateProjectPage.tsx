import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight, CalendarClock, Check, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { useCreateWorkspace } from '@/api/queries/workspaces'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { PageHeader } from '@/components/ui/PageHeader'
import { getErrorMessage, getFieldErrors } from '@/lib/errors'
import { fromDateTimeLocalValue } from '@/lib/dates'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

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
})

type FormValues = z.infer<typeof schema>

export default function CreateProjectPage() {
  useDocumentTitle('New project')
  const navigate = useNavigate()
  const createWorkspace = useCreateWorkspace()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', description: '', dueDate: '' },
  })

  const title = watch('title') ?? ''
  const description = watch('description') ?? ''

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)

    try {
      const workspace = await createWorkspace.mutateAsync({
        title: values.title.trim(),
        description: values.description.trim(),
        dueDate: values.dueDate ? fromDateTimeLocalValue(values.dueDate) : null,
      })

      toast.success('Project created', {
        description: 'You are the first Team Lead. Invite your crew next.',
      })
      navigate(`/app/projects/${workspace.id}`, { replace: true })
    } catch (error) {
      const fieldErrors = getFieldErrors(error)
      for (const [field, message] of Object.entries(fieldErrors)) {
        setError(field as keyof FormValues, { message })
      }
      if (Object.keys(fieldErrors).length === 0) {
        setServerError(getErrorMessage(error))
      }
    }
  })

  return (
    <div>
      <PageHeader
        backTo="/app/projects"
        backLabel="All projects"
        eyebrow="New crew"
        title="Start a project"
        description="Give your crew a clear brief. You can refine the details later in project settings."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-danger/15 bg-danger-soft/70 px-3.5 py-3 text-[12px] font-semibold text-danger"
              >
                {serverError}
              </div>
            )}

            <Field
              label="Project title"
              htmlFor="title"
              error={errors.title?.message}
              hint={!errors.title ? `${title.length}/200 characters` : undefined}
              required
            >
              <Input
                id="title"
                placeholder="E-Commerce Platform"
                maxLength={200}
                autoFocus
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'title-error' : undefined}
                {...register('title')}
              />
            </Field>

            <Field
              label="Brief"
              htmlFor="description"
              error={errors.description?.message}
              hint={
                !errors.description
                  ? 'What are you building, who is it for, and what does done look like?'
                  : undefined
              }
              required
            >
              <Textarea
                id="description"
                placeholder="Build a modern e-commerce platform with Spring Boot and React. The crew owns the API, storefront, and checkout flow."
                rows={6}
                maxLength={3000}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? 'description-error' : undefined}
                {...register('description')}
              />
              <p className="mt-1 text-right text-[11px] font-medium text-faint">
                {description.length}/3000
              </p>
            </Field>

            <Field
              label="Due date"
              htmlFor="dueDate"
              error={errors.dueDate?.message}
              hint="Optional. New projects start as Forming until you switch them to Active."
              optional
            >
              <Input
                id="dueDate"
                type="datetime-local"
                aria-invalid={Boolean(errors.dueDate)}
                aria-describedby={errors.dueDate ? 'dueDate-error' : undefined}
                {...register('dueDate')}
              />
            </Field>

            <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
              <Link to="/app/projects">
                <Button variant="secondary" fullWidth type="button">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Cancel
                </Button>
              </Link>
              <Button type="submit" loading={createWorkspace.isPending}>
                Create project
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="bg-gradient-to-br from-primary-softer to-white">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-white text-primary shadow-soft">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <h2 className="text-[13.5px] font-bold text-ink">A strong brief</h2>
            </div>
            <ul className="mt-4 space-y-3">
              {[
                'Name the user and the problem.',
                'List the stack you want to practice.',
                'Set a due date the crew can commit to.',
              ].map((tip) => (
                <li
                  key={tip}
                  className="flex items-start gap-2 text-[12px] leading-relaxed text-muted"
                >
                  <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
                  {tip}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="What happens next"
              description="The backend has clear rules for every crew."
            />
            <ul className="mt-4 space-y-3">
              {[
                'You become the owner and first Team Lead.',
                'The project starts in Forming with one of five slots filled.',
                'Invite teammates by member ID and assign roles.',
                'Move it to Active from project settings when work begins.',
              ].map((item, index) => (
                <li key={item} className="flex gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[10px] font-extrabold text-primary-ink">
                    {index + 1}
                  </span>
                  <p className="text-[11.5px] leading-relaxed text-muted">{item}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="flex items-start gap-2.5 bg-surface-muted/60">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-muted">
              Due dates are stored as ISO-8601 instants. Your browser sends the exact moment you
              pick, timezone included.
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
