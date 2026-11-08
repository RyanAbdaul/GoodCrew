import type { InfiniteData } from '@tanstack/react-query'
import { format, isSameDay, isValid, parseISO, subDays } from 'date-fns'
import type { ChatEventResponse, ChatMessageResponse, PageResponse } from '@/api/types'

/** The exact shape TanStack Query uses for `useChatMessages`. */
export type ChatPages = InfiniteData<PageResponse<ChatMessageResponse>, unknown>

export const CHAT_MESSAGE_LIMIT = 6000
const EDIT_TOLERANCE_MS = 1000

function parseInstant(value: string): Date | null {
  const date = parseISO(value)
  return isValid(date) ? date : null
}

function timeOf(message: ChatMessageResponse): number {
  const date = parseInstant(message.sentAt)
  return date?.getTime() ?? 0
}

export function normalizeChatMessage(value: string): { text: string; error: string | null } {
  const text = value.trim()

  if (!text) {
    return { text: '', error: 'Write a message before sending.' }
  }
  if (text.length > CHAT_MESSAGE_LIMIT) {
    return {
      text,
      error: `Messages can be at most ${CHAT_MESSAGE_LIMIT.toLocaleString()} characters.`,
    }
  }

  return { text, error: null }
}

/**
 * Flattens the newest-first API pages into a single deduplicated list ordered
 * oldest-first, which is how the transcript is rendered.
 */
export function mergeChatMessages(data: ChatPages | undefined): ChatMessageResponse[] {
  if (!data) return []

  const byId = new Map<string, ChatMessageResponse>()

  for (const page of data.pages) {
    for (const message of page.content) {
      // Pages are newest-first, so the first copy of an id is the freshest.
      if (!byId.has(message.messageId)) {
        byId.set(message.messageId, message)
      }
    }
  }

  return [...byId.values()].sort(
    (a, b) => timeOf(a) - timeOf(b) || a.messageId.localeCompare(b.messageId),
  )
}

/**
 * Applies a single STOMP event to the cached pages. Creates are added to the
 * newest page, edits replace the message wherever it lives, and deletes are
 * removed from every page.
 */
export function applyChatEventToCache(
  data: ChatPages | undefined,
  event: ChatEventResponse,
): ChatPages | undefined {
  if (!data || data.pages.length === 0) return data

  const { message } = event

  if (event.type === 'DELETED') {
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        content: page.content.filter((item) => item.messageId !== message.messageId),
      })),
    }
  }

  if (event.type === 'UPDATED') {
    const exists = data.pages.some((page) =>
      page.content.some((item) => item.messageId === message.messageId),
    )

    if (exists) {
      return {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          content: page.content.map((item) =>
            item.messageId === message.messageId ? message : item,
          ),
        })),
      }
    }
  }

  const pages = data.pages.map((page) => ({
    ...page,
    content: page.content.filter((item) => item.messageId !== message.messageId),
  }))

  const [first, ...rest] = pages
  if (!first) return data

  return {
    ...data,
    pages: [{ ...first, content: [message, ...first.content] }, ...rest],
  }
}

export function isChatMessageEdited(message: ChatMessageResponse): boolean {
  const sent = parseInstant(message.sentAt)
  const updated = parseInstant(message.updatedAt)

  if (!sent || !updated) return false

  return updated.getTime() - sent.getTime() > EDIT_TOLERANCE_MS
}

export function isSameChatDay(a: string, b: string): boolean {
  const first = parseInstant(a)
  const second = parseInstant(b)
  return Boolean(first && second && isSameDay(first, second))
}

export function chatDayLabel(value: string, now = new Date()): string {
  const date = parseInstant(value)
  if (!date) return ''

  if (isSameDay(date, now)) return 'Today'
  if (isSameDay(date, subDays(now, 1))) return 'Yesterday'
  if (date.getFullYear() === now.getFullYear()) return format(date, 'EEEE, MMM d')

  return format(date, 'MMM d, yyyy')
}

export function chatTimeLabel(value: string): string {
  const date = parseInstant(value)
  return date ? format(date, 'h:mm a') : ''
}

/** Consecutive messages from the same sender within five minutes are grouped. */
export function shouldGroupChatMessages(
  previous: ChatMessageResponse | null,
  current: ChatMessageResponse,
): boolean {
  if (!previous) return false
  if (previous.sender.id !== current.sender.id) return false
  if (!isSameChatDay(previous.sentAt, current.sentAt)) return false

  return Math.abs(timeOf(current) - timeOf(previous)) <= 5 * 60 * 1000
}
