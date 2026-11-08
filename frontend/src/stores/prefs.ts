import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type MotionPreference = 'system' | 'reduced' | 'full'

interface PrefsState {
  confetti: boolean
  motion: MotionPreference
  sidebarCompact: boolean
  setConfetti: (enabled: boolean) => void
  setMotion: (motion: MotionPreference) => void
  toggleSidebar: () => void
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      confetti: true,
      motion: 'system',
      sidebarCompact: false,
      setConfetti: (confetti) => set({ confetti }),
      setMotion: (motion) => set({ motion }),
      toggleSidebar: () => set((state) => ({ sidebarCompact: !state.sidebarCompact })),
    }),
    { name: 'codecrew.prefs' },
  ),
)
