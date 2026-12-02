export const CV_MAX_BYTES = 5 * 1024 * 1024
export const CV_ACCEPT =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const allowedTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
])

const allowedExtension = /\.(pdf|docx?)$/i

export function validateCvFile(file: File | null | undefined): string | null {
  if (!file) return 'Choose your CV'
  if (file.size === 0) return 'Choose a non-empty CV file'
  if (file.size > CV_MAX_BYTES) return 'Your CV must be 5 MB or smaller'
  if (!allowedExtension.test(file.name) || (file.type && !allowedTypes.has(file.type))) {
    return 'Use a PDF, DOC, or DOCX file'
  }
  return null
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
