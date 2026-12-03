import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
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

function workspacePage(
  content: WorkspaceSummaryResponse[],
): PageResponse<WorkspaceSummaryResponse> {
  return {
    content,
    page: 0,
    size: 100,
    totalElements: content.length,
    totalPages: content.length > 0 ? 1 : 0,
  }
}

// GET /workspaces/explore returns a plain array, not a PageResponse.
function exploreList(): WorkspaceSummaryResponse[] {
  const others = Array.from({ length: 11 }, (_, index) => ({
    ...workspace,
    id: `123e4567-e89b-42d3-a456-4266141740${String(index + 10)}`,
    title: `Crew project ${index + 1}`,
  }))
  const closed = {
    ...workspace,
    id: '123e4567-e89b-42d3-a456-426614174099',
    title: 'Closed crew',
    status: 'CLOSED' as const,
  }
  return [workspace, ...others, closed]
}

function mockApi(isMember = false) {
  fetchMock.mockImplementation((input, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'

    if (method === 'POST') return Promise.resolve(new Response(null, { status: 201 }))
    if (url.includes('/workspaces/explore')) return Promise.resolve(json(exploreList()))
    if (url.includes('/workspaces?')) {
      return Promise.resolve(json(workspacePage(isMember ? [workspace] : [])))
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

function cardFor(title: string) {
  return within(screen.getByRole('heading', { name: title }).parentElement as HTMLElement)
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
    await user.click(cardFor(workspace.title).getByRole('button', { name: 'Apply with your CV' }))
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
    expect(
      cardFor(workspace.title).queryByRole('button', { name: 'Apply with your CV' }),
    ).not.toBeInTheDocument()
  })

  it('renders the plain-array explore response and pages it locally', async () => {
    const user = userEvent.setup()
    mockApi()
    renderPage()

    await screen.findByText('AI Study Assistant')
    expect(screen.getByText('Crew project 8')).toBeInTheDocument()
    expect(screen.queryByText('Crew project 9')).not.toBeInTheDocument()
    expect(screen.queryByText('Closed crew')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Crew project 9')).toBeInTheDocument()
    expect(screen.getByText('Crew project 11')).toBeInTheDocument()
    expect(screen.queryByText('AI Study Assistant')).not.toBeInTheDocument()
    expect(explorerRequest('page=')).toBeUndefined()
  })

  it('filters the explorer by status through the API', async () => {
    const user = userEvent.setup()
    mockApi()
    renderPage()

    await screen.findByText('AI Study Assistant')
    await user.click(screen.getByRole('button', { name: 'Active' }))
    await waitFor(() => expect(explorerRequest('status=ACTIVE')).toBeDefined())
  })
})
