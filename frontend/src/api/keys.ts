import type { ListWorkspacesParams } from './types'

export const qk = {
  me: ['me'] as const,
  workspacesRoot: ['workspaces'] as const,
  workspaces: (params: ListWorkspacesParams) => ['workspaces', params] as const,
  workspaceRoot: ['workspace'] as const,
  workspace: (workspaceId: string) => ['workspace', workspaceId] as const,
  removals: (workspaceId: string) => ['workspace', workspaceId, 'removal-requests'] as const,
  messages: (workspaceId: string) => ['workspace', workspaceId, 'messages'] as const,
}
