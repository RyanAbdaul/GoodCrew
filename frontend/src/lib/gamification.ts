import type { WorkspaceResponse, WorkspaceStatus, WorkspaceSummaryResponse } from '@/api/types'
import { daysSince } from './dates'

export type AchievementIcon = 'flag' | 'layers' | 'crown' | 'users' | 'rocket' | 'shield' | 'link'

export interface Achievement {
  id: string
  title: string
  description: string
  icon: AchievementIcon
  unlocked: boolean
  progress: number
  target: number
}

export interface Quest {
  id: string
  title: string
  description: string
  progress: number
  target: number
  workspaceId?: string
}

export interface CrewMetrics {
  projects: number
  leads: number
  completed: number
  active: number
  pending: number
  teammates: number
  fullCrews: number
  ownerOf: number
  activeDays: number
}

export interface CrewProgress {
  xp: number
  level: number
  levelName: string
  xpIntoLevel: number
  xpForNext: number
  progressPercent: number
  metrics: CrewMetrics
  achievements: Achievement[]
  quests: Quest[]
  streak: number
  readiness: Record<string, number>
}

const LEVEL_NAMES = ['Scout', 'Builder', 'Operator', 'Lead', 'Architect', 'Principal', 'Legend']

export function levelName(level: number): string {
  return LEVEL_NAMES[Math.min(level, LEVEL_NAMES.length) - 1] ?? 'Legend'
}

/** 500 XP to reach level 2, then each level asks for 175 XP more. */
export function xpLevel(xp: number): {
  level: number
  xpIntoLevel: number
  xpForNext: number
} {
  let level = 1
  let remaining = Math.max(0, Math.floor(xp))
  let required = 500

  while (remaining >= required && level < 99) {
    remaining -= required
    level += 1
    required = Math.round(500 + (level - 1) * 175)
  }

  return { level, xpIntoLevel: remaining, xpForNext: required }
}

export function workspaceReadiness(status: WorkspaceStatus, memberCount: number): number {
  const statusScore: Record<WorkspaceStatus, number> = {
    PENDING: 10,
    ACTIVE: 35,
    COMPLETED: 45,
    CLOSED: 10,
  }
  const membership = (Math.min(memberCount, 5) / 5) * 55
  return Math.round(Math.min(100, membership + statusScore[status]))
}

interface BuildProgressInput {
  workspaces: WorkspaceSummaryResponse[]
  details: WorkspaceResponse[]
  userId: string
  streak: number
}

export function buildCrewProgress({
  workspaces,
  details,
  userId,
  streak,
}: BuildProgressInput): CrewProgress {
  const detailById = new Map(details.map((detail) => [detail.id, detail]))

  let leads = 0
  let completed = 0
  let active = 0
  let pending = 0
  let ownerOf = 0
  let fullCrews = 0
  let activeDays = 0
  let latestUpdate: string | null = null

  const teammateIds = new Set<string>()
  const readiness: Record<string, number> = {}

  for (const workspace of workspaces) {
    const detail = detailById.get(workspace.id)

    if (workspace.status === 'COMPLETED') completed += 1
    if (workspace.status === 'ACTIVE') active += 1
    if (workspace.status === 'PENDING') pending += 1

    if (detail) {
      if (detail.ownerId === userId) ownerOf += 1
      if (detail.members.length >= 5) fullCrews += 1

      for (const member of detail.members) {
        if (member.userId !== userId) teammateIds.add(member.userId)
        if (member.userId === userId && member.role === 'TEAM_LEAD') leads += 1
      }

      readiness[workspace.id] = workspaceReadiness(workspace.status, detail.members.length)

      if (workspace.status === 'ACTIVE') {
        const age = daysSince(detail.createdAt)
        if (age !== null && age > activeDays) activeDays = age
      }

      if (!latestUpdate || detail.lastActivityAt > latestUpdate) {
        latestUpdate = detail.lastActivityAt
      }
    } else {
      readiness[workspace.id] = workspaceReadiness(workspace.status, 0)
      if (!latestUpdate || workspace.updatedAt > latestUpdate) {
        latestUpdate = workspace.updatedAt
      }
    }
  }

  const projects = workspaces.length
  const teammates = teammateIds.size
  const recencyDays = daysSince(latestUpdate)
  const recencyBonus =
    recencyDays === null
      ? 0
      : recencyDays <= 3
        ? 80
        : recencyDays <= 7
          ? 40
          : recencyDays <= 30
            ? 15
            : 0

  const xp =
    projects * 120 +
    leads * 180 +
    completed * 250 +
    active * 60 +
    pending * 20 +
    teammates * 40 +
    fullCrews * 100 +
    ownerOf * 80 +
    recencyBonus

  const levelInfo = xpLevel(xp)
  const metrics: CrewMetrics = {
    projects,
    leads,
    completed,
    active,
    pending,
    teammates,
    fullCrews,
    ownerOf,
    activeDays,
  }

  const achievements: Achievement[] = [
    {
      id: 'first-crew',
      title: 'First Crew',
      description: 'Join your first project team.',
      icon: 'flag',
      unlocked: projects >= 1,
      progress: Math.min(projects, 1),
      target: 1,
    },
    {
      id: 'crew-builder',
      title: 'Crew Builder',
      description: 'Be part of three project teams.',
      icon: 'layers',
      unlocked: projects >= 3,
      progress: Math.min(projects, 3),
      target: 3,
    },
    {
      id: 'founding-lead',
      title: 'Founding Lead',
      description: 'Lead a crew as a Team Lead.',
      icon: 'crown',
      unlocked: leads >= 1,
      progress: Math.min(leads, 1),
      target: 1,
    },
    {
      id: 'full-house',
      title: 'Full House',
      description: 'Fill every slot in a crew of five.',
      icon: 'users',
      unlocked: fullCrews >= 1,
      progress: Math.min(fullCrews, 1),
      target: 1,
    },
    {
      id: 'shipper',
      title: 'Shipper',
      description: 'Complete a project with your crew.',
      icon: 'rocket',
      unlocked: completed >= 1,
      progress: Math.min(completed, 1),
      target: 1,
    },
    {
      id: 'veteran',
      title: 'Veteran',
      description: 'Keep an active project alive for 21 days.',
      icon: 'shield',
      unlocked: activeDays >= 21,
      progress: Math.min(activeDays, 21),
      target: 21,
    },
    {
      id: 'connector',
      title: 'Connector',
      description: 'Build with five different teammates.',
      icon: 'link',
      unlocked: teammates >= 5,
      progress: Math.min(teammates, 5),
      target: 5,
    },
  ]

  const quests: Quest[] = []
  const openCrew = details
    .filter((detail) => detail.members.length < 5)
    .sort((a, b) => b.members.length - a.members.length)[0]

  if (openCrew) {
    quests.push({
      id: `fill-${openCrew.id}`,
      title: 'Fill a crew slot',
      description: `Add ${5 - openCrew.members.length} more ${
        5 - openCrew.members.length === 1 ? 'teammate' : 'teammates'
      } to ${openCrew.title}.`,
      progress: openCrew.members.length,
      target: 5,
      workspaceId: openCrew.id,
    })
  }

  const forming = details.find((detail) => detail.status === 'PENDING')
  if (forming) {
    quests.push({
      id: `activate-${forming.id}`,
      title: 'Set a project live',
      description: `${forming.title} is still forming. Move it to Active in project settings.`,
      progress: 0,
      target: 1,
      workspaceId: forming.id,
    })
  }

  if (completed === 0) {
    const shippable = details.find((detail) => detail.status === 'ACTIVE')
    if (shippable) {
      quests.push({
        id: `ship-${shippable.id}`,
        title: 'Ship your first project',
        description: `Mark ${shippable.title} as completed when your crew delivers.`,
        progress: 0,
        target: 1,
        workspaceId: shippable.id,
      })
    }
  }

  if (teammates < 5 && projects > 0) {
    quests.push({
      id: 'connect-5',
      title: 'Grow your network',
      description: 'Collaborate with five different teammates.',
      progress: teammates,
      target: 5,
    })
  }

  return {
    xp,
    level: levelInfo.level,
    levelName: levelName(levelInfo.level),
    xpIntoLevel: levelInfo.xpIntoLevel,
    xpForNext: levelInfo.xpForNext,
    progressPercent: Math.round((levelInfo.xpIntoLevel / levelInfo.xpForNext) * 100),
    metrics,
    achievements,
    quests: quests.slice(0, 3),
    streak,
    readiness,
  }
}
