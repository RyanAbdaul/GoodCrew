import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Suspense, useEffect, useState } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { SidebarContent } from './Sidebar'
import { MobileDrawer } from './MobileDrawer'
import { Topbar } from './Topbar'
import { CommandPalette } from './CommandPalette'
import { MobileNav } from './MobileNav'
import { PageLoader } from '@/components/ui/Spinner'

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      <MobileDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />

      <div className="lg:pl-[248px]">
        <Topbar onOpenMenu={() => setDrawerOpen(true)} onOpenPalette={() => setPaletteOpen(true)} />

        {!online && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 border-b border-warning/20 bg-warning-soft px-4 py-2 text-[12px] font-semibold text-warning"
          >
            <WifiOff className="size-3.5" aria-hidden="true" />
            You are offline. Changes will need a connection to save.
          </div>
        )}

        <main className="mx-auto w-full max-w-[1240px] px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-14">
          <Suspense fallback={<PageLoader />}>
            <AnimatedOutlet />
          </Suspense>
        </main>
      </div>

      <MobileNav />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}

function AnimatedOutlet() {
  const location = useLocation()
  const outlet = useOutlet()
  const reduced = useReducedMotion()

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduced ? undefined : { opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        {outlet}
      </motion.div>
    </AnimatePresence>
  )
}
