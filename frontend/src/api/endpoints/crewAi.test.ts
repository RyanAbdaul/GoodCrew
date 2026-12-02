import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiTextRequest } from '../client'
import { crewAiApi } from './crewAi'

vi.mock('../client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../client')>()
  return { ...actual, apiTextRequest: vi.fn() }
})

const request = vi.mocked(apiTextRequest)

beforeEach(() => {
  request.mockClear()
})

describe('crewAiApi.chat', () => {
  it('sends the workspace id with the prompt', () => {
    crewAiApi.chat({
      workspaceId: 'workspace-1',
      conversationId: 'workspace-1',
      userPrompt: '  Plan the sprint  ',
    })

    expect(request).toHaveBeenCalledWith('/ai/chat', {
      method: 'POST',
      body: {
        workspaceId: 'workspace-1',
        conversationId: 'workspace-1',
        userPrompt: '  Plan the sprint  ',
      },
      signal: undefined,
    })
  })

  it('passes the abort signal through', () => {
    const signal = new AbortController().signal

    crewAiApi.chat(
      { workspaceId: 'workspace-2', conversationId: 'workspace-2:abc', userPrompt: 'Hello' },
      signal,
    )

    expect(request).toHaveBeenCalledWith('/ai/chat', {
      method: 'POST',
      body: { workspaceId: 'workspace-2', conversationId: 'workspace-2:abc', userPrompt: 'Hello' },
      signal,
    })
  })
})
