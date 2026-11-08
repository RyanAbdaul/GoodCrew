import { addDays } from 'date-fns'
import { describe, expect, it } from 'vitest'
import {
  dueSummary,
  formatDate,
  fromDateTimeLocalValue,
  greetingFor,
  toDateTimeLocalValue,
} from './dates'

describe('dueSummary', () => {
  it('describes a future due date in days', () => {
    const result = dueSummary(addDays(new Date(), 3).toISOString())
    expect(result.tone).toBe('soon')
    expect(result.days).toBe(3)
    expect(result.label).toBe('Due in 3 days')
  })

  it('flags overdue dates', () => {
    const result = dueSummary(addDays(new Date(), -2).toISOString())
    expect(result.tone).toBe('overdue')
    expect(result.label).toBe('Overdue by 2 days')
  })

  it('handles a missing due date', () => {
    expect(dueSummary(null)).toEqual({ label: 'No due date', tone: 'none', days: null })
  })
})

describe('datetime-local conversion', () => {
  it('round-trips a local datetime value', () => {
    const local = '2026-11-05T14:30'
    const iso = fromDateTimeLocalValue(local)

    expect(iso).not.toBeNull()
    expect(new Date(iso as string).getTime()).toBe(new Date(local).getTime())
    expect(toDateTimeLocalValue(iso)).toBe(local)
  })

  it('returns null for an empty value', () => {
    expect(fromDateTimeLocalValue('')).toBeNull()
  })
})

describe('small formatters', () => {
  it('formats a date consistently', () => {
    expect(formatDate('2026-10-29T10:00:00Z')).toMatch(/2026/)
  })

  it('uses a time-of-day greeting', () => {
    expect(greetingFor(new Date('2026-10-29T09:00:00'))).toBe('Good morning')
    expect(greetingFor(new Date('2026-10-29T14:00:00'))).toBe('Good afternoon')
    expect(greetingFor(new Date('2026-10-29T21:00:00'))).toBe('Good evening')
  })
})
