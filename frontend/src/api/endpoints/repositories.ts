import { apiRequest, buildQuery } from '../client'
import type {
  AiContextResponse,
  RepositoryFileResponse,
  RepositoryResponse,
  RepositoryTreeResponse,
} from '../types'

export const repositoriesApi = {
  /** The linked repository, or `null` when nothing is linked (the backend answers 204). */
  async get(workspaceId: string, signal?: AbortSignal): Promise<RepositoryResponse | null> {
    // TanStack Query rejects `undefined` as data, so "no repository" must be `null`.
    const repository = await apiRequest<RepositoryResponse | undefined>(
      `/workspaces/${workspaceId}/repository`,
      { signal },
    )
    return repository ?? null
  },

  link(workspaceId: string, url: string) {
    return apiRequest<RepositoryResponse>(`/workspaces/${workspaceId}/repository`, {
      method: 'PUT',
      body: { url },
    })
  },

  unlink(workspaceId: string) {
    return apiRequest<void>(`/workspaces/${workspaceId}/repository`, { method: 'DELETE' })
  },

  tree(workspaceId: string, path = '', signal?: AbortSignal) {
    return apiRequest<RepositoryTreeResponse>(
      `/workspaces/${workspaceId}/repository/tree${buildQuery({ path })}`,
      { signal },
    )
  },

  file(workspaceId: string, path: string, signal?: AbortSignal) {
    return apiRequest<RepositoryFileResponse>(
      `/workspaces/${workspaceId}/repository/file${buildQuery({ path })}`,
      { signal },
    )
  },

  aiContext(workspaceId: string, signal?: AbortSignal) {
    return apiRequest<AiContextResponse>(`/workspaces/${workspaceId}/repository/ai-context`, {
      signal,
    })
  },

  updateAiContext(workspaceId: string, paths: string[]) {
    return apiRequest<AiContextResponse>(`/workspaces/${workspaceId}/repository/ai-context`, {
      method: 'PUT',
      body: { paths },
    })
  },
}
