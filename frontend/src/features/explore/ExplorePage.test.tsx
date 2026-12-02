import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PageResponse, WorkspaceSummaryResponse } from '@/api/types'
import ExplorePage from './ExplorePage'

vi.mock('@/components/motion/Reveal', () => ({
  Reveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const workspace: WorkspaceSummaryResponse = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  title: 'AI Study Assistant',
  description: 'Build a real-time study tool with a small crew.',
  dueDate: '2026-12-20T10:00:00Z',
  status: 'PENDING',
  createdAt: '2026-11-01T10:00:00Z',
  updatedAt: '2026-11-10T10:00:00Z',
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function json(value: unknown) {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function workspacePage(page = 0): PageResponse<WorkspaceSummaryResponse> {
  return {
    content: [workspace],
    page,
    size: 9,
    totalElements: 12,
    totalPages: 2,
  }
}

function mockApi(isMember = false) {
  fetchMock.mockImplementation((input, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'

    if (method === 'POST') return Promise.resolve(new Response(null, { status: 201 }))
    if (url.includes('/workspaces/explore')) {
      const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '0')
      return Promise.resolve(json(workspacePage(page)))
    }
    if (url.includes('/workspaces?')) {
      return Promise.resolve(
        json({
          ...workspacePage(),
          content: isMember ? [workspace] : [],
          totalElements: isMember ? 1 : 0,
          totalPages: isMember ? 1 : 0,
        }),
      )
    }
    if (url.includes('/applications')) return Promise.resolve(json([]))
    throw new Error(`Unexpected request: ${method} ${url}`)
  })
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ExplorePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function explorerRequest(query: string) {
  return fetchMock.mock.calls.find(
    ([input, init]) =>
      String(input).includes('/workspaces/explore') &&
      String(input).includes(query) &&
      (init?.method ?? 'GET') === 'GET',
  )
}

describe('ExplorePage', () => {
  it('applies from a workspace card with the selected CV', async () => {
    const user = userEvent.setup()
    mockApi()
    renderPage()

    await screen.findByText('AI Study Assistant')
    await user.click(screen.getByRole('button', { name: 'Apply with your CV' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(`Apply to ${workspace.title}`)
    expect(screen.queryByLabelText(/Workspace ID/)).not.toBeInTheDocument()

    const cv = new File(['pdf cv'], 'ada-cv.pdf', { type: 'application/pdf' })
    await user.upload(screen.getByLabelText(/^CV/), cv)
    await user.click(screen.getByRole('button', { name: 'Send application' }))

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
      expect(request).toBeDefined()
    })
    const [url, init] = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(String(url)).toContain(`/api/v1/applications/workspaces/${workspace.id}`)
    expect((init?.body as FormData).get('cv')).toBe(cv)
  })

  it('opens an existing membership instead of offering an application', async () => {
    mockApi(true)
    renderPage()

    const link = await screen.findByRole('link', { name: 'Open project' })
    expect(link).toHaveAttribute('href', `/app/projects/${workspace.id}`)
    expect(screen.queryByRole('button', { name: 'Apply with your CV' })).not.toBeInTheDocument()
  })

  it('paginates and filters the explorer through the API', async () => {
    const user = userEvent.setup()
    mockApi()
    renderPage()

    await screen.findByText('AI Study Assistant')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(explorerRequest('page=1&size=9')).toBeDefined())

    await user.click(screen.getByRole('button', { name: 'Active' }))
    await waitFor(() =>
      expect(explorerRequest('status=ACTIVE&page=0&size=9')).toBeDefined(),
    )
  })
})
