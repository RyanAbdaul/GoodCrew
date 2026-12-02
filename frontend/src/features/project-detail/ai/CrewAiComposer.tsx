import { SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { CREW_AI_PROMPT_LIMIT, normalizeCrewAiPrompt } from '@/lib/crewAi'
import { cn } from '@/lib/cn'

export function CrewAiComposer({
  pending,
  onSend,
}: {
  pending: boolean
  onSend: (value: string) => Promise<boolean>
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return

    element.style.height = '0px'
    element.style.height = `${Math.min(element.scrollHeight, 144)}px`
  }, [value])

  const submit = async () => {
    if (pending || submittingRef.current) return

    const { text, error: validationError } = normalizeCrewAiPrompt(value)
    if (validationError) {
      setError(validationError)
      return
    }

    setError(null)
    submittingRef.current = true

    try {
      const sent = await onSend(text)
      if (sent) {
        setValue('')
        textareaRef.current?.focus()
      }
    } finally {
      submittingRef.current = false
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit()
    }
  }

  const nearLimit = value.length > CREW_AI_PROMPT_LIMIT - 200

  return (
    <div className="border-t border-line bg-surface p-3">
      <div
        className={cn(
          'flex items-end gap-2 rounded-xl border bg-surface-muted/50 p-1.5 transition',
          pending
            ? 'border-line opacity-70'
            : 'border-line focus-within:border-primary/50 focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/10',
        )}
      >
        <label className="sr-only" htmlFor="crew-ai-prompt">
          Ask Crew AI
        </label>
        <textarea
          ref={textareaRef}
          id="crew-ai-prompt"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            if (error) setError(null)
          }}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={CREW_AI_PROMPT_LIMIT}
          disabled={pending}
          placeholder={pending ? 'Crew AI is thinking…' : 'Ask about this project…'}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'crew-ai-prompt-error' : undefined}
          className="max-h-36 min-h-9 flex-1 resize-none bg-transparent px-2.5 py-2 text-[13px] leading-relaxed text-ink outline-none placeholder:text-faint disabled:cursor-not-allowed"
        />
        <Button
          size="icon"
          onClick={() => void submit()}
          loading={pending}
          disabled={!value.trim()}
          aria-label="Send to Crew AI"
        >
          <SendHorizontal className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="mt-1.5 flex justify-end">
        <span
          className={cn(
            'shrink-0 text-[10px] font-semibold tabular-nums',
            nearLimit ? 'text-warning' : 'text-faint',
          )}
        >
          {value.length}/{CREW_AI_PROMPT_LIMIT}
        </span>
      </div>

      {error && (
        <p
          id="crew-ai-prompt-error"
          role="alert"
          className="mt-1.5 text-[11px] font-semibold text-danger"
        >
          {error}
        </p>
      )}
    </div>
  )
}
