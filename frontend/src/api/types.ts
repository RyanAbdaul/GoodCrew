/**
 * Types mirror the backend DTO records exactly.
 * Source: backend/src/main/java/com/codecrew/app/dto
 * If a DTO changes, update this file in the same commit.
 */

export type AppRole = 'ROLE_USER' | 'ROLE_ADMIN'

export type WorkspaceStatus = 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CLOSED'

export type WorkspaceRole =
  | 'TEAM_LEAD'
  | 'FRONTEND_DEVELOPER'
  | 'BACKEND_DEVELOPER'
  | 'DATABASE_MANAGER'
  | 'DEVOPS_ENGINEER'
  | 'QA_ENGINEER'
  | 'OTHER'

export type RemovalRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export type RemovalDecision = 'APPROVED' | 'REJECTED'

export type ChatEventType = 'CREATED' | 'UPDATED' | 'DELETED'

export interface UserResponse {
  id: string
  name: string
  email: string
  roles: AppRole[]
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  refreshExpiresIn: number
  user: UserResponse
}

export interface WorkspaceSummaryResponse {
  id: string
  title: string
  description: string
  dueDate: string | null
  status: WorkspaceStatus
  createdAt: string
  updatedAt: string
}

export interface WorkspaceMemberResponse {
  userId: string
  name: string
  email: string
  role: WorkspaceRole
  joinedAt: string
}

export interface WorkspaceResponse {
  id: string
  title: string
  description: string
  dueDate: string | null
  ownerId: string
  lastActivityAt: string
  status: WorkspaceStatus
  createdAt: string
  updatedAt: string
  members: WorkspaceMemberResponse[]
}

export interface RemovalApprovalResponse {
  userId: string
  name: string
  decision: RemovalDecision
  decidedAt: string
}

export interface WorkspaceRemovalRequestResponse {
  id: string
  workspaceId: string
  targetUserId: string
  targetName: string
  requestedById: string
  requestedByName: string
  status: RemovalRequestStatus
  requiredApprovals: number
  approvalCount: number
  approvals: RemovalApprovalResponse[]
  createdAt: string
  resolvedAt: string | null
}

export interface ChatMessageResponse {
  messageId: string
  workspaceId: string
  message: string
  sentAt: string
  updatedAt: string
  sender: UserResponse
}

export interface ChatEventResponse {
  type: ChatEventType
  message: ChatMessageResponse
}

export interface ApplicationResponse {
  id: string
  workspaceId: string
  applicantId: string
  status: string
  createdAt: string
  updatedAt: string
  lastAppliedAt: string
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface ApiErrorBody {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
  fieldErrors?: Record<string, string>
}

/* ---------- Request payloads ---------- */

export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface RefreshTokenInput {
  refreshToken: string
}

export interface CreateWorkspaceInput {
  title: string
  description: string
  dueDate: string | null
}

export interface UpdateWorkspaceInput {
  title: string
  description: string
  dueDate: string | null
  status: WorkspaceStatus
}

export interface AddMemberInput {
  userId: string
  role: WorkspaceRole
}

export interface UpdateMemberRoleInput {
  role: WorkspaceRole
}

export interface TransferOwnershipInput {
  userId: string
}

export interface ListWorkspacesParams {
  status?: WorkspaceStatus
  page?: number
  size?: number
}

export interface ExploreWorkspacesParams {
  status?: 'PENDING' | 'ACTIVE'
  page?: number
  size?: number
}

export interface ListMessagesParams {
  page?: number
  size?: number
}

export interface ListApplicationsParams {
  status?: string
}

export interface UpdateApplicationInput {
  applicationId: string
  cv: File
}

export interface CrewAiChatInput {
  workspaceId: string
  conversationId: string
  userPrompt: string
}

export interface RepositoryResponse {
  workspaceId: string
  provider: string
  owner: string
  name: string
  fullName: string
  htmlUrl: string
  defaultBranch: string
  privateRepository: boolean
  lastSyncedAt: string | null
}

export interface RepositoryTreeEntry {
  path: string
  name: string
  type: 'FILE' | 'DIRECTORY'
  size: number
}

export interface RepositoryTreeResponse {
  path: string
  entries: RepositoryTreeEntry[]
  truncated: boolean
}

export interface RepositoryFileResponse {
  path: string
  ref: string
  sizeBytes: number
  content: string
}

export interface AiContextFileResponse {
  path: string
  sizeBytes: number
}

export interface AiContextResponse {
  files: AiContextFileResponse[]
  totalBytes: number
  estimatedTokens: number
}

export interface SendMessageInput {
  message: string
}

export interface UpdateMessageInput {
  message: string
}
