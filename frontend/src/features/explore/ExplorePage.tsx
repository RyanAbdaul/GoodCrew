import { CalendarClock, Check, ClipboardList, Compass } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApplications } from '@/api/queries/applications'
import { useExploreWorkspaces, useWorkspaces } from '@/api/queries/workspaces'
import type { WorkspaceSummaryResponse } from '@/api/types'
import { Reveal } from '@/components/motion/Reveal'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Pagination } from '@/components/ui/Pagination'
import { ProjectCardSkeleton } from '@/components/ui/Skeleton'
import { ApplyApplicationDialog } from '@/features/applications/ApplyApplicationDialog'
import { dueSummary, formatRelative } from '@/lib/dates'
import { initials } from '@/lib/format'
import { paginate } from '@/lib/pagination'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { cn } from '@/lib/cn'

const PAGE_SIZE = 9
const filters: Array<{ value: 'ALL' | 'PENDING' | 'ACTIVE'; label: string }> = [
  { value: 'ALL', label: 'All open' },
  { value: 'PENDING', label: 'Forming' },
  { value: 'ACTIVE', label: 'Active' },
]

export default function ExplorePage() {
  useDocumentTitle('Explore')
  const [params, setParams] = useSearchParams()
  const statusParam = params.get('status')
  const status = statusParam === 'PENDING' || statusParam === 'ACTIVE' ? statusParam : undefined
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)
  const query = useExploreWorkspaces({ status })
  const applicationsQuery = useApplications()
  const ownWorkspacesQuery = useWorkspaces({ page: 0, size: 100 })
  const [selected, setSelected] = useState<WorkspaceSummaryResponse | null>(null)

  const ownWorkspaceIds = useMemo(
    () => new Set((ownWorkspacesQuery.data?.content ?? []).map((workspace) => workspace.id)),
    [ownWorkspacesQuery.data],
  )
  const applicationsByWorkspace = useMemo(
    () =>
      new Map(
        (applicationsQuery.data ?? []).map((application) => [application.workspaceId, application]),
      ),
    [applicationsQuery.data],
  )

  const setFilter = (next: 'ALL' | 'PENDING' | 'ACTIVE') => {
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
    window.scrollTo({ top: 0 })
  }

  // The explore endpoint returns every match as a plain array, so filter and page here.
  const openWorkspaces = useMemo(
    () =>
      (query.data ?? []).filter(
        (workspace) => workspace.status === 'PENDING' || workspace.status === 'ACTIVE',
      ),
    [query.data],
  )
  const pageData = paginate(openWorkspaces, page, PAGE_SIZE)
  const workspaces = pageData.content

  return (
    <div>
      <PageHeader
        eyebrow="Find your next crew"
        title="Explore workspaces"
        description="Discover Forming and Active projects, then send your CV to the Team Leads."
        actions={
          <Link to="/app/applications">
            <Button variant="secondary">
              <ClipboardList className="size-4" aria-hidden="true" />
              My applications
            </Button>
          </Link>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {filters.map((filter) => (
          <Chip
            key={filter.value}
            active={(filter.value === 'ALL' && !status) || filter.value === status}
            onClick={() => setFilter(filter.value)}
          >
            {filter.label}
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
          title="Workspaces could not load"
          message={query.error instanceof Error ? query.error.message : 'Please try again.'}
          onRetry={() => void query.refetch()}
        />
      ) : workspaces.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {workspaces.map((workspace, index) => (
              <Reveal key={workspace.id} delay={Math.min(index, 5) * 0.04}>
                <WorkspaceCard
                  workspace={workspace}
                  isMember={ownWorkspaceIds.has(workspace.id)}
                  hasApplication={applicationsByWorkspace.has(workspace.id)}
                  onApply={() => setSelected(workspace)}
                />
              </Reveal>
            ))}
          </div>
          <Pagination
            page={pageData.page}
            totalPages={pageData.totalPages}
            onChange={setPage}
            className="mt-6"
          />
        </>
      ) : (
        <EmptyState
          icon={Compass}
          title={status ? 'No open workspaces in this filter' : 'No open workspaces yet'}
          description={
            status
              ? 'Try another status to find a crew looking for teammates.'
              : 'Check back soon for new Forming and Active projects.'
          }
          action={
            status ? (
              <Button variant="secondary" onClick={() => setFilter('ALL')}>
                Clear filter
              </Button>
            ) : undefined
          }
        />
      )}

      <ApplyApplicationDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
        workspaceId={selected?.id}
        workspaceTitle={selected?.title}
      />
    </div>
  )
}

function WorkspaceCard({
  workspace,
  isMember,
  hasApplication,
  onApply,
}: {
  workspace: WorkspaceSummaryResponse
  isMember: boolean
  hasApplication: boolean
  onApply: () => void
}) {
  const due = dueSummary(workspace.dueDate)

  return (
    <Card interactive className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-11 items-center justify-center rounded-tile bg-primary-soft text-[12px] font-extrabold text-primary-ink">
          {initials(workspace.title)}
        </span>
        <StatusBadge status={workspace.status} />
      </div>

      <h2 className="mt-4 line-clamp-1 text-[15px] font-bold text-ink">{workspace.title}</h2>
      <p className="mt-1.5 line-clamp-3 text-[12px] leading-relaxed text-muted">
        {workspace.description}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-semibold text-muted">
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
        <span>Updated {formatRelative(workspace.updatedAt)}</span>
      </div>

      <div className="mt-auto pt-5">
        {isMember ? (
          <Link to={`/app/projects/${workspace.id}`}>
            <Button variant="secondary" fullWidth>
              Open project
            </Button>
          </Link>
        ) : hasApplication ? (
          <Link to="/app/applications">
            <Button variant="secondary" fullWidth>
              <Check className="size-4" aria-hidden="true" />
              View application
            </Button>
          </Link>
        ) : (
          <Button fullWidth onClick={onApply}>
            Apply with your CV
          </Button>
        )}
      </div>
    </Card>
  )
}
