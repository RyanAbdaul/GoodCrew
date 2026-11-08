import { describe, expect, it } from 'vitest'
import type { WorkspaceResponse, WorkspaceSummaryResponse } from '@/api/types'
import { buildCrewProgress, levelName, workspaceReadiness, xpLevel } from './gamification'

function summary(
  id: string,
  status: WorkspaceSummaryResponse['status'],
  updatedAt = '2026-10-29T10:00:00Z',
): WorkspaceSummaryResponse {
  return {
    id,
    title: `Project ${id}`,
    description: 'A real project',
    dueDate: null,
    status,
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt,
  }
}

function detail(
  id: string,
  options: {
    status?: WorkspaceSummaryResponse['status']
    ownerId?: string
    members?: Array<{ userId: string; role: WorkspaceResponse['members'][number]['role'] }>
  } = {},
): WorkspaceResponse {
  const members = options.members ?? [
    { userId: 'me', role: 'TEAM_LEAD' as const },
    { userId: 'mate-1', role: 'BACKEND_DEVELOPER' as const },
  ]

  return {
    id,
    title: `Project ${id}`,
    description: 'A real project',
    dueDate: null,
    ownerId: options.ownerId ?? 'me',
    lastActivityAt: '2026-10-29T09:00:00Z',
    status: options.status ?? 'ACTIVE',
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-10-29T09:00:00Z',
    members: members.map((member, index) => ({
      userId: member.userId,
      name: `Member ${index}`,
      email: `member${index}@example.com`,
      role: member.role,
      joinedAt: '2026-10-02T10:00:00Z',
    })),
  }
}

describe('xpLevel', () => {
  it('starts at level 1 with a 500 XP requirement', () => {
    expect(xpLevel(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 500 })
  })

  it('moves to level 2 after 500 XP and keeps the remainder', () => {
    expect(xpLevel(640)).toEqual({ level: 2, xpIntoLevel: 140, xpForNext: 675 })
  })

  it('scales the requirement as levels increase', () => {
    const result = xpLevel(500 + 675)
    expect(result.level).toBe(3)
    expect(result.xpForNext).toBe(850)
  })

  it('returns a friendly level name', () => {
    expect(levelName(1)).toBe('Scout')
    expect(levelName(4)).toBe('Lead')
    expect(levelName(42)).toBe('Legend')
  })
})

describe('workspaceReadiness', () => {
  it('grows with filled slots', () => {
    expect(workspaceReadiness('ACTIVE', 0)).toBe(35)
    expect(workspaceReadiness('ACTIVE', 5)).toBe(90)
  })

  it('caps at 100 when a completed crew is full', () => {
    expect(workspaceReadiness('COMPLETED', 5)).toBe(100)
  })
})

describe('buildCrewProgress', () => {
  it('counts unique teammates and lead roles', () => {
    const workspaces = [summary('a', 'ACTIVE'), summary('b', 'PENDING')]
    const details = [
      detail('a', {
        members: [
          { userId: 'me', role: 'TEAM_LEAD' },
          { userId: 'mate-1', role: 'BACKEND_DEVELOPER' },
        ],
      }),
      detail('b', {
        status: 'PENDING',
        ownerId: 'mate-2',
        members: [
          { userId: 'me', role: 'FRONTEND_DEVELOPER' },
          { userId: 'mate-1', role: 'TEAM_LEAD' },
          { userId: 'mate-2', role: 'TEAM_LEAD' },
        ],
      }),
    ]

    const progress = buildCrewProgress({
      workspaces,
      details,
      userId: 'me',
      streak: 3,
    })

    expect(progress.metrics.projects).toBe(2)
    expect(progress.metrics.leads).toBe(1)
    expect(progress.metrics.teammates).toBe(2)
    expect(progress.metrics.ownerOf).toBe(1)
    expect(progress.metrics.active).toBe(1)
    expect(progress.metrics.pending).toBe(1)
    expect(progress.streak).toBe(3)
  })

  it('unlocks achievements from real state', () => {
    const workspaces = [summary('a', 'COMPLETED')]
    const details = [
      detail('a', {
        status: 'COMPLETED',
        members: [
          { userId: 'me', role: 'TEAM_LEAD' },
          { userId: 'm1', role: 'BACKEND_DEVELOPER' },
          { userId: 'm2', role: 'FRONTEND_DEVELOPER' },
          { userId: 'm3', role: 'QA_ENGINEER' },
          { userId: 'm4', role: 'DEVOPS_ENGINEER' },
        ],
      }),
    ]

    const progress = buildCrewProgress({
      workspaces,
      details,
      userId: 'me',
      streak: 1,
    })

    const unlocked = progress.achievements
      .filter((achievement) => achievement.unlocked)
      .map((achievement) => achievement.id)

    expect(unlocked).toContain('first-crew')
    expect(unlocked).toContain('founding-lead')
    expect(unlocked).toContain('full-house')
    expect(unlocked).toContain('shipper')
    expect(progress.readiness.a).toBe(100)
    expect(progress.xp).toBeGreaterThan(0)
  })

  it('falls back to summaries when a detail is unavailable', () => {
    const progress = buildCrewProgress({
      workspaces: [summary('a', 'PENDING')],
      details: [],
      userId: 'me',
      streak: 0,
    })

    expect(progress.metrics.projects).toBe(1)
    expect(progress.metrics.leads).toBe(0)
    expect(progress.readiness.a).toBe(10)
    expect(progress.achievements.find((item) => item.id === 'first-crew')?.unlocked).toBe(true)
  })
})
