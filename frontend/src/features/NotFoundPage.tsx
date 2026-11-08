import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { useAuth } from '@/auth/AuthProvider'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/ui/Logo'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

export default function NotFoundPage() {
  useDocumentTitle('Page not found')
  const { isAuthenticated } = useAuth()

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-6 text-center">
      <div className="cc-grid-fade pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative flex flex-col items-center">
        <Logo size={34} />
        <p className="mt-10 text-[clamp(4rem,14vw,7rem)] font-extrabold leading-none tracking-[-0.06em] text-primary/15">
          404
        </p>
        <h1 className="-mt-4 text-[22px] font-extrabold tracking-[-0.02em] text-ink sm:text-2xl">
          This page slipped out of the crew.
        </h1>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-muted">
          The link may be outdated, or the project may have been removed. Let&apos;s get you back to
          solid ground.
        </p>
        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
          <Link to={isAuthenticated ? '/app/dashboard' : '/'}>
            <Button size="lg" fullWidth>
              <Compass className="size-4" aria-hidden="true" />
              {isAuthenticated ? 'Back to dashboard' : 'Back home'}
            </Button>
          </Link>
          {isAuthenticated && (
            <Link to="/app/projects">
              <Button size="lg" variant="secondary" fullWidth>
                <ArrowLeft className="size-4" aria-hidden="true" />
                View projects
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
