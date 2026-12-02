import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RepositoryResponse } from '@/api/types'
import {
  useAiContext,
  useLinkRepository,
  useRepository,
  useRepositoryFile,
  useRepositoryTree,
  useUnlinkRepository,
  useUpdateAiContext,
} from '@/api/queries/repositories'
import { RepositoryTab } from './RepositoryTab'

vi.mock('@/api/queries/repositories', () => ({
  useRepository: vi.fn(),
  useRepositoryTree: vi.fn(),
  useRepositoryFile: vi.fn(),
  useAiContext: vi.fn(),
  useLinkRepository: vi.fn(),
  useUnlinkRepository: vi.fn(),
  useUpdateAiContext: vi.fn(),
}))

const mockRepository = vi.mocked(useRepository)
const mockTree = vi.mocked(useRepositoryTree)
const mockFile = vi.mocked(useRepositoryFile)
const mockContext = vi.mocked(useAiContext)
const mockLink = vi.mocked(useLinkRepository)
const mockUnlink = vi.mocked(useUnlinkRepository)
const mockUpdateContext = vi.mocked(useUpdateAiContext)

const repository: RepositoryResponse = {
  workspaceId: 'workspace-1',
  provider: 'GITHUB',
  owner: 'owner',
  name: 'repo',
  fullName: 'owner/repo',
  htmlUrl: 'https://github.com/owner/repo',
  defaultBranch: 'main',
  privateRepository: false,
  lastSyncedAt: '2026-11-18T10:00:00Z',
}

function query<T>(data: T, overrides: Record<string, unknown> = {}) {
  return {
    data,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  } as never
}

beforeEach(() => {
  vi.clearAllMocks()

  mockRepository.mockReturnValue(query<RepositoryResponse | undefined>(undefined))
  mockTree.mockReturnValue(query(undefined))
  mockFile.mockReturnValue(query(undefined))
  mockContext.mockReturnValue(query({ files: [], totalBytes: 0, estimatedTokens: 0 }))
  mockLink.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as never)
  mockUnlink.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as never)
  mockUpdateContext.mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as never)
})

function renderTab(isLead = true) {
  return render(
    <MemoryRouter>
      <RepositoryTab workspaceId="workspace-1" isLead={isLead} />
    </MemoryRouter>,
  )
}

describe('RepositoryTab', () => {
  it('offers leads a way to connect a repository', () => {
    // Act
    renderTab(true)

    // Assert
    expect(screen.getByRole('heading', { name: 'No repository linked yet' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /connect repository/i })).toBeInTheDocument()
  })

  it('does not offer the connect action to regular members', () => {
    // Act
    renderTab(false)

    // Assert
    expect(screen.getByRole('heading', { name: 'No repository linked yet' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /connect repository/i })).not.toBeInTheDocument()
  })

  it('links a pasted repository URL', async () => {
    // Arrange
    const user = userEvent.setup()
    const mutateAsync = vi.fn().mockResolvedValue(repository)
    mockLink.mockReturnValue({ mutateAsync, isPending: false } as never)
    renderTab(true)

    // Act
    await user.click(screen.getByRole('button', { name: /connect repository/i }))
    await user.type(
      screen.getByLabelText(/repository url/i),
      'https://github.com/owner/repo',
    )
    await user.click(screen.getByRole('button', { name: 'Connect repository' }))

    // Assert
    expect(mutateAsync).toHaveBeenCalledWith('https://github.com/owner/repo')
  })

  it('browses files and opens a text file', async () => {
    // Arrange
    const user = userEvent.setup()
    mockRepository.mockReturnValue(query(repository))
    mockTree.mockReturnValue(
      query({
        path: '',
        truncated: false,
        entries: [
          { path: 'src', name: 'src', type: 'DIRECTORY' as const, size: 0 },
          { path: 'README.md', name: 'README.md', type: 'FILE' as const, size: 2048 },
        ],
      }),
    )
    mockFile.mockReturnValue(
      query({ path: 'README.md', ref: 'main', sizeBytes: 12, content: '# Crew notes' }),
    )
    renderTab(true)

    // Assert
    expect(screen.getByText('owner/repo')).toBeInTheDocument()
    expect(screen.getByText('README.md')).toBeInTheDocument()

    // Act
    await user.click(screen.getByText('README.md'))

    // Assert
    expect(await screen.findByText('# Crew notes')).toBeInTheDocument()
  })

  it('pins a file for the Crew AI context', async () => {
    // Arrange
    const user = userEvent.setup()
    const mutateAsync = vi.fn().mockResolvedValue({
      files: [{ path: 'README.md', sizeBytes: 2048 }],
      totalBytes: 2048,
      estimatedTokens: 512,
    })
    mockUpdateContext.mockReturnValue({ mutateAsync, isPending: false } as never)
    mockRepository.mockReturnValue(query(repository))
    mockTree.mockReturnValue(
      query({
        path: '',
        truncated: false,
        entries: [{ path: 'README.md', name: 'README.md', type: 'FILE' as const, size: 2048 }],
      }),
    )
    renderTab(true)

    // Act
    await user.click(
      screen.getByRole('button', { name: 'Add README.md to Crew AI context' }),
    )

    // Assert
    expect(mutateAsync).toHaveBeenCalledWith(['README.md'])
  })
})
