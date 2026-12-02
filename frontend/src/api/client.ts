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
        ? 'The GoodCrew API ran into a problem. Please try again.'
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

async function requestResponse(
  path: string,
  options: RequestOptions,
  accept: string,
): Promise<Response> {
  const { method = 'GET', body, auth = true, signal, retryOnUnauthorized = true } = options
  const headers = new Headers({ Accept: accept })
  const isMultipart = body instanceof FormData

  if (body !== undefined && !isMultipart) {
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
      body: body === undefined ? undefined : isMultipart ? body : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'Cannot reach the GoodCrew API. Make sure the backend is running.')
  }

  if (response.status === 401 && auth && retryOnUnauthorized) {
    const restored = await ensureRefreshed()
    if (restored) {
      return requestResponse(path, { ...options, retryOnUnauthorized: false }, accept)
    }
    throw new ApiError(401, 'Your session has expired. Please sign in again.')
  }

  if (!response.ok) throw await parseApiError(response)
  return response
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await requestResponse(path, options, 'application/json')

  if (response.status === 204) return undefined as T

  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** For endpoints that return plain text (for example, the Crew AI chat). */
export async function apiTextRequest(path: string, options: RequestOptions = {}): Promise<string> {
  const response = await requestResponse(path, options, 'text/plain')
  return response.text()
}

export interface ApiBlobResponse {
  blob: Blob
  contentType: string | null
  fileName: string | null
}

function responseFileName(disposition: string | null): string | null {
  if (!disposition) return null

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1]
  if (encoded) {
    try {
      return decodeURIComponent(encoded)
    } catch {
      // Fall through to the regular filename parameter.
    }
  }

  const match = /filename="([^"]+)"|filename=([^;]+)/i.exec(disposition)
  return (match?.[1] ?? match?.[2])?.trim() || null
}

export async function apiBlobRequest(
  path: string,
  options: RequestOptions = {},
): Promise<ApiBlobResponse> {
  const response = await requestResponse(path, options, '*/*')
  const blob = await response.blob()

  return {
    blob,
    contentType: response.headers.get('Content-Type') || blob.type || null,
    fileName: responseFileName(response.headers.get('Content-Disposition')),
  }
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
