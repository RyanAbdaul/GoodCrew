import { beforeEach, describe, expect, it } from 'vitest'
import {
  appendCrewAiTurn,
  clampCrewAiPanelWidth,
  createCrewAiConversationId,
  CREW_AI_HISTORY_LIMIT,
  CREW_AI_PANEL_MAX_WIDTH,
  CREW_AI_PANEL_MIN_WIDTH,
  CREW_AI_PANEL_WIDTH,
  CREW_AI_PROMPT_LIMIT,
  normalizeCrewAiPrompt,
  readCrewAiConversationId,
  readCrewAiHistory,
  writeCrewAiConversationId,
  writeCrewAiHistory,
  type CrewAiTurn,
} from './crewAi'

function turn(content: string, role: CrewAiTurn['role'] = 'user'): CrewAiTurn {
  return { role, content, createdAt: '2026-11-17T10:00:00Z' }
}

beforeEach(() => {
  window.sessionStorage.clear()
})

describe('normalizeCrewAiPrompt', () => {
  it('trims a valid prompt', () => {
    expect(normalizeCrewAiPrompt('  Plan our sprint  ')).toEqual({
      text: 'Plan our sprint',
      error: null,
    })
  })

  it('rejects a blank prompt', () => {
    expect(normalizeCrewAiPrompt('   ')).toEqual({
      text: '',
      error: 'Ask Crew AI something before sending.',
    })
  })

  it('rejects a prompt over the limit', () => {
    const result = normalizeCrewAiPrompt('x'.repeat(CREW_AI_PROMPT_LIMIT + 1))

    expect(result.error).toContain(CREW_AI_PROMPT_LIMIT.toLocaleString())
  })
})

describe('clampCrewAiPanelWidth', () => {
  it('keeps a width inside the allowed range', () => {
    expect(clampCrewAiPanelWidth(520)).toBe(520)
  })

  it('clamps below the minimum and above the 70% expansion ceiling', () => {
    expect(clampCrewAiPanelWidth(100)).toBe(CREW_AI_PANEL_MIN_WIDTH)
    expect(clampCrewAiPanelWidth(2000)).toBe(CREW_AI_PANEL_MAX_WIDTH)
    expect(CREW_AI_PANEL_MAX_WIDTH).toBe(Math.round(CREW_AI_PANEL_WIDTH * 1.7))
  })

  it('falls back to the default for invalid values', () => {
    expect(clampCrewAiPanelWidth(Number.NaN)).toBe(CREW_AI_PANEL_WIDTH)
  })
})

describe('appendCrewAiTurn', () => {
  it('appends a turn without mutating the input', () => {
    const original = [turn('Hello')]

    const result = appendCrewAiTurn(original, turn('Hi there', 'assistant'))

    expect(original).toHaveLength(1)
    expect(result.map((item) => item.content)).toEqual(['Hello', 'Hi there'])
  })

  it('keeps only the most recent turns', () => {
    const turns = Array.from({ length: CREW_AI_HISTORY_LIMIT }, (_, index) => turn(`turn-${index}`))

    const result = appendCrewAiTurn(turns, turn('newest'))

    expect(result).toHaveLength(CREW_AI_HISTORY_LIMIT)
    expect(result[0]?.content).toBe('turn-1')
    expect(result[result.length - 1]?.content).toBe('newest')
  })
})

describe('conversation id storage', () => {
  it('defaults the first thread to the workspace id', () => {
    expect(readCrewAiConversationId('user-1', 'workspace-1')).toBe('workspace-1')
  })

  it('round-trips a new thread id per user and workspace', () => {
    const next = createCrewAiConversationId('workspace-1', 'thread-2')

    writeCrewAiConversationId('user-1', 'workspace-1', next)

    expect(next).toBe('workspace-1:thread-2')
    expect(readCrewAiConversationId('user-1', 'workspace-1')).toBe(next)
    expect(readCrewAiConversationId('user-2', 'workspace-1')).toBe('workspace-1')
  })
})

describe('workspace transcript storage', () => {
  it('round-trips the transcript per user and workspace', () => {
    writeCrewAiHistory('user-1', 'workspace-1', [turn('Hello'), turn('Hi', 'assistant')])

    expect(readCrewAiHistory('user-1', 'workspace-1')).toEqual([
      turn('Hello'),
      turn('Hi', 'assistant'),
    ])
    expect(readCrewAiHistory('user-1', 'workspace-2')).toEqual([])
    expect(readCrewAiHistory('user-2', 'workspace-1')).toEqual([])
  })

  it('ignores malformed entries instead of failing', () => {
    window.sessionStorage.setItem(
      'codecrew.crewai.user-1.workspace-1',
      JSON.stringify([{ role: 'system', content: 'nope' }, turn('kept')]),
    )

    expect(readCrewAiHistory('user-1', 'workspace-1')).toEqual([turn('kept')])
  })

  it('returns an empty transcript for invalid JSON', () => {
    window.sessionStorage.setItem('codecrew.crewai.user-1.workspace-1', '{not json')

    expect(readCrewAiHistory('user-1', 'workspace-1')).toEqual([])
  })
})
