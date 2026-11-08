import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import { BootSplash } from '@/components/ui/Spinner'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <BootSplash />

  if (status === 'anonymous') {
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/auth?next=${encodeURIComponent(next)}`} replace />
  }

  return <>{children}</>
}

export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <BootSplash />

  if (status === 'authenticated') {
    const params = new URLSearchParams(location.search)
    const next = params.get('next')
    const destination =
      next && next.startsWith('/') && !next.startsWith('//') ? next : '/app/dashboard'
    return <Navigate to={destination} replace />
  }

  return <>{children}</>
}
