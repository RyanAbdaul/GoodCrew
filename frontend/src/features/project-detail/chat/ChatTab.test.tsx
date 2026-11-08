import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessageResponse, WorkspaceResponse } from '@/api/types'
import { useChatMessages, useDeleteChatMessage, useUpdateChatMessage } from '@/api/queries/chat'
import type { ChatPages } from '@/lib/chat'
import ChatTab from './ChatTab'
import { useChatSocket, type SendMessageResult } from './useChatSocket'

vi.mock('@/api/queries/chat', () => ({
  useChatMessages: vi.fn(),
  useUpdateChatMessage: vi.fn(),
  useDeleteChatMessage: vi.fn(),
}))

vi.mock('./useChatSocket', () => ({
  useChatSocket: vi.fn(),
}))

const mockMessages = vi.mocked(useChatMessages)
const mockUpdateMessage = vi.mocked(useUpdateChatMessage)
const mockDeleteMessage = vi.mocked(useDeleteChatMessage)
const mockSocket = vi.mocked(useChatSocket)

function sender(id: string, name: string, email: string): ChatMessageResponse['sender'] {
  return { id, name, email, roles: ['ROLE_USER'] }
}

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

const workspace: WorkspaceResponse = {
  id: 'workspace-1',
  title: 'E-Commerce Platform',
  description: 'A real project',
  dueDate: null,
  ownerId: 'user-1',
  lastActivityAt: '2026-10-31T10:00:00Z',
  status: 'ACTIVE',
  createdAt: '2026-10-01T10:00:00Z',
  updatedAt: '2026-10-31T10:00:00Z',
  members: [
    {
      userId: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'TEAM_LEAD',
      joinedAt: '2026-10-01T10:00:00Z',
    },
    {
      userId: 'user-2',
      name: 'Grace Hopper',
      email: 'grace@example.com',
      role: 'BACKEND_DEVELOPER',
      joinedAt: '2026-10-02T10:00:00Z',
    },
  ],
}

function historyData(messages: ChatMessageResponse[]): ChatPages {
  return {
    pages: [
      {
        content: messages,
        page: 0,
        size: 50,
        totalElements: messages.length,
        totalPages: 1,
      },
    ],
    pageParams: [0],
  }
}

function mockHistory(messages: ChatMessageResponse[], overrides: Record<string, unknown> = {}) {
  mockMessages.mockReturnValue({
    data: historyData(messages),
    isLoading: false,
    isError: false,
    error: null,
    hasNextPage: false,
    isFetchingNextPage: false,
    refetch: vi.fn(),
    fetchNextPage: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useChatMessages>)
}

function mockSocketStatus(
  status: 'connecting' | 'connected' | 'reconnecting' | 'error',
  sendMessage: (value: string) => SendMessageResult = () => ({ ok: true, error: null }),
) {
  mockSocket.mockReturnValue({
    status,
    error: status === 'reconnecting' ? 'Lost the live connection. Reconnecting…' : null,
    sendMessage,
    retry: vi.fn(),
  })
}

beforeEach(() => {
  mockHistory([])
  mockSocketStatus('connected')
  mockUpdateMessage.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useUpdateChatMessage>)
  mockDeleteMessage.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useDeleteChatMessage>)
})

describe('ChatTab', () => {
  it('renders the transcript and sends with Enter', async () => {
    const user = userEvent.setup()
    const sendMessage = vi.fn(() => ({ ok: true, error: null }))

    mockHistory([
      message('a', {
        message: 'Hello crew',
        sender: sender('user-2', 'Grace Hopper', 'grace@example.com'),
      }),
      message('b', {
        message: 'I am on it',
        sender: sender('user-1', 'Ada Lovelace', 'ada@example.com'),
      }),
    ])
    mockSocketStatus('connected', sendMessage)

    render(<ChatTab workspace={workspace} currentUserId="user-1" isLead onOpenTeam={vi.fn()} />)

    expect(screen.getByText('Hello crew')).toBeInTheDocument()
    expect(screen.getByText('I am on it')).toBeInTheDocument()

    const composer = screen.getByLabelText('Message')
    await user.type(composer, 'Deploying now{enter}')

    expect(sendMessage).toHaveBeenCalledWith('Deploying now')
    expect(composer).toHaveValue('')
  })

  it('shows the empty state and disables the composer while reconnecting', () => {
    mockSocketStatus('reconnecting')

    render(
      <ChatTab workspace={workspace} currentUserId="user-1" isLead={false} onOpenTeam={vi.fn()} />,
    )

    expect(screen.getByText('No messages yet')).toBeInTheDocument()
    expect(screen.getByLabelText('Message')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('Reconnecting')
  })

  it('keeps the draft and reports a failed send', async () => {
    const user = userEvent.setup()
    mockSocketStatus('connected', () => ({
      ok: false,
      error: 'Chat is reconnecting. Your message was not sent.',
    }))

    render(
      <ChatTab workspace={workspace} currentUserId="user-1" isLead={false} onOpenTeam={vi.fn()} />,
    )

    const composer = screen.getByLabelText('Message')
    await user.type(composer, 'Are you there?')

    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(composer).toHaveValue('Are you there?')
    expect(screen.getByRole('alert')).toHaveTextContent('Your message was not sent.')
  })
})
