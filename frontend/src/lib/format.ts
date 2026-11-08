import type { AppRole, WorkspaceRole } from '@/api/types'

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase()
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural
}

export const roleValues = [
  'TEAM_LEAD',
  'FRONTEND_DEVELOPER',
  'BACKEND_DEVELOPER',
  'DATABASE_MANAGER',
  'DEVOPS_ENGINEER',
  'QA_ENGINEER',
  'OTHER',
] as const satisfies readonly WorkspaceRole[]

export const roleLabels: Record<WorkspaceRole, string> = {
  TEAM_LEAD: 'Team Lead',
  FRONTEND_DEVELOPER: 'Frontend Developer',
  BACKEND_DEVELOPER: 'Backend Developer',
  DATABASE_MANAGER: 'Database Manager',
  DEVOPS_ENGINEER: 'DevOps Engineer',
  QA_ENGINEER: 'QA Engineer',
  OTHER: 'Contributor',
}

export const roleOptions = roleValues.map((value) => ({
  value,
  label: roleLabels[value],
}))

export function roleLabel(role: WorkspaceRole): string {
  return roleLabels[role]
}

export function appRoleLabel(role: AppRole): string {
  return role === 'ROLE_ADMIN' ? 'Admin' : 'Member'
}
