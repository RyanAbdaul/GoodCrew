import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  apiBlobRequest,
  apiRequest,
  apiTextRequest,
  configureSessionHandlers,
  ensureRefreshed,
  parseApiError,
} from './client'
import { tokenStore } from '@/auth/tokenStore'

afterEach(() => {
  configureSessionHandlers({ refresh: null, onExpired: null })
  tokenStore.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('parseApiError', () => {
  it('parses the backend ApiError shape', async () => {
    const response = new Response(
      JSON.stringify({
        status: 400,
        error: 'Bad Request',
        message: 'Request validation failed',
        path: '/api/v1/workspaces',
        fieldErrors: { title: 'title must not be blank' },
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    )

    const error = await parseApiError(response)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(400)
    expect(error.message).toBe('Request validation failed')
    expect(error.fieldErrors.title).toBe('title must not be blank')
    expect(error.path).toBe('/api/v1/workspaces')
  })

  it('falls back to a status message for non-JSON responses', async () => {
    const response = new Response('not json', { status: 409 })

    const error = await parseApiError(response)

    expect(error.status).toBe(409)
    expect(error.message).toBe('That action conflicts with the current state.')
  })
})

describe('apiRequest', () => {
  it('sends FormData unchanged and lets the browser set the multipart boundary', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    const body = new FormData()
    body.append('cv', new File(['cv'], 'cv.pdf', { type: 'application/pdf' }))

    await apiRequest<void>('/applications/workspaces/workspace-1', { method: 'POST', body })

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(init.body).toBe(body)
    expect(new Headers(init.headers).has('Content-Type')).toBe(false)
  })
})

describe('apiBlobRequest', () => {
  it('returns the binary CV and response metadata without parsing JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Blob(['pdf'], { type: 'application/pdf' }), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline; filename="ada-cv.pdf"',
        },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await apiBlobRequest('/applications/application-1')

    expect(result.contentType).toBe('application/pdf')
    expect(result.fileName).toBe('ada-cv.pdf')
    expect(result.blob.type).toBe('application/pdf')
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(new Headers(init.headers).get('Accept')).toBe('*/*')
  })
})

describe('apiTextRequest', () => {
  it('returns the body as plain text without parsing it as JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('Here is a plan.', {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await apiTextRequest('/ai/chat', {
      method: 'POST',
      body: { conversationId: 'workspace-1', userPrompt: 'Plan the sprint' },
    })

    expect(result).toBe('Here is a plan.')
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(new Headers(init.headers).get('Accept')).toBe('text/plain')
  })
})

describe('ensureRefreshed', () => {
  it('runs a single refresh for concurrent 401s', async () => {
    let calls = 0
    configureSessionHandlers({
      refresh: async () => {
        calls += 1
        await new Promise((resolve) => setTimeout(resolve, 5))
        return true
      },
    })

    const results = await Promise.all([ensureRefreshed(), ensureRefreshed(), ensureRefreshed()])

    expect(results).toEqual([true, true, true])
    expect(calls).toBe(1)
  })

  it('expires the session when refresh fails', async () => {
    const onExpired = vi.fn()
    configureSessionHandlers({
      refresh: async () => false,
      onExpired,
    })

    const result = await ensureRefreshed()

    expect(result).toBe(false)
    expect(onExpired).toHaveBeenCalledOnce()
  })
})
