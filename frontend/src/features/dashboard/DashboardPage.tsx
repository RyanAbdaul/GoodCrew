import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Crown,
  Flag,
  Flame,
  FolderKanban,
  Layers,
  Link2,
  Lock,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { Card, CardHeader } from '@/components/ui/Card'
import { workspaceStatusLabel } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ProgressRing, XpBar } from '@/components/ui/ProgressRing'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Stagger, StaggerItem } from '@/components/motion/Reveal'
import { useCrewProgress } from '@/features/gamification/useCrewProgress'
import { useAchievementUnlocks } from '@/features/gamification/useAchievementUnlocks'
import type { Achievement, AchievementIcon } from '@/lib/gamification'
import { formatRelative, formatToday, greetingFor } from '@/lib/dates'
import { initials } from '@/lib/format'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { cn } from '@/lib/cn'

const achievementIcons: Record<AchievementIcon, LucideIcon> = {
  flag: Flag,
  layers: Layers,
  crown: Crown,
  users: Users,
  rocket: Rocket,
  shield: ShieldCheck,
  link: Link2,
}

export default function DashboardPage() {
  useDocumentTitle('Dashboard')
  const { user } = useAuth()
  const { progress, workspaces, details, isLoading, isError, error, refetch } = useCrewProgress()

  useAchievementUnlocks(progress.achievements, !isLoading)

  const firstName = user?.name.split(' ')[0] ?? 'there'
  const isEmpty = !isLoading && workspaces.length === 0

  if (isLoading) return <DashboardSkeleton />

  if (isError) {
    return (
      <div>
        <PageHeader title="Dashboard" />
        <ErrorState
          title="Your dashboard could not load"
          message={error instanceof Error ? error.message : 'Check your connection and try again.'}
          onRetry={() => void refetch()}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow={formatToday()}
        title={`${greetingFor()}, ${firstName}`}
        description={
          isEmpty
            ? 'Your crew score starts at zero. Let’s put something real on the board.'
            : `You are level ${progress.level} · ${progress.levelName}. ${progress.streak} day streak and counting.`
        }
        actions={
          <Link to="/app/projects/new">
            <Button>
              <Plus className="size-4" aria-hidden="true" />
              New project
            </Button>
          </Link>
        }
      />

      {isEmpty ? (
        <EmptyDashboard firstName={firstName} achievements={progress.achievements} />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <LevelCard progress={progress} className="lg:col-span-2" />
            <QuestCard progress={progress} />
          </div>

          <Stagger className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard
              icon={FolderKanban}
              label="Projects"
              value={progress.metrics.projects}
              hint={`${progress.metrics.active} active`}
            />
            <StatCard
              icon={Users}
              label="Teammates"
              value={progress.metrics.teammates}
              hint="Across your crews"
            />
            <StatCard
              icon={Crown}
              label="Lead roles"
              value={progress.metrics.leads}
              hint={
                progress.metrics.ownerOf > 0 ? `${progress.metrics.ownerOf} owned` : 'Keep building'
              }
            />
            <StatCard
              icon={CheckCircle2}
              label="Completed"
              value={progress.metrics.completed}
              hint={`${progress.metrics.fullCrews} full crew${progress.metrics.fullCrews === 1 ? '' : 's'}`}
            />
          </Stagger>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Recent projects"
                description="Jump back into the work your crew is doing."
                action={
                  <Link
                    to="/app/projects"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-bold text-primary transition hover:text-primary-hover"
                  >
                    View all
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </Link>
                }
              />

              <div className="mt-4 space-y-1.5">
                {workspaces.slice(0, 4).map((workspace) => {
                  const detail = details.find((item) => item.id === workspace.id)
                  const readiness = progress.readiness[workspace.id] ?? 0
                  return (
                    <Link
                      key={workspace.id}
                      to={`/app/projects/${workspace.id}`}
                      className="group flex items-center gap-3 rounded-xl border border-transparent p-2.5 transition hover:border-line hover:bg-primary-softer/60"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-primary-soft text-[11px] font-extrabold text-primary-ink">
                        {initials(workspace.title)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-ink">{workspace.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted">
                          {workspaceStatusLabel(workspace.status)}
                          {detail ? ` · ${detail.members.length}/5 crew` : ''} · updated{' '}
                          {formatRelative(workspace.updatedAt)}
                        </p>
                      </div>
                      <div className="hidden shrink-0 sm:block">
                        <ProgressRing value={readiness} size={36} strokeWidth={4}>
                          <span className="text-[9px] font-extrabold text-primary-ink">
                            {readiness}
                          </span>
                        </ProgressRing>
                      </div>
                      <ChevronRight
                        className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </Link>
                  )
                })}
              </div>
            </Card>

            <StartCrewCard />
          </div>

          <section id="achievements" className="mt-4 scroll-mt-24">
            <Card>
              <CardHeader
                title="Achievements"
                description={`${progress.achievements.filter((item) => item.unlocked).length} of ${progress.achievements.length} unlocked. Real milestones from your crews.`}
                action={
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary-ink">
                    <Trophy className="size-3.5" aria-hidden="true" />
                    {progress.achievements.filter((item) => item.unlocked).length}/
                    {progress.achievements.length}
                  </span>
                }
              />
              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
                {progress.achievements.map((achievement) => (
                  <AchievementCard key={achievement.id} achievement={achievement} />
                ))}
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  )
}

function LevelCard({
  progress,
  className,
}: {
  progress: ReturnType<typeof useCrewProgress>['progress']
  className?: string
}) {
  return (
    <div
      className={cn(
        'relative flex h-full flex-col justify-between overflow-hidden rounded-card bg-gradient-to-br from-primary via-primary-mid to-primary-light p-5 text-white shadow-lift sm:p-6',
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 size-56 rounded-full bg-black/10 blur-2xl" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 top-1/2 hidden -translate-y-1/2 lg:block"
      >
        <div className="flex size-64 items-center justify-center rounded-full border border-white/10">
          <div className="flex size-48 items-center justify-center rounded-full border border-white/10">
            <div className="flex size-32 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
              <img src="/brand/logo-icon.svg" alt="" className="h-14 w-auto opacity-25" />
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <ProgressRing
            value={progress.progressPercent}
            size={88}
            strokeWidth={7}
            trackClassName="stroke-white/20"
            gradientFrom="#ffffff"
            gradientTo="#e6dcff"
          >
            <span className="text-[23px] font-extrabold leading-none">{progress.level}</span>
            <span className="mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.16em] text-white/70">
              Level
            </span>
          </ProgressRing>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">
              Crew score
            </p>
            <p className="mt-0.5 text-[26px] font-extrabold leading-none tracking-[-0.02em]">
              {progress.xp.toLocaleString()} <span className="text-[13px] font-bold">XP</span>
            </p>
            <p className="mt-1.5 text-[12px] font-semibold text-white/75">
              {progress.levelName} · {progress.xpForNext - progress.xpIntoLevel} XP to level{' '}
              {progress.level + 1}
            </p>
          </div>
        </div>

        <div className="w-full sm:max-w-56">
          <div className="mb-1.5 flex justify-between text-[10px] font-bold text-white/70">
            <span>
              {progress.xpIntoLevel} / {progress.xpForNext} XP
            </span>
            <span>{progress.progressPercent}%</span>
          </div>
          <XpBar
            value={progress.xpIntoLevel}
            max={progress.xpForNext}
            trackClassName="bg-white/20"
            barClassName="bg-white"
          />
          <a
            href="#achievements"
            className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-white/85 transition hover:text-white"
          >
            View achievements
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="relative mt-6 grid grid-cols-3 gap-2 border-t border-white/15 pt-4">
        <LevelStat label="Projects" value={progress.metrics.projects} />
        <LevelStat label="Crewmates" value={progress.metrics.teammates} />
        <LevelStat label="Day streak" value={progress.streak} />
      </div>
    </div>
  )
}

function LevelStat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[17px] font-extrabold leading-none">{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white/60">{label}</p>
    </div>
  )
}

function QuestCard({ progress }: { progress: ReturnType<typeof useCrewProgress>['progress'] }) {
  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Crew quests"
        description="Small moves that compound."
        action={
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Target className="size-4" aria-hidden="true" />
          </span>
        }
      />

      <div className="mt-4 flex-1 space-y-3">
        {progress.quests.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl bg-success-soft/60 px-4 py-8 text-center">
            <CheckCircle2 className="size-6 text-success" aria-hidden="true" />
            <p className="mt-2 text-[13px] font-bold text-ink">All quests cleared</p>
            <p className="mt-0.5 text-[11.5px] text-muted">Your crews are in great shape.</p>
          </div>
        ) : (
          progress.quests.map((quest) => {
            const content = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[12.5px] font-bold text-ink">{quest.title}</p>
                  <span className="shrink-0 text-[10px] font-bold text-muted">
                    {quest.progress}/{quest.target}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{quest.description}</p>
                <XpBar value={quest.progress} max={quest.target} className="mt-2" />
              </>
            )

            return quest.workspaceId ? (
              <Link
                key={quest.id}
                to={`/app/projects/${quest.workspaceId}`}
                className="block rounded-xl border border-line p-3 transition hover:border-primary/25 hover:bg-primary-softer/50"
              >
                {content}
              </Link>
            ) : (
              <div key={quest.id} className="rounded-xl border border-line p-3">
                {content}
              </div>
            )
          })
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-[11px] font-bold text-warning">
        <Flame className="size-3.5 shrink-0" aria-hidden="true" />
        {progress.streak} day streak. Open Code Crew tomorrow to keep it.
      </div>
    </Card>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon
  label: string
  value: number
  hint: string
}) {
  return (
    <StaggerItem>
      <Card interactive padded={false} className="p-4">
        <div className="flex items-center justify-between">
          <span className="flex size-9 items-center justify-center rounded-tile bg-primary-soft text-primary">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <Zap className="size-3.5 text-line-strong" aria-hidden="true" />
        </div>
        <p className="mt-3 text-[22px] font-extrabold leading-none tracking-[-0.02em] text-ink">
          {value.toLocaleString()}
        </p>
        <p className="mt-1 text-[11.5px] font-bold text-ink-soft">{label}</p>
        <p className="mt-0.5 text-[10.5px] text-muted">{hint}</p>
      </Card>
    </StaggerItem>
  )
}

function AchievementCard({ achievement }: { achievement: Achievement }) {
  const Icon = achievementIcons[achievement.icon]
  const percent = Math.round((achievement.progress / achievement.target) * 100)

  return (
    <div
      className={cn(
        'relative rounded-xl border p-3 transition sm:p-3.5',
        achievement.unlocked
          ? 'border-primary/15 bg-gradient-to-br from-primary-softer to-white'
          : 'border-line bg-surface-muted/50',
      )}
    >
      <div className="flex items-start justify-between">
        <span
          className={cn(
            'flex size-9 items-center justify-center rounded-tile',
            achievement.unlocked
              ? 'bg-primary text-white shadow-soft'
              : 'bg-white text-faint ring-1 ring-line',
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        {!achievement.unlocked && <Lock className="size-3.5 text-faint" aria-label="Locked" />}
      </div>

      <p className="mt-2.5 text-[12.5px] font-bold text-ink">{achievement.title}</p>
      <p className="mt-0.5 hidden text-[10.5px] leading-relaxed text-muted sm:block">
        {achievement.description}
      </p>

      {!achievement.unlocked && (
        <div className="mt-2.5">
          <XpBar value={achievement.progress} max={achievement.target} />
          <p className="mt-1 text-right text-[9.5px] font-bold text-faint">
            {achievement.progress}/{achievement.target}
            <span className="sr-only"> progress ({percent}%)</span>
          </p>
        </div>
      )}
    </div>
  )
}

function StartCrewCard() {
  return (
    <Card className="flex flex-col justify-between bg-gradient-to-br from-primary-softer to-white">
      <div>
        <span className="flex size-10 items-center justify-center rounded-tile bg-white text-primary shadow-soft">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[15px] font-bold text-ink">Want another crew?</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Start a project, pick a due date, and invite up to four teammates. You become the first
          Team Lead.
        </p>
      </div>
      <Link to="/app/projects/new" className="mt-5">
        <Button fullWidth variant="soft">
          <Plus className="size-4" aria-hidden="true" />
          Start a project
        </Button>
      </Link>
    </Card>
  )
}

function EmptyDashboard({
  firstName,
  achievements,
}: {
  firstName: string
  achievements: Achievement[]
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-primary via-primary-mid to-primary-light p-6 text-white shadow-lift lg:col-span-2 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-white/10 blur-2xl" />
        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em]">
            <Rocket className="size-3" aria-hidden="true" />
            First launch
          </span>
          <h2 className="mt-4 text-[clamp(1.5rem,3vw,2rem)] font-extrabold leading-tight tracking-[-0.03em]">
            Welcome, {firstName}. Your first crew starts here.
          </h2>
          <p className="mt-2.5 text-[13px] leading-relaxed text-white/75">
            Create a project, give it a due date, and invite your teammates. Every member, role, and
            shipped milestone feeds your Crew Score.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link to="/app/projects/new">
              <Button
                size="lg"
                className="bg-white text-primary-ink shadow-none hover:bg-primary-softer"
                fullWidth
              >
                <Plus className="size-4" aria-hidden="true" />
                Create your first project
              </Button>
            </Link>
            <Link to="/app/profile">
              <Button
                size="lg"
                variant="ghost"
                className="border border-white/25 text-white hover:bg-white/10 hover:text-white"
                fullWidth
              >
                Share your member ID
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <Card className="flex flex-col">
        <CardHeader title="Your first three moves" description="You will be shipping in minutes." />
        <ol className="mt-5 space-y-4">
          {[
            { title: 'Name the brief', text: 'Title, description, and a due date.' },
            { title: 'Invite the crew', text: 'Add teammates by member ID and assign roles.' },
            { title: 'Ship together', text: 'Track activity and close the project when done.' },
          ].map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-extrabold text-primary-ink">
                {index + 1}
              </span>
              <div>
                <p className="text-[12.5px] font-bold text-ink">{step.title}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader
          title="Achievements waiting for you"
          description="Every badge is earned from real project state, not a checklist."
        />
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
          {achievements.slice(0, 4).map((achievement) => (
            <AchievementCard key={achievement.id} achievement={achievement} />
          ))}
        </div>
      </Card>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div>
      <div className="mb-6 space-y-2">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-3.5 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-40 rounded-card lg:col-span-2" />
        <Skeleton className="h-40 rounded-card" />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-32 rounded-card" />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-card lg:col-span-2" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    </div>
  )
}
