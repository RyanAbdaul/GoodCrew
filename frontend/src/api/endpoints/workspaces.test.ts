import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../client'
import { workspacesApi } from './workspaces'

vi.mock('../client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../client')>()
  return { ...actual, apiRequest: vi.fn() }
})

const request = vi.mocked(apiRequest)

beforeEach(() => {
  request.mockClear()
})

describe('workspacesApi.explore', () => {
  it('queries discoverable workspaces with status and pagination', () => {
    const signal = new AbortController().signal

    workspacesApi.explore({ status: 'ACTIVE', page: 2, size: 9 }, signal)

    expect(request).toHaveBeenCalledWith('/workspaces/explore?status=ACTIVE&page=2&size=9', {
      signal,
    })
  })

  it('uses the explorer defaults without requesting closed or completed workspaces', () => {
    workspacesApi.explore()

    expect(request).toHaveBeenCalledWith('/workspaces/explore?page=0&size=9', {
      signal: undefined,
    })
  })
})
