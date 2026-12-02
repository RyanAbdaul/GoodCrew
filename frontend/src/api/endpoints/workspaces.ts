import { apiRequest, buildQuery } from '../client'
import type {
  AddMemberInput,
  CreateWorkspaceInput,
  ExploreWorkspacesParams,
  ListWorkspacesParams,
  PageResponse,
  TransferOwnershipInput,
  UpdateMemberRoleInput,
  UpdateWorkspaceInput,
  WorkspaceMemberResponse,
  WorkspaceResponse,
  WorkspaceSummaryResponse,
} from '../types'

export const workspacesApi = {
  list(params: ListWorkspacesParams = {}, signal?: AbortSignal) {
    return apiRequest<PageResponse<WorkspaceSummaryResponse>>(
      `/workspaces${buildQuery({
        status: params.status,
        page: params.page ?? 0,
        size: params.size ?? 20,
      })}`,
      { signal },
    )
  },

  explore(params: ExploreWorkspacesParams = {}, signal?: AbortSignal) {
    return apiRequest<PageResponse<WorkspaceSummaryResponse>>(
      `/workspaces/explore${buildQuery({
        status: params.status,
        page: params.page ?? 0,
        size: params.size ?? 9,
      })}`,
      { signal },
    )
  },

  get(workspaceId: string, signal?: AbortSignal) {
    return apiRequest<WorkspaceResponse>(`/workspaces/${workspaceId}`, { signal })
  },

  create(input: CreateWorkspaceInput) {
    return apiRequest<WorkspaceResponse>('/workspaces', { method: 'POST', body: input })
  },

  update(workspaceId: string, input: UpdateWorkspaceInput) {
    return apiRequest<WorkspaceResponse>(`/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: input,
    })
  },

  remove(workspaceId: string) {
    return apiRequest<void>(`/workspaces/${workspaceId}`, { method: 'DELETE' })
  },

  transferOwnership(workspaceId: string, input: TransferOwnershipInput) {
    return apiRequest<WorkspaceResponse>(`/workspaces/${workspaceId}/owner`, {
      method: 'PUT',
      body: input,
    })
  },

  recordActivity(workspaceId: string) {
    return apiRequest<void>(`/workspaces/${workspaceId}/activity`, { method: 'POST' })
  },

  listMembers(workspaceId: string, signal?: AbortSignal) {
    return apiRequest<WorkspaceMemberResponse[]>(`/workspaces/${workspaceId}/members`, { signal })
  },

  addMember(workspaceId: string, input: AddMemberInput) {
    return apiRequest<WorkspaceMemberResponse>(`/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: input,
    })
  },

  updateMemberRole(workspaceId: string, userId: string, input: UpdateMemberRoleInput) {
    return apiRequest<WorkspaceMemberResponse>(`/workspaces/${workspaceId}/members/${userId}`, {
      method: 'PATCH',
      body: input,
    })
  },

  removeMember(workspaceId: string, userId: string) {
    return apiRequest<void>(`/workspaces/${workspaceId}/members/${userId}`, {
      method: 'DELETE',
    })
  },
}
