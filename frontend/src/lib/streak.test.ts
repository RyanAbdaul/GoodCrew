import { describe, expect, it } from 'vitest'
import { dayKey, readStreak, touchStreak } from './streak'

describe('streak', () => {
  it('starts a streak on the first visit', () => {
    const now = new Date('2026-10-29T12:00:00')

    expect(touchStreak(now)).toBe(1)
    expect(readStreak(now)).toBe(1)
  })

  it('keeps the same streak when visiting twice in one day', () => {
    const now = new Date('2026-10-29T12:00:00')

    touchStreak(now)
    expect(touchStreak(new Date('2026-10-29T20:00:00'))).toBe(1)
  })

  it('increments when visiting the next day', () => {
    touchStreak(new Date('2026-10-28T12:00:00'))

    expect(touchStreak(new Date('2026-10-29T08:00:00'))).toBe(2)
  })

  it('resets after a missed day', () => {
    touchStreak(new Date('2026-10-26T12:00:00'))

    expect(touchStreak(new Date('2026-10-29T12:00:00'))).toBe(1)
    expect(dayKey(new Date('2026-10-29T12:00:00'))).toBe('2026-10-29')
  })

  it('reports zero when the streak is broken', () => {
    touchStreak(new Date('2026-10-26T12:00:00'))

    expect(readStreak(new Date('2026-10-29T12:00:00'))).toBe(0)
  })
})
