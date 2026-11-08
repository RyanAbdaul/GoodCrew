import { useQueries } from '@tanstack/react-query'
import { workspacesApi } from '@/api/endpoints/workspaces'
import { qk } from '@/api/keys'
import type { WorkspaceResponse } from '@/api/types'
import { useWorkspaces } from '@/api/queries/workspaces'
import { useAuth } from '@/auth/AuthProvider'
import { buildCrewProgress } from '@/lib/gamification'
import { readStreak } from '@/lib/streak'

const MAX_DETAIL_FETCH = 12

export function useCrewProgress() {
  const { user } = useAuth()
  const listQuery = useWorkspaces({ page: 0, size: 100 })
  const workspaces = listQuery.data?.content ?? []

  const detailQueries = useQueries({
    queries: workspaces.slice(0, MAX_DETAIL_FETCH).map((workspace) => ({
      queryKey: qk.workspace(workspace.id),
      queryFn: () => workspacesApi.get(workspace.id),
      staleTime: 30_000,
    })),
  })

  const details: WorkspaceResponse[] = detailQueries
    .map((query) => query.data)
    .filter((detail): detail is WorkspaceResponse => Boolean(detail))

  const progress = buildCrewProgress({
    workspaces,
    details,
    userId: user?.id ?? '',
    streak: readStreak(),
  })

  const detailsLoading =
    workspaces.length > 0 && details.length < Math.min(workspaces.length, MAX_DETAIL_FETCH)

  return {
    progress,
    workspaces,
    details,
    isLoading: listQuery.isLoading,
    isDetailsLoading: detailsLoading,
    isError: listQuery.isError,
    error: listQuery.error,
    refetch: listQuery.refetch,
  }
}
