export type CrewAiRole = 'user' | 'assistant'

export interface CrewAiTurn {
  role: CrewAiRole
  content: string
  createdAt: string
}

export const CREW_AI_PROMPT_LIMIT = 2000
export const CREW_AI_HISTORY_LIMIT = 40

export const CREW_AI_PANEL_WIDTH = 440
export const CREW_AI_PANEL_MIN_WIDTH = 360
export const CREW_AI_PANEL_MAX_WIDTH = Math.round(CREW_AI_PANEL_WIDTH * 1.7)

export type CrewAiReasoning = 'instant' | 'balanced' | 'deep'

export interface CrewAiModelOption {
  id: string
  label: string
  note?: string
}

export const CREW_AI_MODELS: CrewAiModelOption[] = [
  { id: 'gpt-4o-mini', label: 'GPT-4o mini', note: 'OpenAI' },
  { id: 'gpt-5-1', label: 'GPT-5.1', note: 'OpenAI' },
  { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', note: 'Anthropic' },
  { id: 'gemini-3-pro', label: 'Gemini 3 Pro', note: 'Google' },
  { id: 'llama-4-scout', label: 'Llama 4 Scout', note: 'Meta' },
]

export const CREW_AI_REASONING_OPTIONS: {
  value: CrewAiReasoning
  label: string
  note: string
}[] = [
  { value: 'instant', label: 'Instant', note: 'Fast replies' },
  { value: 'balanced', label: 'Balanced', note: 'Default' },
  { value: 'deep', label: 'Deep', note: 'More thinking' },
]

export function clampCrewAiPanelWidth(value: number): number {
  if (!Number.isFinite(value)) return CREW_AI_PANEL_WIDTH
  return Math.min(CREW_AI_PANEL_MAX_WIDTH, Math.max(CREW_AI_PANEL_MIN_WIDTH, Math.round(value)))
}

const STORAGE_PREFIX = 'codecrew.crewai.'
const CONVERSATION_PREFIX = 'codecrew.crewai.conversation.'

export function normalizeCrewAiPrompt(value: string): { text: string; error: string | null } {
  const text = value.trim()

  if (!text) {
    return { text: '', error: 'Ask Crew AI something before sending.' }
  }
  if (text.length > CREW_AI_PROMPT_LIMIT) {
    return {
      text,
      error: `Questions can be at most ${CREW_AI_PROMPT_LIMIT.toLocaleString()} characters.`,
    }
  }

  return { text, error: null }
}

export function appendCrewAiTurn(turns: CrewAiTurn[], turn: CrewAiTurn): CrewAiTurn[] {
  return [...turns, turn].slice(-CREW_AI_HISTORY_LIMIT)
}

export function createCrewAiConversationId(workspaceId: string, unique: string): string {
  return `${workspaceId}:${unique}`
}

export function readCrewAiConversationId(userId: string, workspaceId: string): string {
  try {
    const stored = window.sessionStorage.getItem(`${CONVERSATION_PREFIX}${userId}.${workspaceId}`)
    return stored && stored.trim() ? stored : workspaceId
  } catch {
    return workspaceId
  }
}

export function writeCrewAiConversationId(
  userId: string,
  workspaceId: string,
  conversationId: string,
) {
  try {
    window.sessionStorage.setItem(`${CONVERSATION_PREFIX}${userId}.${workspaceId}`, conversationId)
  } catch {
    // Storage is best effort.
  }
}

function storageKey(userId: string, workspaceId: string): string {
  return `${STORAGE_PREFIX}${userId}.${workspaceId}`
}

function isCrewAiTurn(value: unknown): value is CrewAiTurn {
  if (!value || typeof value !== 'object') return false

  const turn = value as Record<string, unknown>
  return (
    (turn.role === 'user' || turn.role === 'assistant') &&
    typeof turn.content === 'string' &&
    typeof turn.createdAt === 'string'
  )
}

export function readCrewAiHistory(userId: string, workspaceId: string): CrewAiTurn[] {
  try {
    const raw = window.sessionStorage.getItem(storageKey(userId, workspaceId))
    if (!raw) return []

    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []

    return parsed.filter(isCrewAiTurn).slice(-CREW_AI_HISTORY_LIMIT)
  } catch {
    return []
  }
}

export function writeCrewAiHistory(userId: string, workspaceId: string, turns: CrewAiTurn[]) {
  try {
    window.sessionStorage.setItem(
      storageKey(userId, workspaceId),
      JSON.stringify(turns.slice(-CREW_AI_HISTORY_LIMIT)),
    )
  } catch {
    // Storage is best effort.
  }
}
