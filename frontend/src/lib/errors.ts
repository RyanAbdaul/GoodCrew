import { ApiError } from '@/api/client'

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return 'Something unexpected happened. Please try again.'
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError) return error.fieldErrors
  return {}
}

export function isStatus(error: unknown, status: number): boolean {
  return error instanceof ApiError && error.status === status
}
