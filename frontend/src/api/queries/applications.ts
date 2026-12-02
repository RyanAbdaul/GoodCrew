import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { applicationsApi } from '../endpoints/applications'
import { qk } from '../keys'
import type { ListApplicationsParams, UpdateApplicationInput } from '../types'

export function useApplications(params: ListApplicationsParams = {}) {
  return useQuery({
    queryKey: qk.applications(params),
    queryFn: ({ signal }) => applicationsApi.listMine(params, signal),
    staleTime: 20_000,
  })
}

function useInvalidateApplications() {
  const queryClient = useQueryClient()

  return () => void queryClient.invalidateQueries({ queryKey: qk.applicationsRoot })
}

export function useApplyForWorkspace() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ workspaceId, cv }: { workspaceId: string; cv: File }) =>
      applicationsApi.apply(workspaceId, cv),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.applicationsRoot })
      void queryClient.invalidateQueries({ queryKey: qk.exploreWorkspacesRoot })
    },
  })
}

export function useViewApplicationCv() {
  return useMutation({
    mutationFn: (applicationId: string) => applicationsApi.viewCv(applicationId),
  })
}

export function useUpdateApplication() {
  const invalidateApplications = useInvalidateApplications()

  return useMutation({
    mutationFn: (input: UpdateApplicationInput) => applicationsApi.update(input),
    onSuccess: invalidateApplications,
  })
}

export function useWithdrawApplication() {
  const invalidateApplications = useInvalidateApplications()

  return useMutation({
    mutationFn: (applicationId: string) => applicationsApi.remove(applicationId),
    onSuccess: invalidateApplications,
  })
}
