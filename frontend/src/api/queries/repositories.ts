import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../keys'
import { repositoriesApi } from '../endpoints/repositories'

export function useRepository(workspaceId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: qk.repository(workspaceId ?? ''),
    queryFn: ({ signal }) => repositoriesApi.get(workspaceId!, signal),
    enabled: Boolean(workspaceId) && enabled,
    staleTime: 30_000,
    retry: false,
  })
}

export function useRepositoryTree(
  workspaceId: string | undefined,
  path: string,
  enabled = true,
) {
  return useQuery({
    queryKey: qk.repositoryTree(workspaceId ?? '', path),
    queryFn: ({ signal }) => repositoriesApi.tree(workspaceId!, path, signal),
    enabled: Boolean(workspaceId) && enabled,
    staleTime: 30_000,
  })
}

export function useRepositoryFile(
  workspaceId: string | undefined,
  path: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: qk.repositoryFile(workspaceId ?? '', path ?? ''),
    queryFn: ({ signal }) => repositoriesApi.file(workspaceId!, path!, signal),
    enabled: Boolean(workspaceId) && Boolean(path) && enabled,
    staleTime: 60_000,
    retry: false,
  })
}

export function useAiContext(workspaceId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: qk.aiContext(workspaceId ?? ''),
    queryFn: ({ signal }) => repositoriesApi.aiContext(workspaceId!, signal),
    enabled: Boolean(workspaceId) && enabled,
    staleTime: 30_000,
    retry: false,
  })
}

export function useLinkRepository(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (url: string) => repositoriesApi.link(workspaceId, url),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.repositoryRoot(workspaceId) })
    },
  })
}

export function useUnlinkRepository(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => repositoriesApi.unlink(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.repositoryRoot(workspaceId) })
    },
  })
}

export function useUpdateAiContext(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (paths: string[]) => repositoriesApi.updateAiContext(workspaceId, paths),
    onSuccess: (context) => {
      queryClient.setQueryData(qk.aiContext(workspaceId), context)
    },
  })
}
