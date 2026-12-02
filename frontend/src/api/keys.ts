import type {
  ExploreWorkspacesParams,
  ListApplicationsParams,
  ListWorkspacesParams,
} from './types'

export const qk = {
  me: ['me'] as const,
  workspacesRoot: ['workspaces'] as const,
  workspaces: (params: ListWorkspacesParams) => ['workspaces', params] as const,
  exploreWorkspacesRoot: ['workspaces', 'explore'] as const,
  exploreWorkspaces: (params: ExploreWorkspacesParams) =>
    ['workspaces', 'explore', params] as const,
  workspaceRoot: ['workspace'] as const,
  workspace: (workspaceId: string) => ['workspace', workspaceId] as const,
  applicationsRoot: ['applications'] as const,
  applications: (params: ListApplicationsParams) => ['applications', params] as const,
  removals: (workspaceId: string) => ['workspace', workspaceId, 'removal-requests'] as const,
  messages: (workspaceId: string) => ['workspace', workspaceId, 'messages'] as const,
  repositoryRoot: (workspaceId: string) => ['workspace', workspaceId, 'repository'] as const,
  repository: (workspaceId: string) => ['workspace', workspaceId, 'repository', 'link'] as const,
  repositoryTree: (workspaceId: string, path: string) =>
    ['workspace', workspaceId, 'repository', 'tree', path] as const,
  repositoryFile: (workspaceId: string, path: string) =>
    ['workspace', workspaceId, 'repository', 'file', path] as const,
  aiContext: (workspaceId: string) =>
    ['workspace', workspaceId, 'repository', 'ai-context'] as const,
}
