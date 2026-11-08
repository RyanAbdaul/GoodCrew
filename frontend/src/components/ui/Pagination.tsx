import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'
import { cn } from '@/lib/cn'

export function Pagination({
  page,
  totalPages,
  onChange,
  className,
}: {
  page: number
  totalPages: number
  onChange: (page: number) => void
  className?: string
}) {
  if (totalPages <= 1) return null

  const pages = Array.from({ length: totalPages }, (_, index) => index).filter(
    (value) => value === 0 || value === totalPages - 1 || Math.abs(value - page) <= 1,
  )

  return (
    <nav
      aria-label="Pagination"
      className={cn('flex items-center justify-between gap-3 pt-2', className)}
    >
      <Button variant="secondary" size="sm" onClick={() => onChange(page - 1)} disabled={page <= 0}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        Previous
      </Button>

      <div className="hidden items-center gap-1 sm:flex">
        {pages.map((value, index) => {
          const previous = pages[index - 1]
          const gap = previous !== undefined && value - previous > 1
          return (
            <span key={value} className="flex items-center gap-1">
              {gap && <span className="px-1 text-xs text-faint">…</span>}
              <button
                type="button"
                onClick={() => onChange(value)}
                aria-current={value === page ? 'page' : undefined}
                className={cn(
                  'size-8 rounded-lg text-[12.5px] font-semibold transition',
                  value === page
                    ? 'bg-primary text-white'
                    : 'text-muted hover:bg-primary-softer hover:text-ink',
                )}
              >
                {value + 1}
              </button>
            </span>
          )
        })}
      </div>

      <p className="text-[12px] font-semibold text-muted sm:hidden">
        Page {page + 1} of {totalPages}
      </p>

      <Button
        variant="secondary"
        size="sm"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages - 1}
      >
        Next
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  )
}
