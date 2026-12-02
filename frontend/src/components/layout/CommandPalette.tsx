import * as DialogPrimitive from '@radix-ui/react-dialog'
import {
  ClipboardList,
  Compass,
  CornerDownLeft,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { useCrewProgress } from '@/features/gamification/useCrewProgress'
import { cn } from '@/lib/cn'

interface CommandItem {
  id: string
  label: string
  hint: string
  icon: LucideIcon
  group: 'Navigate' | 'Projects'
  run: () => void
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const { workspaces } = useCrewProgress()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const items = useMemo<CommandItem[]>(() => {
    const go = (to: string) => () => navigate(to)

    const base: CommandItem[] = [
      {
        id: 'dashboard',
        label: 'Dashboard',
        hint: 'Your crew overview',
        icon: LayoutDashboard,
        group: 'Navigate',
        run: go('/app/dashboard'),
      },
      {
        id: 'explore',
        label: 'Explore workspaces',
        hint: 'Find an open crew and apply with your CV',
        icon: Compass,
        group: 'Navigate',
        run: go('/app/explore'),
      },
      {
        id: 'projects',
        label: 'Projects',
        hint: 'All your crews',
        icon: FolderKanban,
        group: 'Navigate',
        run: go('/app/projects'),
      },
      {
        id: 'applications',
        label: 'Applications',
        hint: 'Track applications and manage your CV',
        icon: ClipboardList,
        group: 'Navigate',
        run: go('/app/applications'),
      },
      {
        id: 'new-project',
        label: 'New project',
        hint: 'Start a crew',
        icon: Plus,
        group: 'Navigate',
        run: go('/app/projects/new'),
      },
      {
        id: 'profile',
        label: 'Profile',
        hint: 'Achievements and preferences',
        icon: UserRound,
        group: 'Navigate',
        run: go('/app/profile'),
      },
      {
        id: 'sign-out',
        label: 'Sign out',
        hint: 'End this session',
        icon: LogOut,
        group: 'Navigate',
        run: () => {
          logout()
          navigate('/auth')
        },
      },
    ]

    const projectItems: CommandItem[] = workspaces.slice(0, 8).map((workspace) => ({
      id: `project-${workspace.id}`,
      label: workspace.title,
      hint: 'Open project',
      icon: FolderKanban,
      group: 'Projects',
      run: go(`/app/projects/${workspace.id}`),
    }))

    return [...base, ...projectItems]
  }, [navigate, logout, workspaces])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return items
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(needle) || item.hint.toLowerCase().includes(needle),
    )
  }, [items, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    active?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const runItem = (item: CommandItem) => {
    onOpenChange(false)
    item.run()
  }

  const groups: Array<CommandItem['group']> = ['Navigate', 'Projects']

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="cc-overlay fixed inset-0 z-50 bg-ink/40 backdrop-blur-[3px]" />
        <DialogPrimitive.Content className="fixed inset-x-3 top-[12%] z-50 mx-auto max-w-xl outline-none sm:inset-x-0">
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Search pages and projects, then press Enter to open.
          </DialogPrimitive.Description>

          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
            <div className="flex items-center gap-2.5 border-b border-line px-4">
              <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault()
                    setActiveIndex((index) => Math.min(index + 1, filtered.length - 1))
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault()
                    setActiveIndex((index) => Math.max(index - 1, 0))
                  } else if (event.key === 'Enter') {
                    event.preventDefault()
                    const item = filtered[activeIndex]
                    if (item) runItem(item)
                  }
                }}
                placeholder="Search pages and projects…"
                role="combobox"
                aria-expanded="true"
                aria-controls="command-list"
                aria-activedescendant={filtered[activeIndex]?.id}
                className="h-12 w-full bg-transparent text-sm text-ink outline-none placeholder:text-faint"
              />
              <kbd className="shrink-0 rounded border border-line bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                ESC
              </kbd>
            </div>

            <div
              ref={listRef}
              id="command-list"
              role="listbox"
              className="max-h-[52vh] overflow-y-auto p-2"
            >
              {filtered.length === 0 && (
                <p className="px-3 py-8 text-center text-[13px] text-muted">
                  No matches for “{query}”.
                </p>
              )}

              {groups.map((group) => {
                const groupItems = filtered.filter((item) => item.group === group)
                if (groupItems.length === 0) return null

                return (
                  <div key={group} className="mb-1">
                    <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-faint">
                      {group}
                    </p>
                    {groupItems.map((item) => {
                      const index = filtered.indexOf(item)
                      const Icon = item.icon
                      return (
                        <button
                          key={item.id}
                          id={item.id}
                          data-index={index}
                          role="option"
                          aria-selected={index === activeIndex}
                          type="button"
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => runItem(item)}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition',
                            index === activeIndex ? 'bg-primary-soft' : 'hover:bg-primary-softer',
                          )}
                        >
                          <span
                            className={cn(
                              'flex size-7 shrink-0 items-center justify-center rounded-md',
                              index === activeIndex
                                ? 'bg-white text-primary'
                                : 'bg-surface-muted text-muted',
                            )}
                          >
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold text-ink">
                              {item.label}
                            </span>
                            <span className="block truncate text-[11px] text-muted">
                              {item.hint}
                            </span>
                          </span>
                          {index === activeIndex && (
                            <CornerDownLeft
                              className="size-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
