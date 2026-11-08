import type { ReactNode } from 'react'
import {
  CheckCircle2,
  Copy,
  Crown,
  Flag,
  Layers,
  Link2,
  LogOut,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '@/auth/AuthProvider'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Switch } from '@/components/ui/Switch'
import { Select } from '@/components/ui/Select'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCrewProgress } from '@/features/gamification/useCrewProgress'
import type { Achievement, AchievementIcon } from '@/lib/gamification'
import { appRoleLabel } from '@/lib/format'
import { useCopy } from '@/lib/useCopy'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { usePrefs, type MotionPreference } from '@/stores/prefs'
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

export default function ProfilePage() {
  useDocumentTitle('Profile')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const copy = useCopy()
  const { progress } = useCrewProgress()
  const confetti = usePrefs((state) => state.confetti)
  const setConfetti = usePrefs((state) => state.setConfetti)
  const motion = usePrefs((state) => state.motion)
  const setMotion = usePrefs((state) => state.setMotion)

  if (!user) return null

  const unlocked = progress.achievements.filter((achievement) => achievement.unlocked).length

  return (
    <div>
      <PageHeader
        eyebrow="Your account"
        title="Profile"
        description="Your identity, crew stats, achievements, and local preferences."
      />

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="text-center">
            <Avatar name={user.name} size="xl" className="mx-auto" />
            <h1 className="mt-4 text-[19px] font-extrabold tracking-[-0.02em] text-ink">
              {user.name}
            </h1>
            <p className="mt-0.5 text-[12px] text-muted">{user.email}</p>

            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {user.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-primary-soft px-2.5 py-1 text-[10.5px] font-bold text-primary-ink"
                >
                  {appRoleLabel(role)}
                </span>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-line bg-surface-muted/60 p-3 text-left">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-faint">
                Member ID
              </p>
              <div className="mt-1 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded bg-white px-2 py-1.5 font-mono text-[10.5px] text-ink-soft ring-1 ring-line">
                  {user.id}
                </code>
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={() => void copy(user.id, 'Your member ID is copied')}
                  aria-label="Copy member ID"
                >
                  <Copy className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-muted">
                Share this ID so a Team Lead can add you to a project.
              </p>
            </div>

            <p className="mt-4 text-[10.5px] leading-relaxed text-faint">
              Name and email are read-only until the API adds profile editing.
            </p>
          </Card>

          <Card className="bg-gradient-to-br from-primary via-primary-mid to-primary-light text-white">
            <div className="flex items-center gap-4">
              <ProgressRing
                value={progress.progressPercent}
                size={72}
                strokeWidth={6}
                trackClassName="stroke-white/20"
                gradientFrom="#ffffff"
                gradientTo="#e6dcff"
              >
                <span className="text-[18px] font-extrabold">{progress.level}</span>
              </ProgressRing>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">
                  Level {progress.level}
                </p>
                <p className="text-[15px] font-extrabold">{progress.levelName}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-white/75">
                  {progress.xp.toLocaleString()} crew score
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <MiniStat label="Projects" value={progress.metrics.projects} />
              <MiniStat label="Crewmates" value={progress.metrics.teammates} />
              <MiniStat label="Badges" value={unlocked} />
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Achievements"
              description={`${unlocked} of ${progress.achievements.length} unlocked from real project state.`}
              action={
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary-ink">
                  <Trophy className="size-3.5" aria-hidden="true" />
                  {unlocked}/{progress.achievements.length}
                </span>
              }
            />

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {progress.achievements.map((achievement) => (
                <ProfileAchievement key={achievement.id} achievement={achievement} />
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Preferences"
              description="Saved in this browser with localStorage."
            />

            <div className="mt-4 space-y-1">
              <PreferenceRow
                icon={Sparkles}
                title="Celebration effects"
                description="Confetti when you unlock an achievement."
                control={
                  <Switch checked={confetti} onChange={setConfetti} label="Celebration effects" />
                }
              />

              <div className="flex flex-col gap-3 rounded-xl px-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Layers className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[12.5px] font-bold text-ink">Motion</p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                      Follow the system, reduce animation, or allow the full experience.
                    </p>
                  </div>
                </div>
                <Select
                  aria-label="Motion preference"
                  className="w-full sm:w-36"
                  value={motion}
                  onChange={(event) => setMotion(event.target.value as MotionPreference)}
                >
                  <option value="system">System</option>
                  <option value="reduced">Reduced</option>
                  <option value="full">Full</option>
                </Select>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Session" description="You are signed in with a refresh token." />
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-success-soft text-success">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-ink">Active session</p>
                  <p className="text-[10.5px] text-muted">
                    Access tokens refresh automatically before they expire.
                  </p>
                </div>
              </div>
              <Button
                variant="dangerSoft"
                size="sm"
                onClick={() => {
                  logout()
                  toast.success('Signed out')
                  navigate('/auth')
                }}
              >
                <LogOut className="size-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </Card>

          <Card className="flex items-start gap-2.5 bg-surface-muted/60">
            <UserRound className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-muted">
              This profile mirrors <code className="font-mono text-[10.5px]">GET /auth/me</code>.
              Skills, resume, and avatars can be added once the backend exposes those fields.
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-white/10 px-2 py-2">
      <p className="text-[15px] font-extrabold leading-none">{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.1em] text-white/70">{label}</p>
    </div>
  )
}

function ProfileAchievement({ achievement }: { achievement: Achievement }) {
  const Icon = achievementIcons[achievement.icon]

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border p-3',
        achievement.unlocked
          ? 'border-primary/15 bg-primary-softer/60'
          : 'border-line bg-surface-muted/40',
      )}
    >
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-lg',
          achievement.unlocked ? 'bg-primary text-white' : 'bg-white text-faint ring-1 ring-line',
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-bold text-ink">{achievement.title}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{achievement.description}</p>
        {!achievement.unlocked && (
          <p className="mt-1 text-[9.5px] font-bold text-faint">
            {achievement.progress}/{achievement.target}
          </p>
        )}
      </div>
    </div>
  )
}

function PreferenceRow({
  icon: Icon,
  title,
  description,
  control,
}: {
  icon: LucideIcon
  title: string
  description: string
  control: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl px-2 py-3">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[12.5px] font-bold text-ink">{title}</p>
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{description}</p>
        </div>
      </div>
      {control}
    </div>
  )
}
