import { zodResolver } from '@hookform/resolvers/zod'
import { motion, useReducedMotion } from 'motion/react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Flame,
  LockKeyhole,
  Mail,
  Sparkles,
  Trophy,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { useForm, type UseFormRegisterReturn } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/AuthProvider'
import { AvatarStack } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { getErrorMessage, getFieldErrors } from '@/lib/errors'
import { genericOAuthErrorMessage, oauthErrorMessage } from '@/lib/oauthErrors'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { cn } from '@/lib/cn'

const loginSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Use between 2 and 60 characters')
    .max(60, 'Name must be at most 60 characters'),
  email: z.email('Enter a valid email address').max(320, 'Email is too long'),
  password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters'),
})

type LoginValues = z.infer<typeof loginSchema>
type RegisterValues = z.infer<typeof registerSchema>

const OAUTH_START_URL =
  (import.meta.env.VITE_OAUTH_START_URL as string | undefined) ?? '/oauth2/authorization/github'

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden="true">
      <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.88-1.54-3.88-1.54-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.4-5.27 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
    </svg>
  )
}

type Mode = 'login' | 'register'

export default function AuthPage() {
  useDocumentTitle('Welcome')
  const [params, setParams] = useSearchParams()
  const mode: Mode = params.get('mode') === 'register' ? 'register' : 'login'

  const changeMode = (next: Mode) => {
    const updated = new URLSearchParams(params)
    if (next === 'register') updated.set('mode', 'register')
    else updated.delete('mode')
    setParams(updated, { replace: true })
  }

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <div className="flex min-h-dvh flex-col px-5 py-6 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="GoodCrew home" className="inline-flex">
            <Logo size={27} />
          </Link>
          <Link to="/" className="inline-flex">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back home
            </Button>
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <div className="mb-7">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-primary-ink">
              <Sparkles className="size-3" aria-hidden="true" />
              {mode === 'login' ? 'Welcome back' : 'Join the crew'}
            </div>
            <h1 className="mt-3 text-[clamp(1.6rem,3vw,1.95rem)] font-extrabold tracking-[-0.03em] text-ink">
              {mode === 'login' ? 'Sign in to GoodCrew' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              {mode === 'login'
                ? 'Pick up where your crew left off.'
                : 'Real projects, real teams, and a crew score that grows with you.'}
            </p>
          </div>

          <ModeToggle mode={mode} onChange={changeMode} />

          <div className="mt-6">
            {mode === 'login' ? <LoginForm key="login" /> : <RegisterForm key="register" />}
          </div>

          <p className="mt-6 text-center text-[12px] text-muted">
            {mode === 'login' ? (
              <>
                New to GoodCrew?{' '}
                <button
                  type="button"
                  onClick={() => changeMode('register')}
                  className="font-bold text-primary transition hover:text-primary-hover"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => changeMode('login')}
                  className="font-bold text-primary transition hover:text-primary-hover"
                >
                  Log in
                </button>
              </>
            )}
          </p>

          <p className="mt-8 text-center text-[11px] leading-relaxed text-faint">
            By continuing you agree to keep your crew respectful and your commits honest.
          </p>
        </div>
      </div>

      <AuthVisual />
    </div>
  )
}

function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const reduced = useReducedMotion()

  return (
    <div
      role="tablist"
      aria-label="Authentication mode"
      className="grid grid-cols-2 rounded-xl bg-surface-muted p-1 ring-1 ring-line"
    >
      {(
        [
          { id: 'login', label: 'Log in' },
          { id: 'register', label: 'Sign up' },
        ] as const
      ).map((item) => {
        const active = item.id === mode
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative rounded-lg px-3 py-2 text-[13px] font-bold transition',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId="auth-mode"
                className="absolute inset-0 rounded-lg bg-surface shadow-soft ring-1 ring-line"
                transition={
                  reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }
                }
              />
            )}
            <span className="relative">{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-danger/15 bg-danger-soft/70 px-3.5 py-3 text-danger"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="text-[12px] font-semibold leading-relaxed">{message}</p>
    </div>
  )
}

function PasswordInput({
  id,
  invalid,
  registration,
  autoComplete,
  placeholder,
}: {
  id: string
  invalid: boolean
  registration: UseFormRegisterReturn
  autoComplete: string
  placeholder: string
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? 'text' : 'password'}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        className="pr-10"
        {...registration}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-btn text-muted transition hover:text-ink"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
      </button>
    </div>
  )
}

function useAuthSubmit() {
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const destination = () => {
    const next = params.get('next')
    return next && next.startsWith('/') ? next : '/app/dashboard'
  }

  const run = async (
    action: () => Promise<{ name: string }>,
    setError: (name: string, error: { message: string }) => void,
  ) => {
    setSubmitting(true)
    setServerError(null)

    try {
      const user = await action()
      toast.success(`Welcome, ${user.name.split(' ')[0]}`, {
        description: 'Your crew is waiting.',
      })
      navigate(destination(), { replace: true })
    } catch (error) {
      const fieldErrors = getFieldErrors(error)
      for (const [field, message] of Object.entries(fieldErrors)) {
        setError(field, { message })
      }
      setServerError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return { login, register, submitting, serverError, run }
}

function LoginForm() {
  const { login, submitting, serverError, run } = useAuthSubmit()
  const [params] = useSearchParams()
  const oauthError = params.get('error')
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) =>
        run(
          () => login(values),
          (name, error) => setError(name as keyof LoginValues, error),
        ),
      )}
      className="flex flex-col gap-4"
    >
      {serverError && <ErrorBanner message={serverError} />}
      {oauthError && !serverError && (
        <ErrorBanner message={oauthErrorMessage(oauthError) ?? genericOAuthErrorMessage} />
      )}

      <Field label="Email address" htmlFor="email" error={errors.email?.message} required>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint"
            aria-hidden="true"
          />
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            className="pl-9"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'email-error' : undefined}
            {...register('email')}
          />
        </div>
      </Field>

      <Field label="Password" htmlFor="password" error={errors.password?.message} required>
        <PasswordInput
          id="password"
          invalid={Boolean(errors.password)}
          autoComplete="current-password"
          placeholder="Your password"
          registration={register('password')}
        />
      </Field>

      <Button type="submit" size="lg" fullWidth loading={submitting} className="mt-2">
        Log in
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>

      <div className="flex items-center gap-3 text-[10.5px] font-bold uppercase tracking-[0.14em] text-faint">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        or
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>

      <Button
        type="button"
        variant="secondary"
        size="lg"
        fullWidth
        onClick={() => window.location.assign(OAUTH_START_URL)}
      >
        <GitHubMark />
        Continue with GitHub      </Button>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-faint">
        <LockKeyhole className="size-3" aria-hidden="true" />
        Secured with JWT access and refresh tokens
      </div>
    </form>
  )
}

function RegisterForm() {
  const { register, submitting, serverError, run } = useAuthSubmit()
  const {
    register: field,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  })

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) =>
        run(
          () => register(values),
          (name, error) => setError(name as keyof RegisterValues, error),
        ),
      )}
      className="flex flex-col gap-4"
    >
      {serverError && <ErrorBanner message={serverError} />}

      <Field label="Full name" htmlFor="name" error={errors.name?.message} required>
        <div className="relative">
          <UserRound
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint"
            aria-hidden="true"
          />
          <Input
            id="name"
            placeholder="Ryan Carter"
            autoComplete="name"
            className="pl-9"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'name-error' : undefined}
            {...field('name')}
          />
        </div>
      </Field>

      <Field label="Email address" htmlFor="email" error={errors.email?.message} required>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint"
            aria-hidden="true"
          />
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            className="pl-9"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'email-error' : undefined}
            {...field('email')}
          />
        </div>
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={errors.password?.message}
        hint={!errors.password ? '8–72 characters. Pick something you can remember.' : undefined}
        required
      >
        <PasswordInput
          id="password"
          invalid={Boolean(errors.password)}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          registration={field('password')}
        />
      </Field>

      <Button type="submit" size="lg" fullWidth loading={submitting} className="mt-2">
        Create account
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>

      <div className="flex items-center justify-center gap-1.5 text-[11px] text-faint">
        <LockKeyhole className="size-3" aria-hidden="true" />
        Your password is hashed with BCrypt on the server
      </div>
    </form>
  )
}

function AuthVisual() {
  const reduced = useReducedMotion()

  return (
    <div className="relative hidden overflow-hidden bg-gradient-to-br from-lavender-50 via-lavender-100 to-lavender-200 lg:block">
      <div className="cc-dotted absolute inset-0 opacity-60" />
      <div className="absolute -right-20 top-10 size-[380px] rounded-full bg-primary/15 blur-[100px]" />
      <div className="absolute -bottom-24 -left-16 size-[340px] rounded-full bg-accent-pink/15 blur-[110px]" />

      <img
        src="/brand/logo-icon.svg"
        alt=""
        aria-hidden="true"
        className="absolute -right-10 top-24 w-64 rotate-6 opacity-[0.06]"
      />

      <div className="relative flex h-full flex-col justify-center px-12 xl:px-20">
        <div className="max-w-md">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
            GoodCrew
          </p>
          <h2 className="mt-3 text-[clamp(1.9rem,3.2vw,2.6rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-ink">
            Your skills.
            <br />
            <span className="cc-text-gradient">Real opportunities.</span>
          </h2>
          <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-muted">
            Join crews, take a role, and ship work you can point to. Your progress is tracked across
            every project you build.
          </p>
        </div>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 24, rotate: -1 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-10 max-w-md"
        >
          <div className="rounded-2xl border border-white/70 bg-white/85 p-5 shadow-pop backdrop-blur">
            <div className="flex items-center gap-3.5">
              <ProgressRing value={64} size={58} strokeWidth={5}>
                <span className="text-[12px] font-extrabold text-primary-ink">4</span>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  Level 4 · Architect
                </p>
                <p className="text-[13px] font-bold text-ink">1,240 crew score</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary-soft">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: '64%' }}
                    transition={{ duration: 0.9, delay: 0.6 }}
                    className="h-full rounded-full bg-primary"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-primary-softer/80 px-3.5 py-3">
              <AvatarStack
                names={['Ahmed Hassan', 'Sarah Kim', 'Omar Ali', 'Mariam Ali']}
                size="sm"
              />
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-primary-ink">
                <Flame className="size-3" aria-hidden="true" />7 day streak
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-2.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-warning-soft text-warning">
                <Trophy className="size-4" aria-hidden="true" />
              </span>
              <div className="flex-1">
                <p className="text-[11.5px] font-bold text-ink">Founding Lead</p>
                <p className="text-[10px] text-muted">Achievement unlocked</p>
              </div>
              <Check className="size-4 text-success" aria-hidden="true" />
            </div>
          </div>

          <p className="mt-5 text-center text-[10.5px] font-semibold text-muted/80">
            Real projects · Teams of five · Seven roles
          </p>
        </motion.div>
      </div>
    </div>
  )
}
