import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, configureSessionHandlers, ensureRefreshed, parseApiError } from './client'
import { tokenStore } from '@/auth/tokenStore'

afterEach(() => {
  configureSessionHandlers({ refresh: null, onExpired: null })
  tokenStore.clear()
  vi.restoreAllMocks()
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
