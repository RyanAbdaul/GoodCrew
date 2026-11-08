import { apiRequest, buildQuery } from '../client'
import type {
  ChatMessageResponse,
  ListMessagesParams,
  PageResponse,
  UpdateMessageInput,
} from '../types'

export const chatApi = {
  list(workspaceId: string, params: ListMessagesParams = {}, signal?: AbortSignal) {
    return apiRequest<PageResponse<ChatMessageResponse>>(
      `/workspaces/${workspaceId}/messages${buildQuery({
        page: params.page ?? 0,
        size: params.size ?? 50,
      })}`,
      { signal },
    )
  },

  update(workspaceId: string, messageId: string, input: UpdateMessageInput) {
    return apiRequest<ChatMessageResponse>(`/workspaces/${workspaceId}/messages/${messageId}`, {
      method: 'PATCH',
      body: input,
    })
  },

  remove(workspaceId: string, messageId: string) {
    return apiRequest<void>(`/workspaces/${workspaceId}/messages/${messageId}`, {
      method: 'DELETE',
    })
  },
}
