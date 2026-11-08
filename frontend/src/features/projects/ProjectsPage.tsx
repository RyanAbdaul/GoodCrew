import { ArrowRight, CalendarClock, FolderKanban, Plus, Users } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import type { WorkspaceStatus } from '@/api/types'
import { useWorkspaces } from '@/api/queries/workspaces'
import { StatusBadge, workspaceStatusLabel } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Pagination } from '@/components/ui/Pagination'
import { ProjectCardSkeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Reveal } from '@/components/motion/Reveal'
import { useCrewProgress } from '@/features/gamification/useCrewProgress'
import { dueSummary, formatRelative } from '@/lib/dates'
import { initials } from '@/lib/format'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { cn } from '@/lib/cn'

const PAGE_SIZE = 9

const statusOrder: Array<{ value: WorkspaceStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Forming' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CLOSED', label: 'Closed' },
]

export default function ProjectsPage() {
  useDocumentTitle('Projects')
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status = statusOrder.some((item) => item.value === statusParam)
    ? (statusParam as WorkspaceStatus)
    : undefined
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)

  const query = useWorkspaces({ status, page, size: PAGE_SIZE })
  const { progress, details } = useCrewProgress()

  const setFilter = (next: WorkspaceStatus | 'ALL') => {
    const updated = new URLSearchParams(params)
    updated.delete('page')
    if (next === 'ALL') updated.delete('status')
    else updated.set('status', next)
    setParams(updated, { replace: true })
  }

  const setPage = (next: number) => {
    const updated = new URLSearchParams(params)
    if (next <= 0) updated.delete('page')
    else updated.set('page', String(next))
    setParams(updated, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const countFor = (value: WorkspaceStatus | 'ALL') => {
    if (value === 'ALL') return progress.metrics.projects
    if (value === 'PENDING') return progress.metrics.pending
    if (value === 'ACTIVE') return progress.metrics.active
    if (value === 'COMPLETED') return progress.metrics.completed
    return undefined
  }

  return (
    <div>
      <PageHeader
        eyebrow="Your crews"
        title="Projects"
        description="Every project you belong to, with the people, roles, and deadlines that matter."
        actions={
          <Link to="/app/projects/new">
            <Button>
              <Plus className="size-4" aria-hidden="true" />
              New project
            </Button>
          </Link>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {statusOrder.map((item) => (
          <Chip
            key={item.value}
            active={(item.value === 'ALL' && !status) || item.value === status}
            count={countFor(item.value)}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
          </Chip>
        ))}
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <ProjectCardSkeleton key={index} />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          title="Projects could not load"
          message={query.error instanceof Error ? query.error.message : 'Please try again.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.data && query.data.content.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {query.data.content.map((workspace, index) => {
              const detail = details.find((item) => item.id === workspace.id)
              return (
                <Reveal key={workspace.id} delay={Math.min(index, 5) * 0.04}>
                  <ProjectCard
                    workspace={workspace}
                    memberCount={detail?.members.length}
                    readiness={progress.readiness[workspace.id] ?? 0}
                  />
                </Reveal>
              )
            })}
          </div>

          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            onChange={setPage}
            className="mt-6"
          />

          <p className="mt-3 text-center text-[11px] font-semibold text-muted">
            {query.data.totalElements} project
            {query.data.totalElements === 1 ? '' : 's'} you belong to
          </p>
        </>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title={
            status ? `No ${workspaceStatusLabel(status).toLowerCase()} projects` : 'No projects yet'
          }
          description={
            status
              ? 'Try a different filter, or start something new with your crew.'
              : 'Create your first project, invite up to four teammates, and start building something real.'
          }
          action={
            status ? (
              <Button variant="secondary" onClick={() => setFilter('ALL')}>
                Clear filter
              </Button>
            ) : (
              <Link to="/app/projects/new">
                <Button>
                  <Plus className="size-4" aria-hidden="true" />
                  Create your first project
                </Button>
              </Link>
            )
          }
        />
      )}
    </div>
  )
}

function ProjectCard({
  workspace,
  memberCount,
  readiness,
}: {
  workspace: {
    id: string
    title: string
    description: string
    status: WorkspaceStatus
    dueDate: string | null
    updatedAt: string
  }
  memberCount?: number
  readiness: number
}) {
  const due = dueSummary(workspace.dueDate)

  return (
    <Link
      to={`/app/projects/${workspace.id}`}
      className="group flex h-full flex-col rounded-card border border-line bg-surface p-5 shadow-soft transition duration-200 hover:-translate-y-1 hover:border-line-strong hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-11 items-center justify-center rounded-tile bg-primary-soft text-[12px] font-extrabold text-primary-ink transition group-hover:bg-primary group-hover:text-white">
          {initials(workspace.title)}
        </span>
        <StatusBadge status={workspace.status} />
      </div>

      <h2 className="mt-4 line-clamp-1 text-[15px] font-bold text-ink">{workspace.title}</h2>
      <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-muted">
        {workspace.description}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-semibold text-muted">
        <span className="inline-flex items-center gap-1">
          <Users className="size-3.5" aria-hidden="true" />
          {memberCount === undefined ? '—' : `${memberCount}/5 crew`}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1',
            due.tone === 'overdue' && 'text-danger',
            due.tone === 'soon' && 'text-warning',
          )}
        >
          <CalendarClock className="size-3.5" aria-hidden="true" />
          {due.label}
        </span>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3.5">
        <span className="text-[10.5px] font-medium text-faint">
          Updated {formatRelative(workspace.updatedAt)}
        </span>
        <div className="flex items-center gap-1.5">
          <ProgressRing value={readiness} size={34} strokeWidth={3.5}>
            <span className="text-[8px] font-extrabold text-primary-ink">{readiness}</span>
            <span className="sr-only"> percent ready</span>
          </ProgressRing>
          <ArrowRight
            className="size-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-primary"
            aria-hidden="true"
          />
        </div>
      </div>
    </Link>
  )
}
