import { AlertTriangle, ArrowDown, ChevronUp, MessageSquareText, RotateCcw } from 'lucide-react'
import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import type { ChatMessageResponse } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { chatDayLabel, isSameChatDay, shouldGroupChatMessages } from '@/lib/chat'
import { cn } from '@/lib/cn'
import { ChatMessageItem } from './ChatMessageItem'

export interface ChatMessageListProps {
  messages: ChatMessageResponse[]
  currentUserId: string
  isLead: boolean
  isLoading: boolean
  isError: boolean
  errorMessage: string
  onRetry: () => void
  hasEarlier: boolean
  isLoadingEarlier: boolean
  onLoadEarlier: () => Promise<unknown>
  editingId: string | null
  editDraft: string
  saving: boolean
  onDraftChange: (value: string) => void
  onStartEdit: (message: ChatMessageResponse) => void
  onCancelEdit: () => void
  onSaveEdit: () => void
  onDelete: (message: ChatMessageResponse) => void
}

export function ChatMessageList({
  messages,
  currentUserId,
  isLead,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  hasEarlier,
  isLoadingEarlier,
  onLoadEarlier,
  editingId,
  editDraft,
  saving,
  onDraftChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
}: ChatMessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const pendingHeightRef = useRef<number | null>(null)
  const initialisedRef = useRef(false)
  const atBottomRef = useRef(true)
  const [atBottom, setAtBottom] = useState(true)

  const lastMessageId = messages[messages.length - 1]?.messageId

  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return

    if (pendingHeightRef.current !== null) {
      const previousHeight = pendingHeightRef.current
      pendingHeightRef.current = null
      element.scrollTop += element.scrollHeight - previousHeight
      return
    }

    if (!initialisedRef.current) {
      initialisedRef.current = true
      element.scrollTop = element.scrollHeight
      return
    }

    if (atBottomRef.current) {
      element.scrollTop = element.scrollHeight
    }
  }, [messages.length, lastMessageId])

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

  const loadEarlier = () => {
    const element = scrollRef.current
    pendingHeightRef.current = element?.scrollHeight ?? 0
    void onLoadEarlier()
  }

  if (isLoading) {
    return (
      <div className="flex-1 space-y-4 overflow-hidden px-4 py-5" aria-busy="true">
        {[64, 78, 52].map((width, index) => (
          <div
            key={index}
            className={cn('flex items-end gap-2', index === 1 && 'flex-row-reverse')}
          >
            <Skeleton className="size-8 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-2.5 w-24" />
              <div
                className="cc-shimmer h-10 rounded-2xl"
                style={{ width: `${width * 3}px` }}
                aria-hidden="true"
              />
            </div>
          </div>
        ))}
        <span className="sr-only">Loading messages…</span>
      </div>
    )
  }

  if (isError && messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-3 text-[14px] font-bold text-ink">Chat history unavailable</p>
        <p className="mt-1 max-w-sm text-[12px] leading-relaxed text-muted">{errorMessage}</p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Try again
        </Button>
      </div>
    )
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <MessageSquareText className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-3 text-[15px] font-bold text-ink">No messages yet</p>
        <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">
          Say hello to your crew. Messages are saved for everyone in this project.
        </p>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Crew chat messages"
        tabIndex={0}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset"
      >
        {hasEarlier && (
          <div className="mb-3 flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={loadEarlier}
              loading={isLoadingEarlier}
              disabled={isLoadingEarlier}
            >
              <ChevronUp className="size-3.5" aria-hidden="true" />
              Load earlier messages
            </Button>
          </div>
        )}

        <div className="space-y-1">
          {messages.map((message, index) => {
            const previous = index > 0 ? messages[index - 1]! : null
            const showDay = !previous || !isSameChatDay(previous.sentAt, message.sentAt)
            const grouped = !showDay && shouldGroupChatMessages(previous, message)
            const own = message.sender.id === currentUserId

            return (
              <Fragment key={message.messageId}>
                {showDay && (
                  <div className="flex items-center gap-3 py-3" aria-hidden="true">
                    <span className="h-px flex-1 bg-line" />
                    <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                      {chatDayLabel(message.sentAt)}
                    </span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                )}
                <div className={cn(!grouped && index > 0 && 'mt-3')}>
                  <ChatMessageItem
                    message={message}
                    own={own}
                    canDelete={own || isLead}
                    grouped={grouped}
                    editing={editingId === message.messageId}
                    draft={editDraft}
                    saving={saving}
                    onDraftChange={onDraftChange}
                    onStartEdit={() => onStartEdit(message)}
                    onCancelEdit={onCancelEdit}
                    onSaveEdit={onSaveEdit}
                    onDelete={() => onDelete(message)}
                  />
                </div>
              </Fragment>
            )
          })}
        </div>
      </div>

      {!atBottom && (
        <Button
          size="sm"
          variant="secondary"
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
