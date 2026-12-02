import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApplicationResponse } from '@/api/types'
import ApplicationsPage from './ApplicationsPage'

const workspaceId = '123e4567-e89b-42d3-a456-426614174000'
const application: ApplicationResponse = {
  id: '223e4567-e89b-42d3-a456-426614174000',
  workspaceId,
  applicantId: '323e4567-e89b-42d3-a456-426614174000',
  status: 'PENDING',
  createdAt: '2026-11-01T10:00:00Z',
  updatedAt: '2026-11-01T10:00:00Z',
  lastAppliedAt: '2026-11-01T10:00:00Z',
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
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

function mockApi(applications: ApplicationResponse[]) {
  fetchMock.mockImplementation((input, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    if (method === 'GET' && url.includes(`/applications/${application.id}`)) {
      return Promise.resolve(
        new Response(new Blob(['cv'], { type: 'application/pdf' }), {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'inline; filename="ada-cv.pdf"',
          },
        }),
      )
    }
    if (method === 'GET') return Promise.resolve(json(applications))
    return Promise.resolve(new Response(null, { status: method === 'POST' ? 201 : 204 }))
  })
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ApplicationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function requestWithMethod(method: string) {
  return fetchMock.mock.calls.find(([, init]) => (init?.method ?? 'GET') === method)
}

describe('ApplicationsPage', () => {
  it('views the applicant CV in a new tab', async () => {
    const user = userEvent.setup()
    const preview = { opener: null, location: { href: '' }, close: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(preview as unknown as Window)
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:goodcrew-cv'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    })
    mockApi([application])
    renderPage()

    await screen.findByText('Workspace application')
    await user.click(screen.getByRole('button', { name: 'View CV' }))

    await waitFor(() => expect(preview.location.href).toBe('blob:goodcrew-cv'))
    expect(window.open).toHaveBeenCalledWith('', '_blank')
    const cvRequest = fetchMock.mock.calls.find(([input]) =>
      String(input).includes(`/applications/${application.id}`),
    )
    expect(cvRequest).toBeDefined()
  })

  it('replaces the CV and withdraws the application', async () => {
    const user = userEvent.setup()
    mockApi([application])
    renderPage()

    await screen.findByText('Workspace application')
    await user.click(screen.getByRole('button', { name: 'Replace CV' }))
    const cv = new File(['replacement'], 'ada-new-cv.pdf', { type: 'application/pdf' })
    await user.upload(screen.getByLabelText(/New CV/), cv)
    await user.click(screen.getByRole('button', { name: 'Upload replacement' }))

    await waitFor(() => expect(requestWithMethod('PATCH')).toBeDefined())
    const [patchUrl, patchInit] = requestWithMethod('PATCH')!
    expect(String(patchUrl)).toContain('/api/v1/applications')
    const patchBody = patchInit?.body as FormData
    expect(patchBody.get('applicationId')).toBe(application.id)
    expect(patchBody.get('cv')).toBe(cv)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Withdraw' }))
    await user.click(screen.getByRole('button', { name: 'Withdraw application' }))

    await waitFor(() => expect(requestWithMethod('DELETE')).toBeDefined())
    const [deleteUrl] = requestWithMethod('DELETE')!
    expect(String(deleteUrl)).toContain(`/api/v1/applications/${application.id}`)
  })
})
