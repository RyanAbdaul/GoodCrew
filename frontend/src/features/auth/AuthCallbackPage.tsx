import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { Logo } from '@/components/ui/Logo'
import { getErrorMessage } from '@/lib/errors'
import {
  genericOAuthErrorMessage,
  missingOAuthCodeMessage,
  oauthErrorMessage,
} from '@/lib/oauthErrors'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

export default function AuthCallbackPage() {
  useDocumentTitle('Signing in')
  const { loginWithOAuth } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const code = params.get('code')
  const [error, setError] = useState<string | null>(
    code
      ? null
      : params.get('error')
        ? (oauthErrorMessage(params.get('error')) ?? genericOAuthErrorMessage)
        : missingOAuthCodeMessage,
  )
  const started = useRef(false)

  useEffect(() => {
    if (!code || started.current) return
    started.current = true

    loginWithOAuth(code)
      .then(() => navigate('/app/dashboard', { replace: true }))
      .catch((cause) => setError(getErrorMessage(cause)))
  }, [code, loginWithOAuth, navigate])

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-canvas px-6">
      <Logo />
      {error ? (
        <div
          role="alert"
          className="w-full max-w-sm rounded-card border border-line bg-surface p-6 text-center shadow-soft"
        >
          <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertCircle className="size-5" aria-hidden="true" />
          </span>
          <h1 className="mt-3 text-base font-bold text-ink">Could not finish signing in</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{error}</p>
          <Link
            to="/auth"
            className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-primary hover:text-primary-hover"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to sign in
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 text-[13px] font-semibold text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Finishing GitHub sign-in…
        </div>
      )}
    </main>
  )
}
