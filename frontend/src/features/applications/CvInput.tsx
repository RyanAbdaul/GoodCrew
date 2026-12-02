import { FileText } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { CV_ACCEPT, formatFileSize } from '@/lib/cv'

export function CvInput({
  id,
  value,
  onChange,
  onBlur,
  error,
  disabled,
}: {
  id: string
  value?: File
  onChange: (file: File | undefined) => void
  onBlur: () => void
  error?: string
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!value && inputRef.current) inputRef.current.value = ''
  }, [value])

  return (
    <div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={CV_ACCEPT}
        disabled={disabled}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.files?.[0])}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        className="block min-h-11 w-full cursor-pointer rounded-btn border border-dashed border-line-strong bg-primary-softer/40 px-3 py-2 text-[12px] text-muted outline-none transition file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-[11px] file:font-bold file:text-primary-ink hover:border-primary/50 focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-55 aria-[invalid=true]:border-danger/60 aria-[invalid=true]:bg-danger-soft/30"
      />
      {value && (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-2">
          <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-ink">
            {value.name}
          </span>
          <span className="shrink-0 text-[10.5px] text-muted">{formatFileSize(value.size)}</span>
        </div>
      )}
    </div>
  )
}
