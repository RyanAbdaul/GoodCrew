import * as DropdownPrimitive from '@radix-ui/react-dropdown-menu'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const Menu = DropdownPrimitive.Root
export const MenuTrigger = DropdownPrimitive.Trigger

export function MenuContent({
  children,
  align = 'end',
  className,
}: {
  children: ReactNode
  align?: 'start' | 'center' | 'end'
  className?: string
}) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content
        align={align}
        sideOffset={6}
        className={cn(
          'cc-menu z-50 min-w-56 rounded-xl border border-line bg-surface p-1.5 shadow-pop outline-none',
          className,
        )}
      >
        {children}
      </DropdownPrimitive.Content>
    </DropdownPrimitive.Portal>
  )
}

export function MenuItem({
  children,
  icon: Icon,
  onSelect,
  danger = false,
  disabled = false,
}: {
  children: ReactNode
  icon?: LucideIcon
  onSelect?: () => void
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <DropdownPrimitive.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        'flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium outline-none transition',
        'data-[highlighted]:bg-primary-softer',
        danger ? 'text-danger data-[highlighted]:bg-danger-soft' : 'text-ink-soft',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
      )}
    >
      {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      <span className="flex-1">{children}</span>
    </DropdownPrimitive.Item>
  )
}

export function MenuSeparator() {
  return <DropdownPrimitive.Separator className="my-1 h-px bg-line" />
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <DropdownPrimitive.Label className="px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-faint">
      {children}
    </DropdownPrimitive.Label>
  )
}
