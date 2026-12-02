import { cloneElement, useEffect, useId, useRef, useState, type ReactElement } from 'react'

type HintChild = ReactElement<{ 'aria-describedby'?: string }>

export function DelayedHint({
  label,
  delay = 3000,
  children,
}: {
  label: string
  delay?: number
  children: HintChild
}) {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | null>(null)
  const id = useId()

  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  const show = () => {
    clear()
    timer.current = window.setTimeout(() => setOpen(true), delay)
  }

  const hide = () => {
    clear()
    setOpen(false)
  }

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  const child = cloneElement(children, {
    'aria-describedby': open ? id : children.props['aria-describedby'],
  })

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {child}
      {open && (
        <span
          role="tooltip"
          id={id}
          className="pointer-events-none absolute right-0 top-full z-[60] mt-2 w-56 rounded-lg border border-line bg-ink px-3 py-2 text-left text-[10.5px] font-medium leading-relaxed text-white shadow-pop"
        >
          {label}
        </span>
      )}
    </span>
  )
}
