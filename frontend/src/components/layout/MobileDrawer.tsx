import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { SidebarContent } from './Sidebar'

export function MobileDrawer({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="cc-overlay fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px] lg:hidden" />
        <DialogPrimitive.Content className="cc-drawer fixed inset-y-0 left-0 z-50 w-[86%] max-w-[300px] border-r border-line bg-surface shadow-pop outline-none lg:hidden">
          <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Move between your dashboard, explorer, projects, applications, and profile.
          </DialogPrimitive.Description>
          <DialogPrimitive.Close
            className="absolute right-3 top-4 z-10 flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink"
            aria-label="Close navigation"
          >
            <X className="size-4" aria-hidden="true" />
          </DialogPrimitive.Close>
          <SidebarContent navId="drawer" onNavigate={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
