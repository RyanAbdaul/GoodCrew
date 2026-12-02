import { motion, useReducedMotion } from 'motion/react'
import {
  ClipboardList,
  Compass,
  Flame,
  FolderKanban,
  LayoutDashboard,
  UserRound,
} from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'
import { ProgressRing, XpBar } from '@/components/ui/ProgressRing'
import { useCrewProgress } from '@/features/gamification/useCrewProgress'
import { cn } from '@/lib/cn'

const navItems = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/explore', label: 'Explore', icon: Compass, end: true },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban, end: false },
  { to: '/app/applications', label: 'Applications', icon: ClipboardList, end: true },
  { to: '/app/profile', label: 'Profile', icon: UserRound, end: true },
]

export function SidebarContent({
  onNavigate,
  navId = 'sidebar',
}: {
  onNavigate?: () => void
  navId?: string
}) {
  return (
    <div className="flex h-full flex-col gap-6 px-3.5 py-5">
      <Link
        to="/app/dashboard"
        onClick={onNavigate}
        className="rounded-lg px-2 py-1"
        aria-label="GoodCrew dashboard"
      >
        <Logo size={26} />
      </Link>

      <nav aria-label="Main navigation" className="flex flex-col gap-1">
        {navItems.map((item) => (
          <SidebarLink key={item.to} {...item} onNavigate={onNavigate} navId={navId} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-4">
        <XpCard />
        <p className="px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-faint">
          Real projects. Real teams.
        </p>
      </div>
    </div>
  )
}

function SidebarLink({
  to,
  label,
  icon: Icon,
  end,
  onNavigate,
  navId,
}: {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end: boolean
  onNavigate?: () => void
  navId: string
}) {
  const reduced = useReducedMotion()

  return (
    <NavLink to={to} end={end} onClick={onNavigate}>
      {({ isActive }) => (
        <span
          className={cn(
            'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-semibold transition-colors',
            isActive ? 'text-primary' : 'text-muted hover:bg-primary-softer/70 hover:text-ink',
          )}
        >
          {isActive && (
            <motion.span
              layoutId={`${navId}-active`}
              className="absolute inset-0 rounded-lg bg-primary-soft"
              transition={
                reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }
              }
            />
          )}
          <Icon className="relative size-[18px]" aria-hidden="true" />
          <span className="relative">{label}</span>
        </span>
      )}
    </NavLink>
  )
}

function XpCard() {
  const { progress, isLoading } = useCrewProgress()

  return (
    <Link
      to="/app/profile"
      className="group block rounded-xl border border-line bg-gradient-to-br from-primary-softer via-white to-white p-3.5 transition hover:border-primary/25 hover:shadow-soft"
      aria-label={`Level ${progress.level}, ${progress.levelName}. ${progress.xpIntoLevel} of ${progress.xpForNext} XP to the next level.`}
    >
      <div className="flex items-center gap-3">
        <ProgressRing value={progress.progressPercent} size={46} strokeWidth={5}>
          <span className="text-[12px] font-extrabold text-primary-ink">{progress.level}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            Level {progress.level}
          </p>
          <p className="truncate text-[12.5px] font-bold text-ink">{progress.levelName}</p>
        </div>
      </div>

      <XpBar
        value={progress.xpIntoLevel}
        max={progress.xpForNext}
        className={cn('mt-3', isLoading && 'opacity-60')}
      />

      <div className="mt-2 flex items-center justify-between text-[10.5px] font-semibold text-muted">
        <span>
          {progress.xpIntoLevel} / {progress.xpForNext} XP
        </span>
        <span className="inline-flex items-center gap-1 text-primary-ink">
          <Flame className="size-3" aria-hidden="true" />
          {progress.streak} day{progress.streak === 1 ? '' : 's'}
        </span>
      </div>
    </Link>
  )
}
