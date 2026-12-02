import { apiBlobRequest, apiRequest, buildQuery } from '../client'
import type { ApplicationResponse, ListApplicationsParams, UpdateApplicationInput } from '../types'

export const applicationsApi = {
  listMine(params: ListApplicationsParams = {}, signal?: AbortSignal) {
    return apiRequest<ApplicationResponse[]>(
      `/applications${buildQuery({ status: params.status })}`,
      { signal },
    )
  },

  listForWorkspace(workspaceId: string, params: ListApplicationsParams = {}, signal?: AbortSignal) {
    return apiRequest<ApplicationResponse[]>(
      `/applications/workspaces/${workspaceId}${buildQuery({ status: params.status })}`,
      { signal },
    )
  },

  viewCv(applicationId: string, signal?: AbortSignal) {
    return apiBlobRequest(`/applications/${applicationId}`, { signal })
  },

  apply(workspaceId: string, cv: File) {
    const body = new FormData()
    body.append('cv', cv)

    return apiRequest<void>(`/applications/workspaces/${workspaceId}`, {
      method: 'POST',
      body,
    })
  },

  update(input: UpdateApplicationInput) {
    const body = new FormData()
    body.append('applicationId', input.applicationId)
    body.append('cv', input.cv)

    return apiRequest<void>('/applications', { method: 'PATCH', body })
  },

  remove(applicationId: string) {
    return apiRequest<void>(`/applications/${applicationId}`, { method: 'DELETE' })
  },
}
