import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { workspacesApi } from '../endpoints/workspaces'
import { qk } from '../keys'
import type {
  AddMemberInput,
  CreateWorkspaceInput,
  ExploreWorkspacesParams,
  ListWorkspacesParams,
  TransferOwnershipInput,
  UpdateMemberRoleInput,
  UpdateWorkspaceInput,
} from '../types'

export function useWorkspaces(params: ListWorkspacesParams = {}) {
  return useQuery({
    queryKey: qk.workspaces(params),
    queryFn: ({ signal }) => workspacesApi.list(params, signal),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
}

export function useExploreWorkspaces(params: ExploreWorkspacesParams = {}) {
  return useQuery({
    queryKey: qk.exploreWorkspaces(params),
    queryFn: ({ signal }) => workspacesApi.explore(params, signal),
    placeholderData: keepPreviousData,
    staleTime: 20_000,
  })
}

export function useWorkspace(workspaceId: string | undefined) {
  return useQuery({
    queryKey: qk.workspace(workspaceId ?? ''),
    queryFn: ({ signal }) => workspacesApi.get(workspaceId as string, signal),
    enabled: Boolean(workspaceId),
    staleTime: 20_000,
  })
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateWorkspaceInput) => workspacesApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workspacesRoot })
    },
  })
}

export function useUpdateWorkspace(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateWorkspaceInput) => workspacesApi.update(workspaceId, input),
    onSuccess: (workspace) => {
      queryClient.setQueryData(qk.workspace(workspaceId), workspace)
      void queryClient.invalidateQueries({ queryKey: qk.workspacesRoot })
    },
  })
}

export function useDeleteWorkspace(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => workspacesApi.remove(workspaceId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: qk.workspace(workspaceId) })
      void queryClient.invalidateQueries({ queryKey: qk.workspacesRoot })
    },
  })
}

export function useTransferOwnership(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: TransferOwnershipInput) =>
      workspacesApi.transferOwnership(workspaceId, input),
    onSuccess: (workspace) => {
      queryClient.setQueryData(qk.workspace(workspaceId), workspace)
    },
  })
}

export function useRecordActivity(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => workspacesApi.recordActivity(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workspace(workspaceId) })
      void queryClient.invalidateQueries({ queryKey: qk.workspacesRoot })
    },
  })
}

export function useAddMember(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: AddMemberInput) => workspacesApi.addMember(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workspace(workspaceId) })
    },
  })
}

export function useUpdateMemberRole(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: UpdateMemberRoleInput }) =>
      workspacesApi.updateMemberRole(workspaceId, userId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workspace(workspaceId) })
    },
  })
}

export function useRemoveMember(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (userId: string) => workspacesApi.removeMember(workspaceId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.workspace(workspaceId) })
    },
  })
}
