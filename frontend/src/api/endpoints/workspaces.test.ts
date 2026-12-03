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
  it('queries discoverable workspaces by status', () => {
    const signal = new AbortController().signal

    workspacesApi.explore({ status: 'ACTIVE' }, signal)

    expect(request).toHaveBeenCalledWith('/workspaces/explore?status=ACTIVE', {
      signal,
    })
  })

  it('sends no paging params because the backend returns a plain list', () => {
    workspacesApi.explore()

    expect(request).toHaveBeenCalledWith('/workspaces/explore', {
      signal: undefined,
    })
  })
})
