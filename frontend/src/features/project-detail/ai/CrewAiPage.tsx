import { ArrowLeft, MessageSquareText, PanelRight, Sparkles, SquarePen } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useWorkspace } from '@/api/queries/workspaces'
import { useAuth } from '@/auth/AuthProvider'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { initials } from '@/lib/format'
import type { WorkspaceResponse } from '@/api/types'
import { CrewAiComposer } from './CrewAiComposer'
import { CrewAiControls } from './CrewAiControls'
import { CrewAiMessageList } from './CrewAiMessageList'
import { useCrewAiConversation } from './useCrewAiConversation'

export default function CrewAiPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { user } = useAuth()
  const query = useWorkspace(workspaceId)
  const workspace = query.data

  useDocumentTitle(workspace ? `${workspace.title} · Crew AI` : 'Crew AI')

  if (query.isLoading) {
    return (
      <div className="flex h-[calc(100dvh-13rem)] min-h-[460px] sm:min-h-[540px] gap-4 lg:h-[calc(100dvh-9rem)]">
        <Skeleton className="hidden w-64 shrink-0 rounded-card xl:block" />
        <Skeleton className="min-w-0 flex-1 rounded-card" />
      </div>
    )
  }

  if (query.isError || !workspace || !workspaceId) {
    return (
      <div>
        <ErrorState
          title="Crew AI unavailable"
          message={
            query.error instanceof Error
              ? query.error.message
              : 'This project may have been removed, or you are not a member.'
          }
          onRetry={() => void query.refetch()}
        />
        <div className="mt-4 text-center">
          <Link to="/app/projects">
            <Button variant="secondary">Back to projects</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <CrewAiWorkspace
      key={workspace.id}
      workspace={workspace}
      currentUserId={user?.id ?? ''}
      currentUserName={user?.name ?? 'You'}
    />
  )
}

function CrewAiWorkspace({
  workspace,
  currentUserId,
  currentUserName,
}: {
  workspace: WorkspaceResponse
  currentUserId: string
  currentUserName: string
}) {
  const navigate = useNavigate()
  const conversation = useCrewAiConversation({ workspaceId: workspace.id, currentUserId })

  return (
    <div className="flex h-[calc(100dvh-13rem)] min-h-[460px] sm:min-h-[540px] gap-4 lg:h-[calc(100dvh-9rem)]">
      <aside className="hidden w-64 shrink-0 flex-col gap-3 xl:flex">
        <Link
          to={`/app/projects/${workspace.id}`}
          className="inline-flex items-center gap-1.5 px-1 text-[12px] font-semibold text-muted transition hover:text-primary"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to project
        </Link>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-lift text-[12px] font-extrabold text-white shadow-soft">
              {initials(workspace.title)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-ink">{workspace.title}</p>
              <StatusBadge status={workspace.status} className="mt-1" />
            </div>
          </div>

          <Button fullWidth className="mt-4" onClick={conversation.startNewChat}>
            <SquarePen className="size-4" aria-hidden="true" />
            New chat
          </Button>
        </Card>

        <div className="rounded-card border border-line bg-surface p-1.5 shadow-soft">
          <div className="flex items-center gap-2.5 rounded-lg bg-primary-soft px-3 py-2.5 text-primary-ink">
            <MessageSquareText className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[12px] font-bold">Current chat</span>
          </div>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft">
        <header className="flex items-center gap-2.5 border-b border-line px-3 py-3 sm:px-4">
          <Link
            to={`/app/projects/${workspace.id}`}
            aria-label="Back to project"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink xl:hidden"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>

          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[15px] font-extrabold tracking-[-0.01em] text-ink">
                Crew AI
              </h1>
              <Badge tone="primary" className="px-2 py-0.5 text-[9px] uppercase tracking-[0.08em]">
                Beta
              </Badge>
            </div>
            <p className="truncate text-[10.5px] text-muted">{workspace.title}</p>
          </div>

          <button
            type="button"
            onClick={conversation.startNewChat}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink xl:hidden"
            aria-label="Start new chat"
          >
            <SquarePen className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/app/projects/${workspace.id}?ai=1`)}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink"
            aria-label="Open side panel"
          >
            <PanelRight className="size-4" aria-hidden="true" />
          </button>
        </header>

        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
          <CrewAiMessageList
            key={`messages-${conversation.conversationId}`}
            turns={conversation.turns}
            workspaceTitle={workspace.title}
            currentUserName={currentUserName}
            pending={conversation.pending}
            error={conversation.error}
            canRetry={conversation.canRetry}
            onRetry={conversation.retry}
            onSuggestion={(prompt) => void conversation.send(prompt)}
          />

          <CrewAiComposer
            key={`composer-${conversation.conversationId}`}
            pending={conversation.pending}
            onSend={conversation.send}
          />

          <CrewAiControls className="border-t border-line pb-[max(0.5rem,env(safe-area-inset-bottom))]" />
        </div>
      </section>
    </div>
  )
}
