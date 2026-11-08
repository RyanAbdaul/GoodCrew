import { ChevronDown, Copy, LogOut, Menu as MenuIcon, Plus, Search, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '@/auth/AuthProvider'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import {
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Menu,
} from '@/components/ui/DropdownMenu'
import { Logo } from '@/components/ui/Logo'
import { useCopy } from '@/lib/useCopy'
import { appRoleLabel } from '@/lib/format'

export function Topbar({
  onOpenMenu,
  onOpenPalette,
}: {
  onOpenMenu: () => void
  onOpenPalette: () => void
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const copy = useCopy()

  return (
    <header className="cc-glass sticky top-0 z-30 border-b border-line">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-2 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex size-9 items-center justify-center rounded-lg text-ink transition hover:bg-primary-softer lg:hidden"
          aria-label="Open navigation"
        >
          <MenuIcon className="size-5" aria-hidden="true" />
        </button>

        <Link to="/app/dashboard" className="lg:hidden" aria-label="Code Crew dashboard">
          <Logo size={22} compact />
        </Link>

        <button
          type="button"
          onClick={onOpenPalette}
          className="ml-1 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-surface/80 px-3 text-left text-[13px] text-faint transition hover:border-line-strong hover:bg-surface md:max-w-md"
          aria-label="Search or jump to a page"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Search or jump to…</span>
          <kbd className="ml-auto hidden shrink-0 rounded border border-line bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted sm:inline">
            ⌘K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => navigate('/app/projects/new')}
          >
            <Plus className="size-4" aria-hidden="true" />
            New project
          </Button>

          {user && (
            <Menu>
              <MenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg p-1 pr-1.5 transition hover:bg-primary-softer"
                  aria-label="Account menu"
                >
                  <Avatar name={user.name} size="sm" />
                  <span className="hidden text-left md:block">
                    <span className="block max-w-32 truncate text-[12.5px] font-bold leading-tight text-ink">
                      {user.name}
                    </span>
                    <span className="block text-[10.5px] font-medium text-muted">
                      {appRoleLabel(user.roles[0] ?? 'ROLE_USER')}
                    </span>
                  </span>
                  <ChevronDown className="hidden size-3.5 text-muted md:block" aria-hidden="true" />
                </button>
              </MenuTrigger>
              <MenuContent>
                <div className="px-2.5 py-2">
                  <p className="truncate text-[12.5px] font-bold text-ink">{user.name}</p>
                  <p className="truncate text-[11px] text-muted">{user.email}</p>
                </div>
                <MenuSeparator />
                <MenuItem icon={UserRound} onSelect={() => navigate('/app/profile')}>
                  Profile
                </MenuItem>
                <MenuItem
                  icon={Copy}
                  onSelect={() => {
                    void copy(user.id, 'Your member ID is copied')
                  }}
                >
                  Copy member ID
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  icon={LogOut}
                  danger
                  onSelect={() => {
                    logout()
                    toast.success('Signed out')
                    navigate('/auth')
                  }}
                >
                  Sign out
                </MenuItem>
              </MenuContent>
            </Menu>
          )}
        </div>
      </div>
    </header>
  )
}
