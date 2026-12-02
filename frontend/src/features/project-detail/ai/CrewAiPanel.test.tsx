import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useNavigate } from 'react-router-dom'
import type { WorkspaceResponse } from '@/api/types'
import { useCrewAiChat } from '@/api/queries/crewAi'
import { readCrewAiConversationId, readCrewAiHistory } from '@/lib/crewAi'
import CrewAiPanel from './CrewAiPanel'

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: vi.fn() }
})

vi.mock('@/api/queries/crewAi', () => ({
  useCrewAiChat: vi.fn(),
}))

const mockChat = vi.mocked(useCrewAiChat)
const mockNavigate = vi.mocked(useNavigate)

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
  ],
}

function mockChatMutation(
  mutateAsync: (variables: { workspaceId: string; conversationId: string; prompt: string }) => Promise<string>,
) {
  mockChat.mockReturnValue({
    mutateAsync,
    isPending: false,
  } as unknown as ReturnType<typeof useCrewAiChat>)
}

function renderPanel(open = true) {
  const onOpenChange = vi.fn()
  render(
    <CrewAiPanel
      open={open}
      onOpenChange={onOpenChange}
      workspace={workspace}
      currentUserId="user-1"
      currentUserName="Ada Lovelace"
    />,
  )
  return { onOpenChange }
}

beforeEach(() => {
  mockChat.mockReset()
  mockNavigate.mockReturnValue(vi.fn() as unknown as ReturnType<typeof useNavigate>)
  window.sessionStorage.clear()
})

describe('CrewAiPanel', () => {
  it('does not render while closed', () => {
    mockChatMutation(vi.fn())

    renderPanel(false)

    expect(screen.queryByLabelText('Ask Crew AI')).not.toBeInTheDocument()
  })

  it('greets the user and scopes the conversation to the project', () => {
    mockChatMutation(vi.fn())

    renderPanel()

    expect(screen.getByText("Hi Ada, I'm Crew AI")).toBeInTheDocument()
    expect(screen.getByText(/One conversation for E-Commerce Platform/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Crew AI/ })).toBeInTheDocument()
  })

  it('closes from the panel close button', async () => {
    const user = userEvent.setup()
    mockChatMutation(vi.fn())
    const { onOpenChange } = renderPanel()

    await user.click(screen.getByRole('button', { name: 'Close panel' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('opens the demo model controls from the panel', async () => {
    const user = userEvent.setup()
    mockChatMutation(vi.fn())

    renderPanel()

    await user.click(screen.getByRole('button', { name: 'Choose model' }))
    expect(await screen.findByRole('menu')).toBeInTheDocument()

    await user.click(screen.getByRole('menuitem', { name: 'Customize…' }))
    expect(await screen.findByRole('dialog', { name: 'Custom model' })).toBeInTheDocument()
  })

  it('starts a new chat, clears the transcript, and rotates the conversation id', async () => {
    const user = userEvent.setup()
    const mutateAsync = vi
      .fn()
      .mockResolvedValueOnce('First answer.')
      .mockResolvedValueOnce('Fresh answer.')
    mockChatMutation(mutateAsync)

    renderPanel()

    await user.type(screen.getByLabelText('Ask Crew AI'), 'Old question{enter}')
    expect(await screen.findByText('First answer.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start new chat' }))

    expect(screen.queryByText('Old question')).not.toBeInTheDocument()
    expect(screen.queryByText('First answer.')).not.toBeInTheDocument()
    expect(readCrewAiHistory('user-1', 'workspace-1')).toEqual([])

    const nextConversationId = readCrewAiConversationId('user-1', 'workspace-1')
    expect(nextConversationId).not.toBe('workspace-1')
    expect(nextConversationId.startsWith('workspace-1:')).toBe(true)

    await user.type(screen.getByLabelText('Ask Crew AI'), 'New question{enter}')

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenLastCalledWith({
        workspaceId: 'workspace-1',
        conversationId: nextConversationId,
        prompt: 'New question',
      }),
    )
    expect(await screen.findByText('Fresh answer.')).toBeInTheDocument()
    expect(readCrewAiHistory('user-1', 'workspace-1').map((turn) => turn.content)).toEqual([
      'New question',
      'Fresh answer.',
    ])
  })

  it('ignores a reply that was still pending when the chat was reset', async () => {
    const user = userEvent.setup()
    let resolveReply: (value: string) => void = () => {}
    const pendingReply = new Promise<string>((resolve) => {
      resolveReply = resolve
    })
    mockChatMutation(vi.fn().mockReturnValue(pendingReply))

    renderPanel()

    await user.type(screen.getByLabelText('Ask Crew AI'), 'Old question{enter}')
    expect(screen.getByRole('status')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Start new chat' }))

    await act(async () => {
      resolveReply('Old answer.')
      await pendingReply
    })

    expect(screen.queryByText('Old answer.')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('opens the full page chat from the panel', async () => {
    const user = userEvent.setup()
    const navigate = vi.fn()
    mockNavigate.mockReturnValue(navigate as unknown as ReturnType<typeof useNavigate>)
    mockChatMutation(vi.fn())

    renderPanel()

    await user.click(screen.getByRole('button', { name: 'Open full page' }))

    expect(navigate).toHaveBeenCalledWith('/app/projects/workspace-1/ai')
  })

  it('sends with Enter and renders the assistant reply', async () => {
    const user = userEvent.setup()
    const mutateAsync = vi.fn().mockResolvedValue('Start with a scope review.')
    mockChatMutation(mutateAsync)

    renderPanel()

    const composer = screen.getByLabelText('Ask Crew AI')
    await user.type(composer, '  Plan our sprint  {enter}')

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        workspaceId: 'workspace-1',
        conversationId: 'workspace-1',
        prompt: 'Plan our sprint',
      }),
    )

    expect(await screen.findByText('Start with a scope review.')).toBeInTheDocument()
    expect(composer).toHaveValue('')
    expect(readCrewAiHistory('user-1', 'workspace-1').map((turn) => turn.content)).toEqual([
      'Plan our sprint',
      'Start with a scope review.',
    ])
  })

  it('rejects a blank prompt without calling the API', async () => {
    const user = userEvent.setup()
    const mutateAsync = vi.fn()
    mockChatMutation(mutateAsync)

    renderPanel()

    const composer = screen.getByLabelText('Ask Crew AI')
    await user.type(composer, '   {enter}')

    expect(screen.getByText('Ask Crew AI something before sending.')).toBeInTheDocument()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('keeps the draft and offers a retry when the request fails', async () => {
    const user = userEvent.setup()
    const mutateAsync = vi
      .fn()
      .mockRejectedValueOnce(new Error('The AI service is unavailable.'))
      .mockResolvedValueOnce('Here is the plan.')
    mockChatMutation(mutateAsync)

    renderPanel()

    const composer = screen.getByLabelText('Ask Crew AI')
    await user.type(composer, 'Plan our sprint{enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent('The AI service is unavailable.')
    expect(composer).toHaveValue('Plan our sprint')

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Here is the plan.')).toBeInTheDocument()
    expect(mutateAsync).toHaveBeenCalledTimes(2)
    expect(
      readCrewAiHistory('user-1', 'workspace-1').filter((turn) => turn.role === 'user'),
    ).toHaveLength(1)
  })

  it('sends a suggested prompt from the empty state', async () => {
    const user = userEvent.setup()
    const mutateAsync = vi.fn().mockResolvedValue('A simple milestone plan.')
    mockChatMutation(mutateAsync)

    renderPanel()

    await user.click(screen.getByRole('button', { name: 'Plan our next milestone' }))

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        workspaceId: 'workspace-1',
        conversationId: 'workspace-1',
        prompt: 'Plan our next milestone',
      }),
    )
    expect(await screen.findByText('A simple milestone plan.')).toBeInTheDocument()
  })
})
