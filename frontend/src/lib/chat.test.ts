import { describe, expect, it } from 'vitest'
import type { ChatMessageResponse, PageResponse } from '@/api/types'
import {
  applyChatEventToCache,
  chatDayLabel,
  CHAT_MESSAGE_LIMIT,
  isChatMessageEdited,
  mergeChatMessages,
  normalizeChatMessage,
  shouldGroupChatMessages,
  type ChatPages,
} from './chat'

function message(id: string, overrides: Partial<ChatMessageResponse> = {}): ChatMessageResponse {
  return {
    messageId: id,
    workspaceId: 'workspace-1',
    message: `Message ${id}`,
    sentAt: '2026-10-31T10:00:00Z',
    updatedAt: '2026-10-31T10:00:00Z',
    sender: {
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      roles: ['ROLE_USER'],
    },
    ...overrides,
  }
}

function page(
  content: ChatMessageResponse[],
  number = 0,
  totalPages = 1,
): PageResponse<ChatMessageResponse> {
  return {
    content,
    page: number,
    size: 50,
    totalElements: content.length,
    totalPages,
  }
}

function pages(content: PageResponse<ChatMessageResponse>[]): ChatPages {
  return { pages: content, pageParams: content.map((_, index) => index) }
}

describe('normalizeChatMessage', () => {
  it('trims a valid message', () => {
    expect(normalizeChatMessage('  hello crew  ')).toEqual({ text: 'hello crew', error: null })
  })

  it('rejects a blank message', () => {
    const result = normalizeChatMessage('   ')
    expect(result.text).toBe('')
    expect(result.error).toBe('Write a message before sending.')
  })

  it('rejects a message over the API limit', () => {
    const result = normalizeChatMessage('x'.repeat(CHAT_MESSAGE_LIMIT + 1))
    expect(result.error).toContain(CHAT_MESSAGE_LIMIT.toLocaleString())
  })
})

describe('mergeChatMessages', () => {
  it('deduplicates and orders messages oldest first', () => {
    const older = message('a', { sentAt: '2026-10-31T09:00:00Z' })
    const newer = message('b', { sentAt: '2026-10-31T11:00:00Z' })
    const duplicate = message('a', { message: 'Edited duplicate' })

    const result = mergeChatMessages(pages([page([newer, duplicate]), page([older])]))

    expect(result.map((item) => item.messageId)).toEqual(['a', 'b'])
    expect(result[0]?.message).toBe('Edited duplicate')
  })

  it('returns an empty transcript for missing data', () => {
    expect(mergeChatMessages(undefined)).toEqual([])
  })
})

describe('applyChatEventToCache', () => {
  it('adds a created message to the newest page', () => {
    const existing = message('a', { sentAt: '2026-10-31T09:00:00Z' })
    const created = message('b', { sentAt: '2026-10-31T10:00:00Z' })

    const result = applyChatEventToCache(pages([page([existing])]), {
      type: 'CREATED',
      message: created,
    })

    expect(result?.pages[0]?.content.map((item) => item.messageId)).toEqual(['b', 'a'])
  })

  it('replaces an edited message wherever it lives', () => {
    const original = message('a', { message: 'before' })
    const edited = message('a', { message: 'after' })

    const result = applyChatEventToCache(pages([page([message('newest')]), page([original])]), {
      type: 'UPDATED',
      message: edited,
    })

    const updated = result?.pages
      .flatMap((item) => item.content)
      .find((item) => item.messageId === 'a')
    expect(updated?.message).toBe('after')
  })

  it('removes a deleted message from every page', () => {
    const deleted = message('a')

    const result = applyChatEventToCache(pages([page([message('b'), deleted]), page([deleted])]), {
      type: 'DELETED',
      message: deleted,
    })

    expect(result?.pages.flatMap((item) => item.content).map((item) => item.messageId)).toEqual([
      'b',
    ])
  })
})

describe('message metadata', () => {
  it('marks a message as edited after the updated timestamp moves', () => {
    expect(
      isChatMessageEdited(
        message('a', {
          sentAt: '2026-10-31T10:00:00Z',
          updatedAt: '2026-10-31T10:05:00Z',
        }),
      ),
    ).toBe(true)
    expect(isChatMessageEdited(message('b'))).toBe(false)
  })

  it('labels today, yesterday, and older days', () => {
    const now = new Date(2026, 9, 31, 12, 0, 0)
    const today = new Date(2026, 9, 31, 9, 0, 0).toISOString()
    const yesterday = new Date(2026, 9, 30, 9, 0, 0).toISOString()
    const older = new Date(2025, 0, 5, 9, 0, 0).toISOString()

    expect(chatDayLabel(today, now)).toBe('Today')
    expect(chatDayLabel(yesterday, now)).toBe('Yesterday')
    expect(chatDayLabel(older, now)).toContain('2025')
  })

  it('groups consecutive messages from the same sender within five minutes', () => {
    const first = message('a', { sentAt: '2026-10-31T10:00:00Z' })
    const soon = message('b', { sentAt: '2026-10-31T10:04:00Z' })
    const later = message('c', { sentAt: '2026-10-31T10:20:00Z' })
    const otherSender = message('d', {
      sentAt: '2026-10-31T10:01:00Z',
      sender: { ...first.sender, id: 'user-2' },
    })

    expect(shouldGroupChatMessages(first, soon)).toBe(true)
    expect(shouldGroupChatMessages(first, later)).toBe(false)
    expect(shouldGroupChatMessages(first, otherSender)).toBe(false)
    expect(shouldGroupChatMessages(null, first)).toBe(false)
  })
})
