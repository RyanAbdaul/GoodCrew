import { usePrefs } from '@/stores/prefs'
import { useSystemReducedMotion } from './useMediaQuery'

/** Combines the OS preference with the in-app override. */
export function useReducedMotionPreference(): boolean {
  const motion = usePrefs((state) => state.motion)
  const systemReduced = useSystemReducedMotion()

  if (motion === 'reduced') return true
  if (motion === 'full') return false
  return systemReduced
}
