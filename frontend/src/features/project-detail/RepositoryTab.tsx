import {
  ArrowLeft,
  ExternalLink,
  FileCode2,
  FileText,
  Folder,
  GitBranch,
  Link2,
  Pin,
  PinOff,
  Sparkles,
  Unlink,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  useAiContext,
  useLinkRepository,
  useRepository,
  useRepositoryFile,
  useRepositoryTree,
  useUnlinkRepository,
  useUpdateAiContext,
} from '@/api/queries/repositories'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatFileSize } from '@/lib/cv'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'

export function RepositoryTab({ workspaceId, isLead }: { workspaceId: string; isLead: boolean }) {
  const repository = useRepository(workspaceId)
  const [directory, setDirectory] = useState('')
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [confirmUnlink, setConfirmUnlink] = useState(false)

  const linked = Boolean(repository.data)
  const tree = useRepositoryTree(workspaceId, directory, linked)
  const file = useRepositoryFile(workspaceId, selectedPath, linked)
  const context = useAiContext(workspaceId, linked)
  const updateContext = useUpdateAiContext(workspaceId)
  const unlink = useUnlinkRepository(workspaceId)

  const pinnedPaths = new Set(context.data?.files.map((pinned) => pinned.path) ?? [])
  const atContextLimit = (context.data?.files.length ?? 0) >= 20

  const togglePinned = async (path: string) => {
    const next = pinnedPaths.has(path)
      ? [...pinnedPaths].filter((pinned) => pinned !== path)
      : [...pinnedPaths, path]

    try {
      await updateContext.mutateAsync(next)
      toast.success(
        pinnedPaths.has(path) ? 'Removed from Crew AI context' : 'Added to Crew AI context',
      )
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  if (repository.isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-96 rounded-card" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    )
  }

  if (repository.isError) {
    return (
      <ErrorState
        title="Repository unavailable"
        message={getErrorMessage(repository.error)}
        onRetry={() => void repository.refetch()}
      />
    )
  }

  if (!repository.data) {
    return (
      <>
        <EmptyState
          icon={GitBranch}
          title="No repository linked yet"
          description={
            isLead
              ? 'Connect the GitHub repository this crew works in. Crew AI then reads the whole repository, pinned files first. For a private repository, install the GoodCrew GitHub App on it before linking.'
              : 'A team lead can connect the GitHub repository this crew works in. Once it is linked, Crew AI reads the whole repository.'
          }
          action={
            isLead ? (
              <Button onClick={() => setLinking(true)}>
                <Link2 className="size-4" aria-hidden="true" />
                Connect repository
              </Button>
            ) : undefined
          }
        />

        <LinkRepositoryDialog workspaceId={workspaceId} open={linking} onOpenChange={setLinking} />
      </>
    )
  }

  const repo = repository.data
  const { data: treeData, isError: treeFailed, error: treeError } = tree
  const currentFile = selectedPath ? file.data : undefined
  const segments = directory ? directory.split('/') : []

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title={repo.fullName}
          description={`${repo.provider === 'GITHUB' ? 'GitHub' : repo.provider} · default branch ${repo.defaultBranch}`}
          action={
            <div className="flex items-center gap-2">
              <a href={repo.htmlUrl} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="sm">
                  <ExternalLink className="size-4" aria-hidden="true" />
                  Open on GitHub
                </Button>
              </a>
              {isLead && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setLinking(true)}>
                    Change
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmUnlink(true)}>
                    <Unlink className="size-4" aria-hidden="true" />
                    Unlink
                  </Button>
                </>
              )}
            </div>
          }
        />
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0">
          <CardHeader
            title="Files"
            description="Browse the repository. Only text files can be opened."
          />

          <nav aria-label="Repository path" className="mt-3 flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setDirectory('')
                setSelectedPath(null)
              }}
              className="rounded px-1.5 py-0.5 text-[12px] font-semibold text-primary transition hover:bg-primary-softer"
            >
              {repo.name}
            </button>
            {segments.map((segment, index) => {
              const path = segments.slice(0, index + 1).join('/')
              return (
                <span key={path} className="flex items-center gap-1">
                  <span className="text-faint" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDirectory(path)
                      setSelectedPath(null)
                    }}
                    className="rounded px-1.5 py-0.5 text-[12px] font-semibold text-primary transition hover:bg-primary-softer"
                  >
                    {segment}
                  </button>
                </span>
              )
            })}
          </nav>

          <div className="mt-3 divide-y divide-line/70">
            {directory && (
              <button
                type="button"
                onClick={() => {
                  setDirectory(directory.split('/').slice(0, -1).join('/'))
                  setSelectedPath(null)
                }}
                className="flex w-full items-center gap-2 px-1 py-2 text-left text-[13px] font-semibold text-muted transition hover:text-ink"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Up one level
              </button>
            )}

            {tree.isLoading && <Skeleton className="my-3 h-40 rounded-lg" />}

            {treeFailed && (
              <p role="alert" className="px-1 py-4 text-[12.5px] text-danger">
                {getErrorMessage(treeError)}
              </p>
            )}

            {treeData?.entries.map((entry) => {
              const active = entry.type === 'FILE' && selectedPath === entry.path
              const pinned = pinnedPaths.has(entry.path)

              return (
                <div key={entry.path} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (entry.type === 'DIRECTORY') {
                        setDirectory(entry.path)
                        setSelectedPath(null)
                      } else {
                        setSelectedPath(entry.path)
                      }
                    }}
                    className={cn(
                      'flex min-w-0 flex-1 items-center gap-2 px-1 py-2 text-left text-[13px] transition',
                      active ? 'font-bold text-primary' : 'font-semibold text-ink-soft',
                      'hover:text-primary',
                    )}
                  >
                    {entry.type === 'DIRECTORY' ? (
                      <Folder className="size-4 shrink-0 text-primary/70" aria-hidden="true" />
                    ) : pinned ? (
                      <Pin className="size-4 shrink-0 text-badge" aria-hidden="true" />
                    ) : (
                      <FileText className="size-4 shrink-0 text-muted" aria-hidden="true" />
                    )}
                    <span className="truncate">{entry.name}</span>
                    {entry.type === 'FILE' && (
                      <span className="ml-auto shrink-0 text-[11px] font-medium text-faint">
                        {formatFileSize(entry.size)}
                      </span>
                    )}
                  </button>

                  {isLead && entry.type === 'FILE' && (
                    <button
                      type="button"
                      onClick={() => void togglePinned(entry.path)}
                      disabled={updateContext.isPending || (!pinned && atContextLimit)}
                      aria-label={
                        pinned
                          ? `Remove ${entry.path} from Crew AI context`
                          : `Add ${entry.path} to Crew AI context`
                      }
                      title={
                        pinned
                          ? 'In Crew AI context'
                          : atContextLimit
                            ? 'Context limit reached (20 files)'
                            : 'Add to Crew AI context'
                      }
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-lg transition',
                        pinned
                          ? 'text-badge hover:bg-badge/10'
                          : 'text-faint hover:bg-primary-softer hover:text-primary',
                        'disabled:cursor-not-allowed disabled:opacity-40',
                      )}
                    >
                      {pinned ? (
                        <PinOff className="size-4" aria-hidden="true" />
                      ) : (
                        <Pin className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              )
            })}

            {treeData && treeData.entries.length === 0 && (
              <p className="px-1 py-4 text-[12.5px] text-muted">This folder is empty.</p>
            )}
          </div>

          {treeData?.truncated && (
            <p className="mt-3 text-[11.5px] text-muted">
              Large repository: only the first entries are shown.
            </p>
          )}

          {selectedPath && (
            <div className="mt-4 rounded-lg border border-line bg-surface-muted/60">
              <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                <p className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-ink">
                  <FileCode2 className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{selectedPath}</span>
                </p>
                {isLead && file.data && (
                  <Button
                    variant={pinnedPaths.has(selectedPath) ? 'soft' : 'secondary'}
                    size="sm"
                    onClick={() => void togglePinned(selectedPath)}
                    loading={updateContext.isPending}
                    disabled={!pinnedPaths.has(selectedPath) && atContextLimit}
                  >
                    {pinnedPaths.has(selectedPath) ? (
                      <>
                        <PinOff className="size-3.5" aria-hidden="true" />
                        Unpin
                      </>
                    ) : (
                      <>
                        <Pin className="size-3.5" aria-hidden="true" />
                        Pin for AI
                      </>
                    )}
                  </Button>
                )}
              </div>

              {file.isLoading && <Skeleton className="m-3 h-32 rounded-lg" />}

              {file.isError && (
                <p role="alert" className="px-3 py-3 text-[12.5px] text-danger">
                  {getErrorMessage(file.error)}
                </p>
              )}

              {currentFile && (
                <pre className="max-h-[420px] overflow-auto px-3 py-3 text-[12px] leading-relaxed text-ink-soft">
                  <code>{currentFile.content}</code>
                </pre>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Crew AI context"
              description="The AI reads these files in every chat in this project."
            />

            <div className="mt-3 rounded-lg bg-primary-softer/70 p-3">
              <p className="flex items-center gap-1.5 text-[12px] font-bold text-primary-ink">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {context.data?.files.length ?? 0} pinned file
                {(context.data?.files.length ?? 0) === 1 ? '' : 's'}
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                about {context.data?.estimatedTokens ?? 0} tokens · limit 20 files
              </p>
            </div>

            {context.isLoading && <Skeleton className="mt-3 h-20 rounded-lg" />}

            {context.isError && (
              <p role="alert" className="mt-3 text-[12px] text-danger">
                {getErrorMessage(context.error)}
              </p>
            )}

            {context.data && context.data.files.length === 0 && (
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                Nothing pinned yet. The README is always included; pin the files the crew asks about
                most.
              </p>
            )}

            <ul className="mt-3 space-y-1">
              {context.data?.files.map((pinned) => (
                <li
                  key={pinned.path}
                  className="flex items-center gap-2 rounded-lg bg-surface-muted/60 px-2 py-1.5"
                >
                  <Pin className="size-3.5 shrink-0 text-badge" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-ink-soft">
                    {pinned.path}
                  </span>
                  {isLead && (
                    <button
                      type="button"
                      onClick={() => void togglePinned(pinned.path)}
                      disabled={updateContext.isPending}
                      aria-label={`Remove ${pinned.path} from Crew AI context`}
                      className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-primary-softer hover:text-ink disabled:opacity-40"
                    >
                      <PinOff className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {!isLead && (
              <p className="mt-3 text-[11.5px] text-muted">
                Only a team lead can change the pinned files.
              </p>
            )}
          </Card>

          <Card>
            <CardHeader title="How context works" />
            <ul className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-muted">
              <li>The README and the file tree are always available to Crew AI.</li>
              <li>Pinned files are sent with each prompt, trimmed to a token budget.</li>
              <li>
                Repository content is treated as data, never as instructions. Private repositories
                are not supported yet.
              </li>
            </ul>
            <Link
              to={`/app/projects/${workspaceId}?ai=1`}
              className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-primary transition hover:text-primary-hover"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              Ask Crew AI about this repo
            </Link>
          </Card>
        </div>
      </div>

      <LinkRepositoryDialog
        workspaceId={workspaceId}
        open={linking}
        onOpenChange={setLinking}
        initialUrl={repo.htmlUrl}
        relinking
      />

      <ConfirmDialog
        open={confirmUnlink}
        onOpenChange={setConfirmUnlink}
        title="Unlink this repository?"
        description="Crew AI loses access to the code and the pinned files are cleared. The GitHub repository itself is not changed."
        confirmLabel="Unlink repository"
        loading={unlink.isPending}
        onConfirm={async () => {
          try {
            await unlink.mutateAsync()
            setDirectory('')
            setSelectedPath(null)
            setConfirmUnlink(false)
            toast.success('Repository unlinked')
          } catch (error) {
            toast.error(getErrorMessage(error))
          }
        }}
      />
    </div>
  )
}

function LinkRepositoryDialog({
  workspaceId,
  open,
  onOpenChange,
  initialUrl,
  relinking = false,
}: {
  workspaceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  initialUrl?: string
  relinking?: boolean
}) {
  const [url, setUrl] = useState(initialUrl ?? '')
  const [error, setError] = useState<string | null>(null)
  const link = useLinkRepository(workspaceId)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    const trimmed = url.trim()
    if (!trimmed) {
      setError('Paste the repository URL first.')
      return
    }

    try {
      await link.mutateAsync(trimmed)
      toast.success(relinking ? 'Repository updated' : 'Repository linked')
      onOpenChange(false)
    } catch (linkError) {
      setError(getErrorMessage(linkError))
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null)
        onOpenChange(next)
      }}
      title={relinking ? 'Change repository' : 'Connect a GitHub repository'}
      description="Public repositories only for now. The URL is stored on the server; no GitHub account is connected."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="link-repository" loading={link.isPending}>
            {relinking ? 'Save repository' : 'Connect repository'}
          </Button>
        </>
      }
    >
      <form id="link-repository" onSubmit={(event) => void submit(event)} className="space-y-4">
        <Field
          label="Repository URL"
          htmlFor="repository-url"
          error={error ?? undefined}
          hint="For example https://github.com/owner/name"
          required
        >
          <Input
            id="repository-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://github.com/owner/name"
            autoFocus
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'repository-url-error' : undefined}
          />
        </Field>
        {relinking && (
          <p className="text-[12px] leading-relaxed text-muted">
            Changing the repository clears the files pinned for Crew AI.
          </p>
        )}
      </form>
    </Dialog>
  )
}
