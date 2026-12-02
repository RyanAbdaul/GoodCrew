import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkspaceResponse } from '@/api/types'
import { useWorkspace } from '@/api/queries/workspaces'
import { useCrewAiChat } from '@/api/queries/crewAi'
import { useAuth } from '@/auth/AuthProvider'
import CrewAiPage from './CrewAiPage'

vi.mock('@/api/queries/workspaces', () => ({
  useWorkspace: vi.fn(),
}))

vi.mock('@/api/queries/crewAi', () => ({
  useCrewAiChat: vi.fn(),
}))

vi.mock('@/auth/AuthProvider', () => ({
  useAuth: vi.fn(),
}))

const mockWorkspace = vi.mocked(useWorkspace)
const mockChat = vi.mocked(useCrewAiChat)
const mockAuth = vi.mocked(useAuth)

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

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/app/projects/workspace-1/ai']}>
      <Routes>
        <Route path="/app/projects/:workspaceId/ai" element={<CrewAiPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  window.sessionStorage.clear()
  mockWorkspace.mockReturnValue({
    data: workspace,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useWorkspace>)
  mockChat.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useCrewAiChat>)
  mockAuth.mockReturnValue({
    user: {
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      roles: ['ROLE_USER'],
    },
  } as unknown as ReturnType<typeof useAuth>)
})

describe('CrewAiPage', () => {
  it('renders the full-page chat with project context and controls', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: /Crew AI/ })).toBeInTheDocument()
    expect(screen.getAllByText('E-Commerce Platform').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Ask Crew AI')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start new chat' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open side panel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Choose model' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Choose reasoning level' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Back to project' })).toHaveLength(2)
  })

  it('sends a prompt from the full page', async () => {
    const user = userEvent.setup()
    const mutateAsync = vi.fn().mockResolvedValue('Full page reply.')
    mockChatMutation(mutateAsync)

    renderPage()

    await user.type(screen.getByLabelText('Ask Crew AI'), '  Hello Crew AI  {enter}')

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        workspaceId: 'workspace-1',
        conversationId: 'workspace-1',
        prompt: 'Hello Crew AI',
      }),
    )
    expect(await screen.findByText('Full page reply.')).toBeInTheDocument()
  })
})
