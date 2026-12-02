import {
  Activity,
  CalendarClock,
  CalendarDays,
  Crown,
  ExternalLink,
  GitBranch,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { WorkspaceResponse } from '@/api/types'
import { useRepository } from '@/api/queries/repositories'
import { Avatar, AvatarStack } from '@/components/ui/Avatar'
import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Tag } from '@/components/ui/Chip'
import { dueSummary, formatDate, formatRelative } from '@/lib/dates'
import { roleLabel } from '@/lib/format'
import { workspaceReadiness } from '@/lib/gamification'
import { cn } from '@/lib/cn'

export function OverviewTab({
  workspace,
  currentUserId,
  onOpenTeam,
  onOpenRepository,
}: {
  workspace: WorkspaceResponse
  currentUserId: string
  onOpenTeam: () => void
  onOpenRepository: () => void
}) {
  const owner = workspace.members.find((member) => member.userId === workspace.ownerId)
  const you = workspace.members.find((member) => member.userId === currentUserId)
  const readiness = workspaceReadiness(workspace.status, workspace.members.length)
  const due = dueSummary(workspace.dueDate)
  const repository = useRepository(workspace.id)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <Card>
          <CardHeader title="About this project" description="The brief your crew signed up for." />
          <p className="mt-4 whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">
            {workspace.description}
          </p>
        </Card>

        <Card>
          <CardHeader
            title="The crew"
            description={`${workspace.members.length} of 5 slots filled.`}
            action={
              <button
                type="button"
                onClick={onOpenTeam}
                className="text-[12px] font-bold text-primary transition hover:text-primary-hover"
              >
                {workspace.members.length < 5 ? 'Manage team' : 'View team'}
              </button>
            }
          />

          <div className="mt-4 space-y-1">
            {workspace.members.map((member) => (
              <div
                key={member.userId}
                className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-primary-softer/60"
              >
                <Avatar name={member.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-bold text-ink">{member.name}</p>
                  <p className="truncate text-[10.5px] text-muted">{member.email}</p>
                </div>
                <Tag>{roleLabel(member.role)}</Tag>
              </div>
            ))}

            {Array.from({ length: Math.max(0, 5 - workspace.members.length) }).map((_, index) => (
              <div
                key={`empty-${index}`}
                className="flex items-center gap-3 rounded-lg border border-dashed border-line px-2 py-2"
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-surface-muted text-faint">
                  <UserRound className="size-4" aria-hidden="true" />
                </span>
                <p className="text-[11.5px] font-semibold text-faint">Open slot</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="How this crew works"
            description="Rules enforced by the GoodCrew API."
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Rule
              icon={Users}
              title="Five slots"
              text="A crew can hold at most five members, including leads."
            />
            <Rule
              icon={ShieldCheck}
              title="Lead decisions"
              text="Team Leads manage members. Two or more leads require removal approvals."
            />
            <Rule
              icon={Crown}
              title="One owner"
              text="The owner must transfer ownership before leaving the crew."
            />
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <Card className="bg-gradient-to-br from-primary-softer to-white">
          <div className="flex items-center gap-4">
            <ProgressRing value={readiness} size={84} strokeWidth={7}>
              <span className="text-[18px] font-extrabold text-primary-ink">{readiness}%</span>
              <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-muted">
                ready
              </span>
            </ProgressRing>
            <div>
              <p className="text-[13px] font-bold text-ink">Crew readiness</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                Based on filled slots and project status.
              </p>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'h-1.5 w-5 rounded-full',
                      index < workspace.members.length ? 'bg-primary' : 'bg-primary-soft',
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          <dl className="mt-5 space-y-2.5 border-t border-line/80 pt-4 text-[11.5px]">
            <DetailRow icon={CalendarClock} label="Due">
              <span
                className={cn(
                  due.tone === 'overdue' && 'text-danger',
                  due.tone === 'soon' && 'text-warning',
                )}
              >
                {due.label}
              </span>
            </DetailRow>
            <DetailRow icon={Activity} label="Last activity">
              {formatRelative(workspace.lastActivityAt)}
            </DetailRow>
            <DetailRow icon={CalendarDays} label="Created">
              {formatDate(workspace.createdAt)}
            </DetailRow>
          </dl>
        </Card>

        <Card>
          <CardHeader
            title="Repository"
            description={
              repository.data
                ? 'Linked to this project.'
                : 'Connect a repo so Crew AI can read the code.'
            }
            action={
              <button
                type="button"
                onClick={onOpenRepository}
                className="text-[12px] font-bold text-primary transition hover:text-primary-hover"
              >
                {repository.data ? 'Manage' : 'Connect'}
              </button>
            }
          />

          {repository.isLoading && <div className="mt-4 h-10 rounded-lg bg-surface-muted" />}

          {repository.data && (
            <div className="mt-4">
              <p className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-bold text-ink">
                <GitBranch className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{repository.data.fullName}</span>
              </p>
              <p className="mt-0.5 text-[10.5px] text-muted">
                Default branch {repository.data.defaultBranch}
              </p>
              <a
                href={repository.data.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-bold text-primary transition hover:text-primary-hover"
              >
                Open on GitHub
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </div>
          )}

          {!repository.isLoading && !repository.data && !repository.isError && (
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
              No repository linked yet. A team lead can connect a public GitHub repository.
            </p>
          )}
        </Card>

        {owner && (
          <Card>
            <CardHeader title="Project owner" />
            <div className="mt-4 flex items-center gap-3">
              <Avatar name={owner.name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-ink">{owner.name}</p>
                <p className="truncate text-[11px] text-muted">{owner.email}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] font-bold text-primary">
                  <Crown className="size-3" aria-hidden="true" />
                  Owner · Team Lead
                </p>
              </div>
            </div>
          </Card>
        )}

        <Card>
          <CardHeader title="Your place here" />
          <div className="mt-4 flex items-center gap-3">
            {you ? <Avatar name={you.name} size="md" /> : null}
            <div className="min-w-0">
              <p className="text-[12.5px] font-bold text-ink">
                {you ? roleLabel(you.role) : 'Owner'}
              </p>
              <p className="text-[10.5px] leading-relaxed text-muted">
                {you
                  ? `On the crew since ${formatDate(you.joinedAt)}.`
                  : 'You have full access to this project.'}
              </p>
            </div>
            <AvatarStack
              names={workspace.members.map((member) => member.name)}
              max={4}
              size="xs"
              className="ml-auto"
            />
          </div>
        </Card>
      </div>
    </div>
  )
}

function Rule({ icon: Icon, title, text }: { icon: typeof Users; title: string; text: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface-muted/50 p-3">
      <span className="flex size-7 items-center justify-center rounded-lg bg-white text-primary ring-1 ring-line">
        <Icon className="size-3.5" aria-hidden="true" />
      </span>
      <p className="mt-2 text-[11.5px] font-bold text-ink">{title}</p>
      <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{text}</p>
    </div>
  )
}

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof CalendarClock
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="inline-flex items-center gap-1.5 text-muted">
        <Icon className="size-3.5" aria-hidden="true" />
        {label}
      </dt>
      <dd className="font-semibold text-ink-soft">{children}</dd>
    </div>
  )
}
