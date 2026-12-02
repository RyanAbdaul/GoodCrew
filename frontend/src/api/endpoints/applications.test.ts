import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiBlobRequest, apiRequest } from '../client'
import { applicationsApi } from './applications'

vi.mock('../client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../client')>()
  return { ...actual, apiRequest: vi.fn(), apiBlobRequest: vi.fn() }
})

const request = vi.mocked(apiRequest)
const blobRequest = vi.mocked(apiBlobRequest)

beforeEach(() => {
  request.mockClear()
  blobRequest.mockClear()
})

describe('applicationsApi', () => {
  it('sends the CV as multipart form data when applying', () => {
    const cv = new File(['cv'], 'cv.pdf', { type: 'application/pdf' })

    applicationsApi.apply('workspace-1', cv)

    expect(request).toHaveBeenCalledWith('/applications/workspaces/workspace-1', {
      method: 'POST',
      body: expect.any(FormData),
    })
    const body = request.mock.calls[0]?.[1]?.body as FormData
    expect(body.get('cv')).toBe(cv)
  })

  it('sends the application ID and replacement CV when updating', () => {
    const cv = new File(['new cv'], 'new-cv.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })

    applicationsApi.update({ applicationId: 'application-1', cv })

    expect(request).toHaveBeenCalledWith('/applications', {
      method: 'PATCH',
      body: expect.any(FormData),
    })
    const body = request.mock.calls[0]?.[1]?.body as FormData
    expect(body.get('applicationId')).toBe('application-1')
    expect(body.get('cv')).toBe(cv)
  })

  it('views the CV as a binary response', () => {
    const signal = new AbortController().signal

    applicationsApi.viewCv('application-1', signal)

    expect(blobRequest).toHaveBeenCalledWith('/applications/application-1', { signal })
  })

  it('lists with the optional status and withdraws by application ID', () => {
    const signal = new AbortController().signal
    applicationsApi.listMine({ status: 'PENDING' }, signal)
    applicationsApi.remove('application-1')

    expect(request).toHaveBeenNthCalledWith(1, '/applications?status=PENDING', { signal })
    expect(request).toHaveBeenNthCalledWith(2, '/applications/application-1', {
      method: 'DELETE',
    })
  })
})
