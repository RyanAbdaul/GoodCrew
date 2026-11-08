import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { removalApi } from '../endpoints/removal'
import { qk } from '../keys'

export function useRemovalRequests(workspaceId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: qk.removals(workspaceId ?? ''),
    queryFn: ({ signal }) => removalApi.list(workspaceId as string, signal),
    enabled: Boolean(workspaceId) && enabled,
    staleTime: 10_000,
  })
}

export function useRequestRemoval(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (targetUserId: string) => removalApi.request(workspaceId, targetUserId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.removals(workspaceId) })
    },
  })
}

export function useApproveRemoval(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (requestId: string) => removalApi.approve(workspaceId, requestId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.removals(workspaceId) })
      void queryClient.invalidateQueries({ queryKey: qk.workspace(workspaceId) })
    },
  })
}

export function useRejectRemoval(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (requestId: string) => removalApi.reject(workspaceId, requestId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.removals(workspaceId) })
    },
  })
}
