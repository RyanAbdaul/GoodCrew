import { format, subDays } from 'date-fns'

const STREAK_KEY = 'codecrew.streak'

interface StreakRecord {
  lastDay: string
  count: number
}

function read(): StreakRecord | null {
  try {
    const raw = window.localStorage.getItem(STREAK_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StreakRecord>
    if (typeof parsed.lastDay !== 'string' || typeof parsed.count !== 'number') return null
    return { lastDay: parsed.lastDay, count: parsed.count }
  } catch {
    return null
  }
}

function write(record: StreakRecord) {
  try {
    window.localStorage.setItem(STREAK_KEY, JSON.stringify(record))
  } catch {
    // Preferences are best effort.
  }
}

export function dayKey(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/** Current streak, or 0 if the user has missed a day. */
export function readStreak(now = new Date()): number {
  const record = read()
  if (!record) return 0
  const today = dayKey(now)
  const yesterday = dayKey(subDays(now, 1))
  if (record.lastDay === today || record.lastDay === yesterday) return record.count
  return 0
}

/** Call once when the app opens. Returns the updated streak. */
export function touchStreak(now = new Date()): number {
  const record = read()
  const today = dayKey(now)
  const yesterday = dayKey(subDays(now, 1))

  if (!record) {
    const fresh = { lastDay: today, count: 1 }
    write(fresh)
    return fresh.count
  }

  if (record.lastDay === today) return record.count

  const next = {
    lastDay: today,
    count: record.lastDay === yesterday ? record.count + 1 : 1,
  }
  write(next)
  return next.count
}
