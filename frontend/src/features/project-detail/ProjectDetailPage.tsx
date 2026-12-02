import {
  CalendarClock,
  Copy,
  Info,
  MessageSquare,
  RefreshCw,
  Settings2,
  Users,
  MoreHorizontal,
  FolderKanban,
  GitBranch,
  Sparkles,
} from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useWorkspace } from '@/api/queries/workspaces'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DelayedHint } from '@/components/ui/DelayedHint'
import { ErrorState } from '@/components/ui/ErrorState'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/DropdownMenu'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { useAuth } from '@/auth/AuthProvider'
import { useCopy } from '@/lib/useCopy'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { dueSummary, formatDate, formatRelative } from '@/lib/dates'
import { initials } from '@/lib/format'
import { cn } from '@/lib/cn'
import { OverviewTab } from './OverviewTab'
import { RepositoryTab } from './RepositoryTab'
import { TeamTab } from './TeamTab'
import { SettingsTab } from './SettingsTab'

const ChatTab = lazy(() => import('./chat/ChatTab'))
const CrewAiPanel = lazy(() => import('./ai/CrewAiPanel'))

const tabItems: TabItem[] = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'repository', label: 'Repository', icon: GitBranch },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings2 },
]

const chatPanelFallback = (
  <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
    <Skeleton className="h-[min(72dvh,680px)] min-h-[460px] rounded-card" />
    <div className="space-y-4">
      <Skeleton className="h-64 rounded-card" />
      <Skeleton className="h-48 rounded-card" />
    </div>
  </div>
)

const crewAiPanelFallback = (
  <div aria-hidden="true">
    <div className="fixed inset-0 z-50 bg-ink/35" />
    <div className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-surface shadow-pop sm:max-w-[440px]">
      <div className="border-b border-line px-4 py-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="mt-2 h-3 w-48" />
      </div>
      <div className="flex-1 space-y-3 px-4 py-5">
        <Skeleton className="h-16 w-4/5 rounded-2xl" />
        <Skeleton className="ml-auto h-12 w-3/5 rounded-2xl" />
      </div>
      <div className="border-t border-line p-3">
        <Skeleton className="h-11 rounded-xl" />
      </div>
    </div>
  </div>
)

export default function ProjectDetailPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const copy = useCopy()
  const aiRequested = params.get('ai') === '1'
  const [aiOpen, setAiOpen] = useState(aiRequested)
  const [aiReady, setAiReady] = useState(aiRequested)

  const query = useWorkspace(workspaceId)
  const workspace = query.data

  useDocumentTitle(workspace?.title ?? 'Project')

  const rawTab = params.get('tab') ?? 'overview'
  const tab = tabItems.some((item) => item.id === rawTab) ? rawTab : 'overview'

  const setTab = (next: string) => {
    const updated = new URLSearchParams(params)
    if (next === 'overview') updated.delete('tab')
    else updated.set('tab', next)
    setParams(updated, { replace: true })
  }

  const openCrewAi = () => {
    setAiReady(true)
    setAiOpen(true)

    if (params.get('ai') !== '1') {
      const updated = new URLSearchParams(params)
      updated.set('ai', '1')
      setParams(updated, { replace: true })
    }
  }

  const setAiPanelOpen = (next: boolean) => {
    setAiOpen(next)

    if (!next && params.get('ai') === '1') {
      const updated = new URLSearchParams(params)
      updated.delete('ai')
      setParams(updated, { replace: true })
    }
  }

  if (query.isLoading) {
    return (
      <div>
        <div className="mb-6 flex items-start gap-4">
          <Skeleton className="size-14 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-3.5 w-80 max-w-full" />
          </div>
        </div>
        <Skeleton className="mb-4 h-10 w-full max-w-sm" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-72 rounded-card" />
        </div>
      </div>
    )
  }

  if (query.isError || !workspace || !workspaceId) {
    return (
      <div>
        <ErrorState
          title="Project not available"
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

  const me = workspace.members.find((member) => member.userId === user?.id)
  const isLead = me?.role === 'TEAM_LEAD'
  const isOwner = workspace.ownerId === user?.id
  const owner = workspace.members.find((member) => member.userId === workspace.ownerId)
  const due = dueSummary(workspace.dueDate)

  return (
    <div>
      <Link
        to="/app/projects"
        className="mb-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-muted transition hover:text-primary"
      >
        <FolderKanban className="size-3.5" aria-hidden="true" />
        All projects
      </Link>

      <header className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary-lift text-[15px] font-extrabold text-white shadow-soft">
            {initials(workspace.title)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[25px]">
                {workspace.title}
              </h1>
              <StatusBadge status={workspace.status} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold text-muted">
              <span>Led by {owner?.name ?? 'the workspace owner'}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="size-3.5" aria-hidden="true" />
                <span
                  className={cn(
                    due.tone === 'overdue' && 'text-danger',
                    due.tone === 'soon' && 'text-warning',
                  )}
                >
                  {due.label}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>Created {formatDate(workspace.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <DelayedHint label="Ask Crew AI about this project. Each project keeps its own conversation.">
            <Button
              variant="soft"
              size="sm"
              onClick={openCrewAi}
              aria-haspopup="dialog"
              aria-expanded={aiOpen}
            >
              <Sparkles className="size-4" aria-hidden="true" />
              Crew AI
            </Button>
          </DelayedHint>

          <Button variant="secondary" size="sm" onClick={() => setTab('team')}>
            <Users className="size-4" aria-hidden="true" />
            {isLead ? 'Manage team' : 'View team'}
          </Button>

          <Menu>
            <MenuTrigger asChild>
              <Button variant="secondary" size="icon" aria-label="Project actions">
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            </MenuTrigger>
            <MenuContent>
              <MenuItem icon={Copy} onSelect={() => void copy(workspace.id, 'Project ID copied')}>
                Copy project ID
              </MenuItem>
              <MenuItem icon={RefreshCw} onSelect={() => void query.refetch()}>
                Refresh project
              </MenuItem>
              {user && (
                <>
                  <MenuSeparator />
                  <MenuItem
                    icon={Copy}
                    onSelect={() => void copy(user.id, 'Your member ID is copied')}
                  >
                    Copy my member ID
                  </MenuItem>
                </>
              )}
            </MenuContent>
          </Menu>
        </div>
      </header>

      <div className="mb-5 flex items-center justify-between gap-4 overflow-x-auto">
        <Tabs
          id="project"
          items={tabItems}
          value={tab}
          onChange={setTab}
          ariaLabel="Project sections"
          className="min-w-0 flex-1"
        />
        <p className="hidden shrink-0 text-[11px] font-semibold text-muted sm:block">
          {workspace.members.length}/5 crew · active {formatRelative(workspace.lastActivityAt)}
        </p>
      </div>

      <div role="tabpanel" id={`panel-project-${tab}`} aria-labelledby={`tab-project-${tab}`}>
        {tab === 'overview' && (
          <OverviewTab
            workspace={workspace}
            currentUserId={user?.id ?? ''}
            onOpenTeam={() => setTab('team')}
            onOpenRepository={() => setTab('repository')}
          />
        )}
        {tab === 'repository' && (
          <RepositoryTab workspaceId={workspace.id} isLead={isLead} />
        )}
        {tab === 'chat' && (
          <Suspense fallback={chatPanelFallback}>
            <ChatTab
              key={workspace.id}
              workspace={workspace}
              currentUserId={user?.id ?? ''}
              isLead={isLead}
              onOpenTeam={() => setTab('team')}
            />
          </Suspense>
        )}
        {tab === 'team' && (
          <TeamTab
            workspace={workspace}
            currentUserId={user?.id ?? ''}
            isLead={isLead}
            isOwner={isOwner}
          />
        )}
        {tab === 'settings' && (
          <SettingsTab
            workspace={workspace}
            currentUserId={user?.id ?? ''}
            isLead={isLead}
            isOwner={isOwner}
          />
        )}
      </div>

      {aiReady && (
        <Suspense fallback={crewAiPanelFallback}>
          <CrewAiPanel
            key={workspace.id}
            open={aiOpen}
            onOpenChange={setAiPanelOpen}
            workspace={workspace}
            currentUserId={user?.id ?? ''}
            currentUserName={user?.name ?? 'You'}
          />
        </Suspense>
      )}
    </div>
  )
}
