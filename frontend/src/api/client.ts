import { tokenStore } from '@/auth/tokenStore'
import type { ApiErrorBody } from './types'

const BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? '/api/v1'

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>
  readonly path?: string

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
    path?: string,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
    this.path = path
  }

  get isNetworkError() {
    return this.status === 0
  }
}

type RefreshHandler = () => Promise<boolean>
type ExpiredHandler = () => void

let refreshHandler: RefreshHandler | null = null
let expiredHandler: ExpiredHandler | null = null
let inFlightRefresh: Promise<boolean> | null = null

export function configureSessionHandlers(handlers: {
  refresh?: RefreshHandler | null
  onExpired?: ExpiredHandler | null
}) {
  if ('refresh' in handlers) refreshHandler = handlers.refresh ?? null
  if ('onExpired' in handlers) expiredHandler = handlers.onExpired ?? null
}

async function refreshOnce(): Promise<boolean> {
  if (!refreshHandler) return false

  const result = await refreshHandler().catch(() => false)

  if (!result) {
    tokenStore.clear()
    expiredHandler?.()
  }

  return result
}

/** Single-flight refresh: every 401 waits on the same promise. */
export function ensureRefreshed(): Promise<boolean> {
  if (!inFlightRefresh) {
    inFlightRefresh = refreshOnce().finally(() => {
      inFlightRefresh = null
    })
  }
  return inFlightRefresh
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean
  signal?: AbortSignal
  retryOnUnauthorized?: boolean
}

function statusFallback(status: number): string {
  switch (status) {
    case 400:
      return 'That request could not be processed.'
    case 401:
      return 'Your session has expired. Please sign in again.'
    case 403:
      return 'You do not have permission to do that.'
    case 404:
      return 'We could not find what you were looking for.'
    case 409:
      return 'That action conflicts with the current state.'
    case 429:
      return 'Too many requests. Take a breath and try again.'
    default:
      return status >= 500
        ? 'The Code Crew API ran into a problem. Please try again.'
        : 'Something went wrong.'
  }
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let payload: Partial<ApiErrorBody> | null = null

  try {
    payload = (await response.json()) as Partial<ApiErrorBody>
  } catch {
    payload = null
  }

  return new ApiError(
    response.status,
    payload?.message?.trim() || statusFallback(response.status),
    payload?.fieldErrors ?? {},
    payload?.path,
  )
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal, retryOnUnauthorized = true } = options

  const headers = new Headers({ Accept: 'application/json' })

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  if (auth) {
    const token = tokenStore.getAccess()
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'Cannot reach the Code Crew API. Make sure the backend is running.')
  }

  if (response.status === 401 && auth && retryOnUnauthorized) {
    const restored = await ensureRefreshed()
    if (restored) {
      return apiRequest<T>(path, { ...options, retryOnUnauthorized: false })
    }
    throw new ApiError(401, 'Your session has expired. Please sign in again.')
  }

  if (!response.ok) {
    throw await parseApiError(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }

  const query = search.toString()
  return query ? `?${query}` : ''
}
