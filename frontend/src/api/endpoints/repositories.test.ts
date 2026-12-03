import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../client'
import { repositoriesApi } from './repositories'

vi.mock('../client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../client')>()
  return { ...actual, apiRequest: vi.fn() }
})

const request = vi.mocked(apiRequest)

beforeEach(() => {
  request.mockClear()
})

describe('repositoriesApi', () => {
  it('reads the linked repository', () => {
    const signal = new AbortController().signal

    repositoriesApi.get('workspace-1', signal)

    expect(request).toHaveBeenCalledWith('/workspaces/workspace-1/repository', { signal })
  })

  it('returns null, not undefined, when no repository is linked (204)', async () => {
    // Regression: TanStack Query treats `undefined` data as an error ("data is undefined"),
    // which broke the Repository tab for every project without a linked repository.
    request.mockResolvedValueOnce(undefined)

    await expect(repositoriesApi.get('workspace-1')).resolves.toBeNull()
  })

  it('links a repository by URL', () => {
    repositoriesApi.link('workspace-1', 'https://github.com/owner/repo')

    expect(request).toHaveBeenCalledWith('/workspaces/workspace-1/repository', {
      method: 'PUT',
      body: { url: 'https://github.com/owner/repo' },
    })
  })

  it('unlinks the repository', () => {
    repositoriesApi.unlink('workspace-1')

    expect(request).toHaveBeenCalledWith('/workspaces/workspace-1/repository', {
      method: 'DELETE',
    })
  })

  it('lists the root directory without a path query', () => {
    repositoriesApi.tree('workspace-1')

    expect(request).toHaveBeenCalledWith('/workspaces/workspace-1/repository/tree', {
      signal: undefined,
    })
  })

  it('encodes the directory path when browsing', () => {
    repositoriesApi.tree('workspace-1', 'src/components')

    expect(request).toHaveBeenCalledWith(
      '/workspaces/workspace-1/repository/tree?path=src%2Fcomponents',
      { signal: undefined },
    )
  })

  it('reads a file by path', () => {
    repositoriesApi.file('workspace-1', 'src/App.tsx')

    expect(request).toHaveBeenCalledWith(
      '/workspaces/workspace-1/repository/file?path=src%2FApp.tsx',
      { signal: undefined },
    )
  })

  it('replaces the pinned AI context files', () => {
    repositoriesApi.updateAiContext('workspace-1', ['README.md', 'src/App.tsx'])

    expect(request).toHaveBeenCalledWith('/workspaces/workspace-1/repository/ai-context', {
      method: 'PUT',
      body: { paths: ['README.md', 'src/App.tsx'] },
    })
  })
})
