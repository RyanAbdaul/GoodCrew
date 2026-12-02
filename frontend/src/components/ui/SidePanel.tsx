import * as DialogPrimitive from '@radix-ui/react-dialog'
import { PanelRightClose, PanelRightOpen, X } from 'lucide-react'
import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/cn'

interface SidePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  className?: string
  headerActions?: ReactNode
  resizable?: boolean
  width?: number
  defaultWidth?: number
  minWidth?: number
  maxWidth?: number
  onWidthChange?: (width: number) => void
}

export function SidePanel({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  headerActions,
  resizable = false,
  width = 440,
  defaultWidth = 440,
  minWidth = 360,
  maxWidth = 748,
  onWidthChange,
}: SidePanelProps) {
  const [resizing, setResizing] = useState(false)
  const resizingRef = useRef(false)
  const origin = useRef({ x: 0, width })
  const expanded = width > defaultWidth + 8

  const setWidth = (next: number) => {
    onWidthChange?.(Math.min(maxWidth, Math.max(minWidth, Math.round(next))))
  }

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    if (!onWidthChange) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    origin.current = { x: event.clientX, width }
    resizingRef.current = true
    setResizing(true)
  }

  const resize = (event: PointerEvent<HTMLDivElement>) => {
    if (!resizingRef.current) return
    setWidth(origin.current.width + origin.current.x - event.clientX)
  }

  const stopResize = (event: PointerEvent<HTMLDivElement>) => {
    if (!resizingRef.current) return
    resizingRef.current = false
    setResizing(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const resizeWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setWidth(width + 24)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      setWidth(width - 24)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setWidth(defaultWidth)
    } else if (event.key === 'End') {
      event.preventDefault()
      setWidth(maxWidth)
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="cc-overlay fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          style={resizable ? ({ '--sidepanel-width': `${width}px` } as CSSProperties) : undefined}
          className={cn(
            'cc-sidepanel group fixed inset-y-0 right-0 z-50 flex flex-col border-l border-line bg-surface shadow-pop outline-none',
            resizable
              ? 'w-full sm:w-[var(--sidepanel-width)] sm:max-w-[calc(100vw-1rem)]'
              : 'w-full sm:max-w-[440px]',
            resizing && 'select-none',
            className,
          )}
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-[15px] font-extrabold tracking-[-0.01em] text-ink">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-0.5 truncate text-[11px] text-muted">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {headerActions}
              {resizable && (
                <button
                  type="button"
                  onClick={() => setWidth(expanded ? defaultWidth : maxWidth)}
                  className="hidden size-8 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink sm:flex"
                  aria-label={expanded ? 'Restore panel width' : 'Expand panel width'}
                >
                  {expanded ? (
                    <PanelRightClose className="size-4" aria-hidden="true" />
                  ) : (
                    <PanelRightOpen className="size-4" aria-hidden="true" />
                  )}
                </button>
              )}
              <DialogPrimitive.Close
                className="flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink"
                aria-label="Close panel"
              >
                <X className="size-4" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col">{children}</div>

          {resizable && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize panel"
              aria-valuenow={Math.round(width)}
              aria-valuemin={minWidth}
              aria-valuemax={maxWidth}
              tabIndex={0}
              onPointerDown={startResize}
              onPointerMove={resize}
              onPointerUp={stopResize}
              onPointerCancel={stopResize}
              onKeyDown={resizeWithKeyboard}
              className={cn(
                'absolute inset-y-0 left-0 z-10 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none sm:flex',
                resizing && 'bg-primary/10',
              )}
            >
              <span
                className={cn(
                  'h-10 w-1 rounded-full bg-line-strong transition group-hover:bg-primary/40',
                  resizing && 'bg-primary',
                )}
              />
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
