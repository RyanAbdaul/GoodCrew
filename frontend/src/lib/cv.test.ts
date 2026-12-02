import { describe, expect, it } from 'vitest'
import { CV_MAX_BYTES, formatFileSize, validateCvFile } from './cv'

function file(name: string, type: string, size = 1024): File {
  const value = new File(['cv'], name, { type })
  Object.defineProperty(value, 'size', { value: size })
  return value
}

describe('validateCvFile', () => {
  it.each([
    ['cv.pdf', 'application/pdf'],
    ['cv.doc', 'application/msword'],
    ['cv.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ])('accepts %s', (name, type) => {
    expect(validateCvFile(file(name, type))).toBeNull()
  })

  it('requires a non-empty file', () => {
    expect(validateCvFile(undefined)).toBe('Choose your CV')
    expect(validateCvFile(file('cv.pdf', 'application/pdf', 0))).toBe('Choose a non-empty CV file')
  })

  it('rejects unsupported files and files over 5 MB', () => {
    expect(validateCvFile(file('cv.txt', 'text/plain'))).toBe('Use a PDF, DOC, or DOCX file')
    expect(validateCvFile(file('cv.pdf', 'application/pdf', CV_MAX_BYTES + 1))).toBe(
      'Your CV must be 5 MB or smaller',
    )
  })
})

describe('formatFileSize', () => {
  it('formats bytes, kilobytes, and megabytes', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2 KB')
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB')
  })
})
