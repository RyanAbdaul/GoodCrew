import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  Check,
  Code2,
  Crown,
  FolderKanban,
  Menu,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { Logo } from '@/components/ui/Logo'
import { AvatarStack } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Badge } from '@/components/ui/Badge'
import { Reveal } from '@/components/motion/Reveal'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { cn } from '@/lib/cn'

const CURRENT_YEAR = new Date().getFullYear()

export default function LandingPage() {
  useDocumentTitle()
  const { isAuthenticated } = useAuth()

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-canvas">
      <LandingNav authenticated={isAuthenticated} />
      <main>
        <Hero authenticated={isAuthenticated} />
        <FeatureStrip />
        <HowItWorks />
        <CtaBand authenticated={isAuthenticated} />
      </main>
      <Footer />
    </div>
  )
}

function LandingNav({ authenticated }: { authenticated: boolean }) {
  const [open, setOpen] = useState(false)

  return (
    <header className="cc-glass sticky top-0 z-40 border-b border-line/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="Code Crew home">
          <Logo size={26} />
        </Link>

        <nav aria-label="Landing navigation" className="hidden items-center gap-7 md:flex">
          <a
            href="#features"
            className="text-[13px] font-semibold text-muted transition hover:text-ink"
          >
            Features
          </a>
          <a href="#how" className="text-[13px] font-semibold text-muted transition hover:text-ink">
            How it works
          </a>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {authenticated ? (
            <Link to="/app/dashboard">
              <Button size="sm">
                Open app
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </Link>
          ) : (
            <>
              <Link
                to="/auth"
                className="rounded-lg px-3 py-2 text-[13px] font-semibold text-ink-soft transition hover:bg-primary-softer hover:text-primary"
              >
                Log in
              </Link>
              <Link to="/auth?mode=register">
                <Button size="sm">
                  Get started
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="flex size-9 items-center justify-center rounded-lg text-ink transition hover:bg-primary-softer md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-line bg-surface px-4 py-3 md:hidden">
          <nav aria-label="Mobile landing navigation" className="flex flex-col gap-1">
            <a
              href="#features"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-primary-softer"
            >
              Features
            </a>
            <a
              href="#how"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-primary-softer"
            >
              How it works
            </a>
            <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3">
              {authenticated ? (
                <Link to="/app/dashboard" onClick={() => setOpen(false)}>
                  <Button fullWidth>Open app</Button>
                </Link>
              ) : (
                <>
                  <Link to="/auth" onClick={() => setOpen(false)}>
                    <Button variant="secondary" fullWidth>
                      Log in
                    </Button>
                  </Link>
                  <Link to="/auth?mode=register" onClick={() => setOpen(false)}>
                    <Button fullWidth>Get started</Button>
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}

function Hero({ authenticated }: { authenticated: boolean }) {
  return (
    <section className="relative">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="cc-grid-fade absolute inset-0 opacity-70" />
        <div className="absolute -left-32 top-10 size-[420px] rounded-full bg-primary/10 blur-[110px]" />
        <div className="absolute -right-24 top-32 size-[360px] rounded-full bg-accent-pink/10 blur-[110px]" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:pb-28 lg:pt-24 xl:gap-16">
        <div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary-soft/70 px-3 py-1.5 text-[11.5px] font-bold text-primary-ink"
          >
            <Sparkles className="size-3.5" aria-hidden="true" />
            Built for student developers
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="mt-5 text-[clamp(2.55rem,6vw,4rem)] font-extrabold leading-[1.06] tracking-[-0.035em] text-ink"
          >
            Real Projects.
            <br />
            Real Teams.
            <br />
            <span className="cc-text-gradient">Build Your Future.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base"
          >
            Join a crew of student developers, own a role, and ship something real. Track your
            progress, grow your crew score, and finish with work you are proud to show.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.18 }}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            <Link to={authenticated ? '/app/dashboard' : '/auth?mode=register'}>
              <Button size="lg" fullWidth>
                {authenticated ? 'Open your dashboard' : 'Get started free'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </Link>
            <a href="#features">
              <Button size="lg" variant="secondary" fullWidth>
                Learn more
              </Button>
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.28 }}
            className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 text-[11.5px] font-semibold text-muted"
          >
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-success" aria-hidden="true" />
              Teams of five
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-success" aria-hidden="true" />
              Seven crew roles
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-success" aria-hidden="true" />
              Progress that compounds
            </span>
          </motion.div>
        </div>

        <HeroVisual />
      </div>
    </section>
  )
}

function HeroVisual() {
  const reduced = useReducedMotion()

  const float = (duration: number, delay = 0) =>
    reduced
      ? {}
      : {
          animate: { y: [0, -8, 0] },
          transition: { duration, repeat: Infinity, ease: 'easeInOut' as const, delay },
        }

  return (
    <div className="relative mx-auto w-full max-w-[480px]">
      <div className="absolute inset-x-6 inset-y-8 -z-10 rounded-[2rem] bg-gradient-to-br from-primary/20 via-primary/5 to-transparent blur-2xl" />

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 26, rotate: -1.5 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-2xl border border-line bg-surface p-5 shadow-pop sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-tile bg-primary-soft text-primary">
              <Code2 className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[14.5px] font-bold text-ink">E-Commerce Platform</p>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-muted">
                <Badge tone="primary">Active</Badge>
                <span>Due in 12 days</span>
              </div>
            </div>
          </div>
          <ProgressRing value={78} size={52} strokeWidth={5}>
            <span className="text-[11px] font-extrabold text-primary-ink">78%</span>
          </ProgressRing>
        </div>

        <div className="mt-5 rounded-xl bg-primary-softer/70 p-3.5">
          <div className="flex items-center justify-between gap-3">
            <AvatarStack
              names={['Ahmed Hassan', 'Sarah Kim', 'Omar Ali', 'Mariam Ali']}
              max={4}
              size="sm"
            />
            <span className="text-[11px] font-bold text-muted">4 / 5 crew</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: '80%' }}
              transition={{ duration: 0.9, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-primary"
            />
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-line px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-faint">
              Crew score
            </p>
            <p className="mt-0.5 text-[15px] font-extrabold text-ink">
              1,240 <span className="text-[10px] font-bold text-success">+80</span>
            </p>
          </div>
          <div className="rounded-lg border border-line px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-faint">Roles</p>
            <p className="mt-0.5 text-[12px] font-bold text-ink">Backend · Frontend</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        {...float(5)}
        className="absolute -left-3 -top-6 hidden rounded-xl border border-line bg-surface px-3.5 py-2.5 shadow-lift sm:block"
      >
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-warning-soft text-warning">
            <Trophy className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-faint">Unlocked</p>
            <p className="text-[11.5px] font-bold text-ink">Founding Lead</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        {...float(6, 0.8)}
        className="absolute -bottom-7 -right-2 hidden rounded-xl border border-line bg-surface px-3.5 py-3 shadow-lift sm:block"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-bright text-white">
            <Crown className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-faint">Level 4</p>
            <p className="text-[12px] font-bold text-ink">Crew Architect</p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

const features = [
  {
    icon: FolderKanban,
    title: 'Real projects',
    description:
      'Create a crew around a real brief. Set the plan, the due date, and the roles you need.',
  },
  {
    icon: Users,
    title: 'Real teams',
    description:
      'Five slots, seven roles, one shared workspace. Leads manage members with clear backend rules.',
  },
  {
    icon: Trophy,
    title: 'Progress you can feel',
    description:
      'Every project feeds your crew score, levels, streaks, and achievements. Quietly, professionally.',
  },
]

function FeatureStrip() {
  return (
    <section
      id="features"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <Reveal>
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
            Why Code Crew
          </p>
          <h2 className="mt-2 text-[clamp(1.65rem,3vw,2.1rem)] font-extrabold tracking-[-0.03em] text-ink">
            Built like a real studio, sized for students.
          </h2>
        </div>
      </Reveal>

      <div className="mt-9 grid gap-4 sm:grid-cols-3">
        {features.map((feature, index) => {
          const Icon = feature.icon
          return (
            <Reveal key={feature.title} delay={index * 0.06}>
              <div className="group h-full rounded-card border border-line bg-surface p-5 shadow-soft transition duration-200 hover:-translate-y-1 hover:shadow-lift">
                <span className="flex size-11 items-center justify-center rounded-tile bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-white">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-[15px] font-bold text-ink">{feature.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                  {feature.description}
                </p>
              </div>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}

const steps = [
  {
    title: 'Start a crew',
    description:
      'Name the project, write the brief, and set a due date. You become the first Team Lead.',
  },
  {
    title: 'Assemble the team',
    description: 'Invite up to four more students and give everyone a clear role.',
  },
  {
    title: 'Ship and level up',
    description:
      'Log activity, finish the project, and watch your crew score and achievements grow.',
  },
]

function HowItWorks() {
  return (
    <section id="how" className="relative scroll-mt-20 border-y border-line bg-white/60">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
              How it works
            </p>
            <h2 className="mt-2 text-[clamp(1.65rem,3vw,2.1rem)] font-extrabold tracking-[-0.03em] text-ink">
              Three steps from idea to shipped.
            </h2>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-8 sm:grid-cols-3 sm:gap-6">
          {steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.08}>
              <div className="relative">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-full bg-primary text-[13px] font-extrabold text-white shadow-soft">
                    {index + 1}
                  </span>
                  {index < steps.length - 1 && (
                    <span className="hidden h-px flex-1 bg-gradient-to-r from-line-strong to-transparent sm:block" />
                  )}
                </div>
                <h3 className="mt-4 text-[15px] font-bold text-ink">{step.title}</h3>
                <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-muted">
                  {step.description}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function CtaBand({ authenticated }: { authenticated: boolean }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary-mid to-primary-light px-6 py-12 text-center shadow-pop sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-10 -top-10 size-52 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 size-64 rounded-full bg-black/10 blur-2xl" />
          <img
            src="/brand/logo-icon.svg"
            alt=""
            aria-hidden="true"
            className="mx-auto mb-5 h-10 w-auto opacity-90"
          />

          <h2 className="text-[clamp(1.7rem,3.5vw,2.4rem)] font-extrabold tracking-[-0.03em] text-white">
            Your next crew is one click away.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-white/75">
            Create a project, invite your people, and give yourself something real to show at the
            end of the semester.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={authenticated ? '/app/dashboard' : '/auth?mode=register'}>
              <Button
                size="lg"
                className={cn(
                  'bg-white text-primary-ink shadow-none hover:bg-primary-softer active:bg-white',
                )}
                fullWidth
              >
                {authenticated ? 'Open your dashboard' : 'Create your free account'}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/auth">
              <Button
                size="lg"
                variant="ghost"
                className="border border-white/25 text-white hover:bg-white/10 hover:text-white"
                fullWidth
              >
                I already have an account
              </Button>
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-2 sm:items-start">
          <Logo size={22} />
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">
            Real projects. Real teams.
          </p>
        </div>
        <div className="flex items-center gap-5 text-[12px] font-semibold text-muted">
          <a href="#features" className="transition hover:text-primary">
            Features
          </a>
          <a href="#how" className="transition hover:text-primary">
            How it works
          </a>
          <Link to="/auth" className="transition hover:text-primary">
            Log in
          </Link>
        </div>
      </div>
      <p className="pb-6 text-center text-[11px] text-faint">
        © {CURRENT_YEAR} Code Crew. Built by students, for students.
      </p>
    </footer>
  )
}
