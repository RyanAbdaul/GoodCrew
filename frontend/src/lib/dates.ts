import {
  differenceInCalendarDays,
  format,
  formatDistanceToNowStrict,
  isPast,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns'

function parse(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = parseISO(value)
  return isValid(date) ? date : null
}

export function formatRelative(value: string | null | undefined): string {
  const date = parse(value)
  if (!date) return '—'
  return formatDistanceToNowStrict(date, { addSuffix: true })
}

export function formatDate(value: string | null | undefined): string {
  const date = parse(value)
  if (!date) return '—'
  return format(date, 'MMM d, yyyy')
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parse(value)
  if (!date) return '—'
  return format(date, 'MMM d, yyyy · h:mm a')
}

export function formatShortDate(value: string | null | undefined): string {
  const date = parse(value)
  if (!date) return '—'
  return format(date, 'MMM d')
}

export type DueTone = 'none' | 'overdue' | 'soon' | 'normal'

export function dueSummary(value: string | null | undefined): {
  label: string
  tone: DueTone
  days: number | null
} {
  const date = parse(value)
  if (!date) return { label: 'No due date', tone: 'none', days: null }

  const days = differenceInCalendarDays(startOfDay(date), startOfDay(new Date()))

  if (days < 0) {
    return {
      label: `Overdue by ${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}`,
      tone: 'overdue',
      days,
    }
  }
  if (days === 0) return { label: 'Due today', tone: 'soon', days }
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon', days }
  if (days <= 7) return { label: `Due in ${days} days`, tone: 'soon', days }
  return { label: `Due ${formatShortDate(value)}`, tone: 'normal', days }
}

export function daysSince(value: string | null | undefined): number | null {
  const date = parse(value)
  if (!date) return null
  return differenceInCalendarDays(new Date(), date)
}

/** Value for <input type="datetime-local"> in the user's local timezone. */
export function toDateTimeLocalValue(value?: string | null): string {
  const date = parse(value)
  if (!date) return ''
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

/** Converts a datetime-local value to the ISO-8601 instant the API expects. */
export function fromDateTimeLocalValue(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function isFuture(value: string): boolean {
  const date = parse(value)
  return Boolean(date && !isPast(date))
}

export function greetingFor(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function formatToday(date = new Date()): string {
  return format(date, 'EEEE, MMMM d')
}
