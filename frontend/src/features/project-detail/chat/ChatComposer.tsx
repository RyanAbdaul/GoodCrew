import { SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { CHAT_MESSAGE_LIMIT } from '@/lib/chat'
import type { SendMessageResult } from './useChatSocket'
import { cn } from '@/lib/cn'

export function ChatComposer({
  disabled,
  disabledHint,
  onSend,
}: {
  disabled: boolean
  disabledHint?: string
  onSend: (value: string) => SendMessageResult
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const element = textareaRef.current
    if (!element) return

    element.style.height = '0px'
    element.style.height = `${Math.min(element.scrollHeight, 144)}px`
  }, [value])

  const submit = () => {
    if (disabled) return

    const result = onSend(value)
    if (!result.ok) {
      setError(result.error ?? 'Could not send that message.')
      return
    }

    setValue('')
    setError(null)
    textareaRef.current?.focus()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  const nearLimit = value.length > CHAT_MESSAGE_LIMIT - 600

  return (
    <div className="border-t border-line bg-surface p-3">
      {disabled && disabledHint && (
        <p className="mb-2 rounded-lg bg-warning-soft px-3 py-2 text-[11px] font-semibold text-warning">
          {disabledHint}
        </p>
      )}

      <div
        className={cn(
          'flex items-end gap-2 rounded-xl border bg-surface-muted/50 p-1.5 transition',
          disabled
            ? 'border-line opacity-70'
            : 'border-line focus-within:border-primary/50 focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/10',
        )}
      >
        <label className="sr-only" htmlFor="chat-message">
          Message
        </label>
        <textarea
          ref={textareaRef}
          id="chat-message"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            if (error) setError(null)
          }}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={CHAT_MESSAGE_LIMIT}
          disabled={disabled}
          placeholder={disabled ? 'Reconnecting to chat…' : 'Type a message…'}
          aria-invalid={Boolean(error)}
          aria-describedby="chat-composer-hint"
          className="max-h-36 min-h-9 flex-1 resize-none bg-transparent px-2.5 py-2 text-[13px] leading-relaxed text-ink outline-none placeholder:text-faint disabled:cursor-not-allowed"
        />
        <Button
          size="icon"
          onClick={submit}
          disabled={disabled || !value.trim()}
          aria-label="Send message"
        >
          <SendHorizontal className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="mt-1.5 flex items-start justify-between gap-3">
        <p id="chat-composer-hint" className="text-[10px] font-medium text-faint">
          Enter to send · Shift+Enter for a new line
        </p>
        <span
          className={cn(
            'shrink-0 text-[10px] font-semibold tabular-nums',
            nearLimit ? 'text-warning' : 'text-faint',
          )}
        >
          {value.length}/{CHAT_MESSAGE_LIMIT}
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-1.5 text-[11px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
