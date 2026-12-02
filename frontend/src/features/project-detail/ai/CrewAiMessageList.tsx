import { AlertTriangle, ArrowDown, RotateCcw, Sparkles } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import type { CrewAiTurn } from '@/lib/crewAi'
import { chatTimeLabel } from '@/lib/chat'
import { cn } from '@/lib/cn'

const suggestions = [
  'Plan our next milestone',
  'What should each role own?',
  'Draft a checklist for our next review',
]

export function CrewAiMessageList({
  turns,
  workspaceTitle,
  currentUserName,
  pending,
  error,
  canRetry,
  onRetry,
  onSuggestion,
}: {
  turns: CrewAiTurn[]
  workspaceTitle: string
  currentUserName: string
  pending: boolean
  error: string | null
  canRetry: boolean
  onRetry: () => void
  onSuggestion: (prompt: string) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const initialisedRef = useRef(false)
  const atBottomRef = useRef(true)
  const [atBottom, setAtBottom] = useState(true)

  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return

    if (!initialisedRef.current) {
      initialisedRef.current = true
      element.scrollTop = element.scrollHeight
      return
    }

    if (atBottomRef.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [turns.length, pending, error])

  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return

    const next = element.scrollHeight - element.scrollTop - element.clientHeight < 80
    atBottomRef.current = next
    setAtBottom(next)
  }

  const scrollToBottom = () => {
    const element = scrollRef.current
    if (!element) return

    element.scrollTop = element.scrollHeight
    atBottomRef.current = true
    setAtBottom(true)
  }

  const firstName = currentUserName.split(' ')[0] || 'there'

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Crew AI conversation"
        tabIndex={0}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset"
      >
        {turns.length === 0 && !pending && !error && (
          <div className="flex min-h-full flex-col items-center justify-center px-2 py-8 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <Sparkles className="size-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-[15px] font-bold text-ink">Hi {firstName}, I'm Crew AI</p>
            <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">
              Ask me anything about {workspaceTitle}.
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onSuggestion(suggestion)}
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary-ink"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          {turns.map((turn, index) => {
            const own = turn.role === 'user'

            return (
              <div
                key={`${turn.createdAt}-${index}`}
                className={cn('flex items-start gap-2.5', own && 'flex-row-reverse')}
              >
                {own ? (
                  <Avatar name={currentUserName} size="sm" />
                ) : (
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-soft"
                    aria-hidden="true"
                  >
                    <Sparkles className="size-4" />
                  </span>
                )}

                <div
                  className={cn(
                    'flex min-w-0 max-w-[86%] flex-col sm:max-w-[78%]',
                    own ? 'items-end' : 'items-start',
                  )}
                >
                  <div
                    className={cn(
                      'mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[10.5px]',
                      own ? 'justify-end' : 'justify-start',
                    )}
                  >
                    <span className="font-bold text-ink-soft">{own ? 'You' : 'Crew AI'}</span>
                    <span className="text-faint">{chatTimeLabel(turn.createdAt)}</span>
                  </div>

                  <div
                    className={cn(
                      'rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-soft',
                      own
                        ? 'rounded-br-md bg-primary text-white'
                        : 'rounded-bl-md border border-line bg-primary-soft/60 text-ink-soft',
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{turn.content}</p>
                  </div>
                </div>
              </div>
            )
          })}

          {pending && (
            <div className="flex items-start gap-2.5" role="status">
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-soft"
                aria-hidden="true"
              >
                <Sparkles className="size-4" />
              </span>
              <div className="rounded-2xl rounded-bl-md border border-line bg-primary-soft/60 px-3.5 py-3">
                <span className="sr-only">Crew AI is thinking…</span>
                <span aria-hidden="true" className="flex items-center gap-1.5">
                  {[0, 150, 300].map((delay) => (
                    <span
                      key={delay}
                      className="size-1.5 animate-bounce rounded-full bg-primary/60"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2.5 text-[11.5px] font-semibold text-danger"
            >
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <p className="flex-1">{error}</p>
              {canRetry && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onRetry}
                  className="h-8 shrink-0 px-2 text-[11px] text-danger"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Retry
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {!atBottom && turns.length > 0 && (
        <Button
          variant="secondary"
          size="sm"
          onClick={scrollToBottom}
          className="absolute bottom-3 right-4 shadow-pop"
        >
          <ArrowDown className="size-3.5" aria-hidden="true" />
          Jump to latest
        </Button>
      )}
    </div>
  )
}
