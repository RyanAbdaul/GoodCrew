import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { CrewAiModelOption } from '@/lib/crewAi'

const providerValues = ['openai', 'azure', 'anthropic', 'google', 'ollama', 'compatible'] as const

const providerLabels: Record<(typeof providerValues)[number], string> = {
  openai: 'OpenAI',
  azure: 'Azure OpenAI',
  anthropic: 'Anthropic',
  google: 'Google Gemini',
  ollama: 'Ollama',
  compatible: 'OpenAI-compatible',
}

const schema = z
  .object({
    label: z.string().trim().min(1, 'Name this model.'),
    provider: z.enum(providerValues),
    modelId: z.string().trim().min(1, 'Model ID is required.'),
    apiKey: z.string(),
    baseUrl: z.string().trim(),
    organizationId: z.string().trim(),
    apiVersion: z.string().trim(),
  })
  .superRefine((values, context) => {
    if (values.provider !== 'ollama' && !values.apiKey.trim()) {
      context.addIssue({
        code: 'custom',
        path: ['apiKey'],
        message: 'API key is required.',
      })
    }
    if (values.provider === 'compatible' && !values.baseUrl) {
      context.addIssue({
        code: 'custom',
        path: ['baseUrl'],
        message: 'Base URL is required.',
      })
    }
    if (values.baseUrl && !/^https?:\/\//i.test(values.baseUrl)) {
      context.addIssue({
        code: 'custom',
        path: ['baseUrl'],
        message: 'Use an http:// or https:// URL.',
      })
    }
  })

type FormValues = z.infer<typeof schema>

const defaultValues: FormValues = {
  label: '',
  provider: 'openai',
  modelId: '',
  apiKey: '',
  baseUrl: '',
  organizationId: '',
  apiVersion: '',
}

export function CustomModelDialog({
  open,
  onOpenChange,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (model: CrewAiModelOption) => void
}) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  })

  const provider = watch('provider')

  useEffect(() => {
    if (open) reset(defaultValues)
  }, [open, reset])

  const onSubmit = handleSubmit((values) => {
    const unique =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    onSave({
      id: `custom-${unique}`,
      label: values.label.trim(),
      note: providerLabels[values.provider],
    })
    onOpenChange(false)
  })

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Custom model"
      description="Demo only. Nothing connects to a provider yet."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="custom-model-form">
            Add model
          </Button>
        </>
      }
    >
      <form id="custom-model-form" noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="custom-model-name" error={errors.label?.message} required>
            <Input
              id="custom-model-name"
              placeholder="My Crew model"
              autoComplete="off"
              aria-invalid={Boolean(errors.label)}
              aria-describedby={errors.label ? 'custom-model-name-error' : undefined}
              {...register('label')}
            />
          </Field>

          <Field
            label="Provider"
            htmlFor="custom-model-provider"
            error={errors.provider?.message}
            required
          >
            <Select
              id="custom-model-provider"
              aria-invalid={Boolean(errors.provider)}
              aria-describedby={errors.provider ? 'custom-model-provider-error' : undefined}
              {...register('provider')}
            >
              {providerValues.map((value) => (
                <option key={value} value={value}>
                  {providerLabels[value]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label={provider === 'azure' ? 'Deployment name' : 'Model ID'}
            htmlFor="custom-model-id"
            error={errors.modelId?.message}
            required
            className="sm:col-span-2"
          >
            <Input
              id="custom-model-id"
              placeholder={
                provider === 'azure'
                  ? 'my-deployment'
                  : provider === 'ollama'
                    ? 'llama3.2'
                    : 'gpt-4o-mini'
              }
              autoComplete="off"
              aria-invalid={Boolean(errors.modelId)}
              aria-describedby={errors.modelId ? 'custom-model-id-error' : undefined}
              {...register('modelId')}
            />
          </Field>

          {provider !== 'ollama' && (
            <Field
              label="API key"
              htmlFor="custom-model-api-key"
              error={errors.apiKey?.message}
              required
              className="sm:col-span-2"
            >
              <Input
                id="custom-model-api-key"
                type="password"
                placeholder="sk-…"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(errors.apiKey)}
                aria-describedby={errors.apiKey ? 'custom-model-api-key-error' : undefined}
                {...register('apiKey')}
              />
            </Field>
          )}

          <Field
            label="Base URL"
            htmlFor="custom-model-base-url"
            error={errors.baseUrl?.message}
            className="sm:col-span-2"
            required={provider === 'compatible'}
          >
            <Input
              id="custom-model-base-url"
              placeholder={
                provider === 'ollama'
                  ? 'http://localhost:11434'
                  : provider === 'compatible'
                    ? 'https://api.example.com/v1'
                    : 'https://api.openai.com/v1'
              }
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(errors.baseUrl)}
              aria-describedby={errors.baseUrl ? 'custom-model-base-url-error' : undefined}
              {...register('baseUrl')}
            />
          </Field>

          {(provider === 'openai' || provider === 'azure') && (
            <Field
              label="Organization ID"
              htmlFor="custom-model-org"
              error={errors.organizationId?.message}
              optional
            >
              <Input
                id="custom-model-org"
                placeholder="org-…"
                autoComplete="off"
                aria-invalid={Boolean(errors.organizationId)}
                aria-describedby={errors.organizationId ? 'custom-model-org-error' : undefined}
                {...register('organizationId')}
              />
            </Field>
          )}

          {provider === 'azure' && (
            <Field
              label="API version"
              htmlFor="custom-model-version"
              error={errors.apiVersion?.message}
              optional
            >
              <Input
                id="custom-model-version"
                placeholder="2024-10-21"
                autoComplete="off"
                aria-invalid={Boolean(errors.apiVersion)}
                aria-describedby={errors.apiVersion ? 'custom-model-version-error' : undefined}
                {...register('apiVersion')}
              />
            </Field>
          )}
        </div>
      </form>
    </Dialog>
  )
}
