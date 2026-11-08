import { motion, useReducedMotion } from 'motion/react'
import { useRef, type KeyboardEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface TabItem {
  id: string
  label: string
  icon?: LucideIcon
}

interface TabsProps {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  ariaLabel: string
  id: string
  className?: string
}

export function Tabs({ items, value, onChange, ariaLabel, id, className }: TabsProps) {
  const reduced = useReducedMotion()
  const listRef = useRef<HTMLDivElement>(null)

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = items.findIndex((item) => item.id === value)
    let nextIndex = currentIndex

    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % items.length
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + items.length) % items.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = items.length - 1
    else return

    event.preventDefault()
    const next = items[nextIndex]
    if (!next) return
    onChange(next.id)
    listRef.current?.querySelector<HTMLButtonElement>(`#tab-${id}-${next.id}`)?.focus()
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn('flex gap-1 overflow-x-auto border-b border-line', className)}
    >
      {items.map((item) => {
        const active = item.id === value
        const Icon = item.icon
        return (
          <button
            key={item.id}
            id={`tab-${id}-${item.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls={`panel-${id}-${item.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 px-3 py-2.5 text-[13px] font-semibold transition',
              active ? 'text-primary' : 'text-muted hover:text-ink',
            )}
          >
            {Icon && <Icon className="size-4" aria-hidden="true" />}
            {item.label}
            {active && (
              <motion.span
                layoutId={`tab-indicator-${id}`}
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary"
                transition={
                  reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }
                }
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
