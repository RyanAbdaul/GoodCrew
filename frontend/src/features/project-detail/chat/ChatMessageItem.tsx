import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import type { ChatMessageResponse } from '@/api/types'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/DropdownMenu'
import { chatTimeLabel, isChatMessageEdited } from '@/lib/chat'
import { cn } from '@/lib/cn'

export interface ChatMessageItemProps {
  message: ChatMessageResponse
  own: boolean
  canDelete: boolean
  grouped: boolean
  editing: boolean
  draft: string
  saving: boolean
  onDraftChange: (value: string) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: () => void
  onDelete: () => void
}

export function ChatMessageItem({
  message,
  own,
  canDelete,
  grouped,
  editing,
  draft,
  saving,
  onDraftChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
}: ChatMessageItemProps) {
  const edited = isChatMessageEdited(message)

  return (
    <div className={cn('group flex items-end gap-2', own && 'flex-row-reverse')}>
      {grouped ? (
        <span className="size-8 shrink-0" aria-hidden="true" />
      ) : (
        <Avatar name={message.sender.name} size="sm" />
      )}

      <div
        className={cn(
          'flex min-w-0 max-w-[86%] flex-col sm:max-w-[76%]',
          own ? 'items-end' : 'items-start',
        )}
      >
        {!grouped && (
          <div
            className={cn(
              'mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[10.5px]',
              own ? 'justify-end' : 'justify-start',
            )}
          >
            <span className="font-bold text-ink-soft">{own ? 'You' : message.sender.name}</span>
            <span className="text-faint">{chatTimeLabel(message.sentAt)}</span>
          </div>
        )}

        <div className={cn('flex items-center gap-1', own && 'flex-row-reverse')}>
          {editing ? (
            <div className="w-[min(72vw,380px)] rounded-2xl border border-primary/25 bg-surface p-2.5 shadow-soft">
              <label className="sr-only" htmlFor={`edit-message-${message.messageId}`}>
                Edit message
              </label>
              <textarea
                id={`edit-message-${message.messageId}`}
                value={draft}
                onChange={(event) => onDraftChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    onCancelEdit()
                  } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault()
                    onSaveEdit()
                  }
                }}
                rows={Math.min(6, Math.max(2, Math.ceil(draft.length / 52)))}
                className="w-full resize-none rounded-lg border border-line bg-surface px-2.5 py-2 text-[13px] leading-relaxed text-ink outline-none transition focus:border-primary/60 focus:bg-primary-softer/40 focus:ring-4 focus:ring-primary/10"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-faint">
                  {draft.trim().length}/6000
                </span>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="ghost" onClick={onCancelEdit} disabled={saving}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={onSaveEdit} loading={saving} disabled={!draft.trim()}>
                    Save
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                'rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-soft',
                own
                  ? 'rounded-br-md bg-primary-soft text-ink'
                  : 'rounded-bl-md border border-line bg-surface-muted text-ink-soft',
              )}
            >
              <p className="whitespace-pre-wrap break-words">
                {message.message}
                {edited && (
                  <span className="ml-1.5 align-baseline text-[9.5px] font-semibold text-faint">
                    (edited)
                  </span>
                )}
              </p>
            </div>
          )}

          {!editing && (own || canDelete) && (
            <Menu>
              <MenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative size-8 shrink-0 text-faint opacity-100 transition after:absolute after:-inset-1.5 after:content-[''] sm:size-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                  aria-label={`Actions for ${own ? 'your' : `${message.sender.name}'s`} message`}
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </Button>
              </MenuTrigger>
              <MenuContent>
                {own && (
                  <MenuItem icon={Pencil} onSelect={onStartEdit}>
                    Edit message
                  </MenuItem>
                )}
                {canDelete && (
                  <MenuItem icon={Trash2} danger onSelect={onDelete}>
                    Delete message
                  </MenuItem>
                )}
              </MenuContent>
            </Menu>
          )}
        </div>
      </div>
    </div>
  )
}
