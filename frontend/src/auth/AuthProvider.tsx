import { useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { authApi } from '@/api/endpoints/auth'
import { configureSessionHandlers } from '@/api/client'
import { qk } from '@/api/keys'
import type { AuthResponse, LoginInput, RegisterInput, UserResponse } from '@/api/types'
import { tokenStore } from './tokenStore'

type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

interface AuthState {
  status: AuthStatus
  user: UserResponse | null
  version: number
}

interface AuthContextValue {
  status: AuthStatus
  user: UserResponse | null
  isAuthenticated: boolean
  login: (input: LoginInput) => Promise<UserResponse>
  loginWithOAuth: (code: string) => Promise<UserResponse>
  register: (input: RegisterInput) => Promise<UserResponse>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>({
    status: 'loading',
    user: null,
    version: 0,
  })
  const bootstrapAttempted = useRef(false)

  const applySession = useCallback(
    (payload: AuthResponse) => {
      tokenStore.setSession(payload)
      setState((current) => ({
        status: 'authenticated',
        user: payload.user,
        version: current.version + 1,
      }))
      queryClient.setQueryData(qk.me, payload.user)
    },
    [queryClient],
  )

  const logout = useCallback(() => {
    tokenStore.clear()
    setState((current) => ({ status: 'anonymous', user: null, version: current.version + 1 }))
    queryClient.clear()
  }, [queryClient])

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const refreshToken = tokenStore.getRefresh()
    if (!refreshToken) return false

    try {
      const payload = await authApi.refresh({ refreshToken })
      applySession(payload)
      return true
    } catch {
      tokenStore.clear()
      return false
    }
  }, [applySession])

  // Let the API client restore the session when an access token expires.
  useEffect(() => {
    configureSessionHandlers({
      refresh: refreshSession,
      onExpired: logout,
    })

    return () => {
      configureSessionHandlers({ refresh: null, onExpired: null })
    }
  }, [refreshSession, logout])

  // Bootstrap: silently exchange a stored refresh token for a fresh session.
  useEffect(() => {
    if (bootstrapAttempted.current) return
    bootstrapAttempted.current = true

    if (!tokenStore.hasRefreshToken()) {
      setState((current) => ({ ...current, status: 'anonymous', user: null }))
      return
    }

    // No cancellation guard: the provider lives for the whole app, and
    // StrictMode's mount/unmount/remount must not strand us on "loading".
    void refreshSession().then((restored) => {
      if (!restored) {
        setState((current) => ({ ...current, status: 'anonymous', user: null }))
      }
    })
  }, [refreshSession])

  // Refresh proactively shortly before the access token expires.
  useEffect(() => {
    if (state.status !== 'authenticated') return

    const expiresAt = tokenStore.getExpiresAt()
    if (!expiresAt) return

    const delay = Math.max(expiresAt - Date.now() - 60_000, 5_000)
    const timer = window.setTimeout(() => {
      void refreshSession()
    }, delay)

    return () => window.clearTimeout(timer)
  }, [state.status, state.version, refreshSession])

  // A sleeping tab can miss the timer; check when it wakes up.
  useEffect(() => {
    if (state.status !== 'authenticated') return

    const check = () => {
      if (document.visibilityState !== 'visible') return
      const expiresAt = tokenStore.getExpiresAt()
      if (!expiresAt || expiresAt - Date.now() < 60_000) {
        void refreshSession()
      }
    }

    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [state.status, state.version, refreshSession])

  const login = useCallback(
    async (input: LoginInput) => {
      const payload = await authApi.login(input)
      applySession(payload)
      return payload.user
    },
    [applySession],
  )

  const register = useCallback(
    async (input: RegisterInput) => {
      const payload = await authApi.register(input)
      applySession(payload)
      return payload.user
    },
    [applySession],
  )

  const loginWithOAuth = useCallback(
    async (code: string) => {
      const payload = await authApi.exchangeOAuth(code)
      applySession(payload)
      return payload.user
    },
    [applySession],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.user,
      isAuthenticated: state.status === 'authenticated',
      login,
      loginWithOAuth,
      register,
      logout,
    }),
    [state.status, state.user, login, loginWithOAuth, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return context
}
