import { Crown, Hash, MessageSquareText, ShieldCheck, UserRound, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import type { ChatMessageResponse, WorkspaceResponse } from '@/api/types'
import { useChatMessages, useDeleteChatMessage, useUpdateChatMessage } from '@/api/queries/chat'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { getErrorMessage } from '@/lib/errors'
import { mergeChatMessages, normalizeChatMessage } from '@/lib/chat'
import { roleLabel } from '@/lib/format'
import { cn } from '@/lib/cn'
import { ChatComposer } from './ChatComposer'
import { ChatMessageList } from './ChatMessageList'
import { useChatSocket, type ChatConnectionStatus } from './useChatSocket'

const statusMeta: Record<ChatConnectionStatus, { label: string; dot: string; pill: string }> = {
  connecting: {
    label: 'Connecting',
    dot: 'bg-warning',
    pill: 'bg-warning-soft text-warning',
  },
  connected: {
    label: 'Live',
    dot: 'bg-success',
    pill: 'bg-success-soft text-success',
  },
  reconnecting: {
    label: 'Reconnecting',
    dot: 'bg-warning',
    pill: 'bg-warning-soft text-warning',
  },
  error: {
    label: 'Offline',
    dot: 'bg-danger',
    pill: 'bg-danger-soft text-danger',
  },
}

export default function ChatTab({
  workspace,
  currentUserId,
  isLead,
  onOpenTeam,
}: {
  workspace: WorkspaceResponse
  currentUserId: string
  isLead: boolean
  onOpenTeam: () => void
}) {
  const history = useChatMessages(workspace.id)
  const socket = useChatSocket(workspace.id)
  const updateMessage = useUpdateChatMessage(workspace.id)
  const deleteMessage = useDeleteChatMessage(workspace.id)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ChatMessageResponse | null>(null)

  const messages = mergeChatMessages(history.data)
  const meta = statusMeta[socket.status]
  const connected = socket.status === 'connected'
  const errorMessage =
    history.error instanceof Error
      ? history.error.message
      : 'The Code Crew API could not load this chat.'

  const startEditing = (message: ChatMessageResponse) => {
    setEditingId(message.messageId)
    setEditDraft(message.message)
  }

  const cancelEditing = () => {
    setEditingId(null)
    setEditDraft('')
  }

  const saveEdit = async () => {
    if (!editingId) return

    const { text, error } = normalizeChatMessage(editDraft)
    if (error) {
      toast.error(error)
      return
    }

    try {
      await updateMessage.mutateAsync({ messageId: editingId, input: { message: text } })
      toast.success('Message updated')
      cancelEditing()
    } catch (mutationError) {
      toast.error(getErrorMessage(mutationError))
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return

    try {
      await deleteMessage.mutateAsync(deleteTarget)
      if (editingId === deleteTarget.messageId) cancelEditing()
      toast.success('Message deleted')
      setDeleteTarget(null)
    } catch (mutationError) {
      toast.error(getErrorMessage(mutationError))
    }
  }

  const disabledHint =
    socket.status === 'error'
      ? 'Chat is offline. Retry the connection above to send messages.'
      : socket.status === 'reconnecting'
        ? 'Reconnecting to chat. Your draft is safe and will send once the connection returns.'
        : socket.status === 'connecting'
          ? 'Connecting to chat…'
          : undefined

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card
        padded={false}
        className="flex h-[min(72dvh,680px)] min-h-[460px] flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft text-primary">
              <Hash className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-bold text-ink">Crew chat</h2>
              <p className="truncate text-[10.5px] text-muted">
                Saved for everyone in this project
              </p>
            </div>
          </div>

          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold',
              meta.pill,
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 rounded-full',
                meta.dot,
                (socket.status === 'connecting' || socket.status === 'reconnecting') &&
                  'animate-pulse',
              )}
            />
            {meta.label}
          </span>
        </div>

        <ChatMessageList
          messages={messages}
          currentUserId={currentUserId}
          isLead={isLead}
          isLoading={history.isLoading}
          isError={history.isError}
          errorMessage={errorMessage}
          onRetry={() => void history.refetch()}
          hasEarlier={Boolean(history.hasNextPage)}
          isLoadingEarlier={history.isFetchingNextPage}
          onLoadEarlier={() => history.fetchNextPage()}
          editingId={editingId}
          editDraft={editDraft}
          saving={updateMessage.isPending}
          onDraftChange={setEditDraft}
          onStartEdit={startEditing}
          onCancelEdit={cancelEditing}
          onSaveEdit={() => void saveEdit()}
          onDelete={setDeleteTarget}
        />

        {socket.status === 'reconnecting' && (
          <div
            role="status"
            className="flex items-start gap-2 border-t border-line bg-warning-soft px-3.5 py-2 text-[11px] font-semibold text-warning"
          >
            <WifiOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <p>{socket.error ?? 'Reconnecting to the live chat…'}</p>
          </div>
        )}

        {socket.status === 'error' && (
          <div
            role="alert"
            className="flex items-start gap-2 border-t border-line bg-danger-soft px-3.5 py-2 text-[11px] font-semibold text-danger"
          >
            <WifiOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <p className="flex-1">{socket.error ?? 'The chat connection failed.'}</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={socket.retry}
              className="h-8 shrink-0 px-2 text-[11px]"
            >
              Retry
            </Button>
          </div>
        )}

        <ChatComposer
          disabled={!connected}
          disabledHint={disabledHint}
          onSend={socket.sendMessage}
        />
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader
            title="In this chat"
            description={`${workspace.members.length} of 5 crew members`}
            action={
              <button
                type="button"
                onClick={onOpenTeam}
                className="text-[12px] font-bold text-primary transition hover:text-primary-hover"
              >
                View team
              </button>
            }
          />

          <div className="mt-3 space-y-1">
            {workspace.members.map((member) => {
              const owner = member.userId === workspace.ownerId
              const you = member.userId === currentUserId

              return (
                <div
                  key={member.userId}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-1.5 py-1.5',
                    you && 'bg-primary-softer/60',
                  )}
                >
                  <Avatar name={member.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-[12px] font-bold text-ink">
                      <span className="truncate">{member.name}</span>
                      {owner && (
                        <Crown
                          className="size-3 shrink-0 text-warning"
                          aria-label="Project owner"
                        />
                      )}
                      {you && <span className="text-[10px] font-bold text-primary">You</span>}
                    </p>
                    <p className="truncate text-[10px] text-muted">{roleLabel(member.role)}</p>
                  </div>
                </div>
              )
            })}

            {Array.from({ length: Math.max(0, 5 - workspace.members.length) }).map((_, index) => (
              <div
                key={`empty-${index}`}
                className="flex items-center gap-2.5 rounded-lg border border-dashed border-line px-1.5 py-1.5"
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-surface-muted text-faint">
                  <UserRound className="size-4" aria-hidden="true" />
                </span>
                <p className="text-[10.5px] font-semibold text-faint">Open slot</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="bg-gradient-to-br from-primary-softer to-white">
          <CardHeader
            title="How chat works"
            description="Stored by the API and broadcast to this crew."
          />

          <div className="mt-3 flex items-start gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-soft">
              <MessageSquareText className="size-4" aria-hidden="true" />
            </span>
            <p className="text-[11px] leading-relaxed text-muted">
              Messages stay in the project history. If the live connection drops, the transcript and
              composer recover automatically.
            </p>
          </div>

          <ul className="mt-4 space-y-2.5 border-t border-line/80 pt-3 text-[11px] leading-relaxed text-muted">
            {[
              'Everyone in the crew sees the same transcript.',
              'You can edit your own messages at any time.',
              'Team Leads can delete any message.',
            ].map((rule) => (
              <li key={rule} className="flex items-start gap-2">
                <ShieldCheck
                  className="mt-0.5 size-3.5 shrink-0 text-primary/70"
                  aria-hidden="true"
                />
                {rule}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete this message?"
        description="The message disappears for everyone in the crew. This cannot be undone."
        confirmLabel="Delete message"
        loading={deleteMessage.isPending}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
