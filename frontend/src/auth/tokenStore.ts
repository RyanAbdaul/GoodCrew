import type { AuthResponse } from '@/api/types'

const REFRESH_TOKEN_KEY = 'codecrew.refresh-token'

/**
 * Access token lives in memory only (short-lived, 15 min).
 * The refresh token is persisted so a reload can silently restore the session.
 * This mirrors the backend: no cookies, CORS credentials disabled.
 */
let accessToken: string | null = null
let expiresAt: number | null = null

function readRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

function persistRefreshToken(token: string | null) {
  try {
    if (token) {
      window.localStorage.setItem(REFRESH_TOKEN_KEY, token)
    } else {
      window.localStorage.removeItem(REFRESH_TOKEN_KEY)
    }
  } catch {
    // Storage can be unavailable (private mode, blocked cookies). Session still works
    // in memory for this tab; a reload will require signing in again.
  }
}

export const tokenStore = {
  getAccess(): string | null {
    return accessToken
  },

  getRefresh(): string | null {
    return readRefreshToken()
  },

  getExpiresAt(): number | null {
    return expiresAt
  },

  hasRefreshToken(): boolean {
    return Boolean(readRefreshToken())
  },

  setSession(session: Pick<AuthResponse, 'accessToken' | 'refreshToken' | 'expiresIn'>) {
    accessToken = session.accessToken
    expiresAt = Date.now() + session.expiresIn * 1000
    persistRefreshToken(session.refreshToken)
  },

  updateAccess(accessTokenValue: string, expiresIn: number) {
    accessToken = accessTokenValue
    expiresAt = Date.now() + expiresIn * 1000
  },

  clear() {
    accessToken = null
    expiresAt = null
    persistRefreshToken(null)
  },
}
