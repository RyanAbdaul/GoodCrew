const SEEN_KEY = 'codecrew.achievements'

export function readSeenAchievements(): string[] {
  try {
    const raw = window.localStorage.getItem(SEEN_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function markAchievementsSeen(ids: string[]) {
  try {
    const merged = new Set([...readSeenAchievements(), ...ids])
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...merged]))
  } catch {
    // Best effort only.
  }
}
