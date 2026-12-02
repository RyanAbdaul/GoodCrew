import { ClipboardList, Compass, Copy, Eye, FileText, Trash2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  useApplications,
  useViewApplicationCv,
  useWithdrawApplication,
} from '@/api/queries/applications'
import type { ApplicationResponse } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { formatDateTime, formatRelative } from '@/lib/dates'
import { getErrorMessage } from '@/lib/errors'
import { useCopy } from '@/lib/useCopy'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { ReplaceCvDialog } from './ReplaceCvDialog'

function statusLabel(status: string) {
  return status
    .toLowerCase()
    .split('_')
    .map((part) => (part ? `${part[0]!.toUpperCase()}${part.slice(1)}` : part))
    .join(' ')
}

function statusTone(status: string): 'neutral' | 'success' | 'warning' | 'danger' {
  switch (status.toUpperCase()) {
    case 'PENDING':
      return 'warning'
    case 'ACCEPTED':
    case 'APPROVED':
      return 'success'
    case 'REJECTED':
      return 'danger'
    default:
      return 'neutral'
  }
}

export default function ApplicationsPage() {
  useDocumentTitle('Applications')
  const query = useApplications()
  const withdraw = useWithdrawApplication()
  const viewCv = useViewApplicationCv()
  const copy = useCopy()
  const [replaceTarget, setReplaceTarget] = useState<ApplicationResponse | null>(null)
  const [withdrawTarget, setWithdrawTarget] = useState<ApplicationResponse | null>(null)
  const [status, setStatus] = useState('ALL')

  const applications = useMemo(
    () => [...(query.data ?? [])].sort((a, b) => b.lastAppliedAt.localeCompare(a.lastAppliedAt)),
    [query.data],
  )
  const statuses = useMemo(
    () => Array.from(new Set(applications.map((application) => application.status))).sort(),
    [applications],
  )
  const visibleApplications =
    status === 'ALL'
      ? applications
      : applications.filter((application) => application.status === status)

  const viewApplicationCv = async (application: ApplicationResponse) => {
    const preview = window.open('', '_blank')
    if (preview) preview.opener = null
    const toastId = toast.loading('Preparing your CV…')

    try {
      const { blob, contentType, fileName } = await viewCv.mutateAsync(application.id)
      const typedBlob =
        contentType && blob.type !== contentType ? blob.slice(0, blob.size, contentType) : blob
      const url = URL.createObjectURL(typedBlob)

      if (preview) {
        preview.location.href = url
      } else {
        const extension = contentType?.includes('pdf')
          ? '.pdf'
          : contentType?.includes('wordprocessingml')
            ? '.docx'
            : contentType?.includes('msword')
              ? '.doc'
              : ''
        const link = document.createElement('a')
        link.href = url
        link.download = fileName ?? `GoodCrew-CV${extension}`
        document.body.appendChild(link)
        link.click()
        link.remove()
      }

      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      toast.success('CV ready', {
        id: toastId,
        description: preview
          ? undefined
          : 'Your browser blocked the preview, so the CV was downloaded instead.',
      })
    } catch (error) {
      preview?.close()
      toast.error(getErrorMessage(error), { id: toastId })
    }
  }

  const confirmWithdraw = async () => {
    if (!withdrawTarget) return

    try {
      await withdraw.mutateAsync(withdrawTarget.id)
      toast.success('Application withdrawn')
      setWithdrawTarget(null)
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Your opportunities"
        title="Applications"
        description="Follow your applications, view or replace your CV, and withdraw when your plans change."
        actions={
          <Link to="/app/explore">
            <Button>
              <Compass className="size-4" aria-hidden="true" />
              Explore workspaces
            </Button>
          </Link>
        }
      />

      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ErrorState
          title="Applications could not load"
          message={query.error instanceof Error ? query.error.message : 'Please try again.'}
          onRetry={() => void query.refetch()}
        />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No applications yet"
          description="Explore open workspaces and apply with your CV. You can view, replace, or withdraw it later."
          action={
            <Link to="/app/explore">
              <Button>
                <Compass className="size-4" aria-hidden="true" />
                Find a workspace
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Chip
              active={status === 'ALL'}
              count={applications.length}
              onClick={() => setStatus('ALL')}
            >
              All
            </Chip>
            {statuses.map((value) => (
              <Chip
                key={value}
                active={status === value}
                count={applications.filter((application) => application.status === value).length}
                onClick={() => setStatus(value)}
              >
                {statusLabel(value)}
              </Chip>
            ))}
          </div>

          {visibleApplications.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={`No ${statusLabel(status).toLowerCase()} applications`}
              description="Choose another status to see your other applications."
              action={
                <Button variant="secondary" onClick={() => setStatus('ALL')}>
                  Clear filter
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {visibleApplications.map((application) => (
                <Card key={application.id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-tile bg-primary-soft text-primary">
                        <FileText className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[14px] font-bold text-ink">Workspace application</h2>
                          <Badge tone={statusTone(application.status)}>
                            {statusLabel(application.status)}
                          </Badge>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <code className="truncate text-[10.5px] text-muted">
                            {application.workspaceId}
                          </code>
                          <button
                            type="button"
                            aria-label={`Copy workspace ID ${application.workspaceId}`}
                            onClick={() =>
                              void copy(application.workspaceId, 'Workspace ID copied')
                            }
                            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-primary-softer hover:text-primary"
                          >
                            <Copy className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="mt-2 text-[11px] font-medium text-muted">
                          Applied {formatDateTime(application.lastAppliedAt)}
                          <span aria-hidden="true"> · </span>
                          Updated {formatRelative(application.updatedAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2 max-lg:pl-14">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={viewCv.isPending && viewCv.variables === application.id}
                        disabled={viewCv.isPending && viewCv.variables !== application.id}
                        onClick={() => void viewApplicationCv(application)}
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        View CV
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setReplaceTarget(application)}
                      >
                        <Upload className="size-3.5" aria-hidden="true" />
                        Replace CV
                      </Button>
                      <Button
                        variant="dangerSoft"
                        size="sm"
                        onClick={() => setWithdrawTarget(application)}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Withdraw
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <ReplaceCvDialog
        application={replaceTarget}
        onOpenChange={(open) => !open && setReplaceTarget(null)}
      />
      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        onOpenChange={(open) => {
          if (!open) setWithdrawTarget(null)
        }}
        title="Withdraw application?"
        description="This deletes your application. If you change your mind, you will need to apply again with your CV."
        confirmLabel="Withdraw application"
        loading={withdraw.isPending}
        onConfirm={() => void confirmWithdraw()}
      />
    </div>
  )
}
