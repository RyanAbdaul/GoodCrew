import { apiRequest } from '../client'
import type { WorkspaceRemovalRequestResponse } from '../types'

export const removalApi = {
  list(workspaceId: string, signal?: AbortSignal) {
    return apiRequest<WorkspaceRemovalRequestResponse[]>(
      `/workspaces/${workspaceId}/removal-requests`,
      { signal },
    )
  },

  request(workspaceId: string, targetUserId: string) {
    return apiRequest<WorkspaceRemovalRequestResponse>(
      `/workspaces/${workspaceId}/members/${targetUserId}/removal-requests`,
      { method: 'POST' },
    )
  },

  approve(workspaceId: string, requestId: string) {
    return apiRequest<WorkspaceRemovalRequestResponse>(
      `/workspaces/${workspaceId}/removal-requests/${requestId}/approve`,
      { method: 'POST' },
    )
  },

  reject(workspaceId: string, requestId: string) {
    return apiRequest<WorkspaceRemovalRequestResponse>(
      `/workspaces/${workspaceId}/removal-requests/${requestId}/reject`,
      { method: 'POST' },
    )
  },
}
